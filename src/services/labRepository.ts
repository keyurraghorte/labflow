import { supabase } from '../lib/supabase'
import type { BenchAllocation, Experiment, FaultTicket, HardwareStatus, LabBench, LabSnapshot, RepositoryMode } from '../types/lab'

const STORAGE_KEY = 'labflow.snapshot.v1'

const SEED_BENCHES: LabBench[] = Array.from({ length: 12 }, (_, index) => {
  const number = index + 1
  const kits = number % 2 === 0 ? ['8051 Kit'] : ['FPGA Kit']
  return {
    id: `bench-${String(number).padStart(2, '0')}`,
    name: `Bench ${String(number).padStart(2, '0')}`,
    hardware: ['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', ...kits],
    usageCount: 34 + ((number * 17) % 69),
    bookedSlot: number % 4 === 0 ? '09:00-11:00' : number % 5 === 0 ? '14:00-16:00' : null,
    status: number === 4 ? 'Faulty' : number === 7 ? 'Needs Calibration' : 'Working',
  }
})

const SEED_EXPERIMENTS: Experiment[] = [
  { id: 'exp-ohms-law', name: "Ohm's Law and Network Theorems", course: 'Basic Electrical Engineering', requiredHardware: ['DC Power Supply', 'Digital Multimeter'] },
  { id: 'exp-rc-response', name: 'RC Transient Response', course: 'Electronic Circuits', requiredHardware: ['CRO', 'Function Generator', 'DC Power Supply'] },
  { id: 'exp-8051-timer', name: '8051 Timer and Counter', course: 'Microcontrollers', requiredHardware: ['8051 Kit'] },
  { id: 'exp-fpga-adder', name: 'FPGA Combinational Logic', course: 'Digital Systems', requiredHardware: ['FPGA Kit'] },
]

function seedSnapshot(): LabSnapshot {
  return { benches: structuredClone(SEED_BENCHES), experiments: structuredClone(SEED_EXPERIMENTS), allocations: [], tickets: [] }
}

function isStatus(value: unknown): value is HardwareStatus {
  return value === 'Working' || value === 'Needs Calibration' || value === 'Faulty'
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isSnapshot(value: unknown): value is LabSnapshot {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<LabSnapshot>
  return Array.isArray(candidate.benches)
    && candidate.benches.every((bench) => Boolean(bench)
      && typeof bench.id === 'string' && typeof bench.name === 'string'
      && isStringArray(bench.hardware) && Number.isFinite(bench.usageCount)
      && (bench.bookedSlot === null || typeof bench.bookedSlot === 'string') && isStatus(bench.status))
    && Array.isArray(candidate.experiments)
    && candidate.experiments.every((experiment) => Boolean(experiment)
      && typeof experiment.id === 'string' && typeof experiment.name === 'string'
      && typeof experiment.course === 'string' && isStringArray(experiment.requiredHardware))
    && Array.isArray(candidate.allocations)
    && candidate.allocations.every((allocation) => Boolean(allocation)
      && typeof allocation.id === 'string' && typeof allocation.experimentId === 'string'
      && typeof allocation.benchId === 'string' && typeof allocation.batchName === 'string'
      && allocation.batchName.length <= 120 && Number.isInteger(allocation.batchSize)
      && allocation.batchSize >= 1 && allocation.batchSize <= 120
      && Number.isInteger(allocation.studentsPerBench) && allocation.studentsPerBench >= 1
      && allocation.studentsPerBench <= 4 && typeof allocation.slot === 'string'
      && isStringArray(allocation.rollNumbers) && typeof allocation.createdAt === 'string')
    && Array.isArray(candidate.tickets)
    && candidate.tickets.every((ticket) => Boolean(ticket)
      && typeof ticket.id === 'string' && typeof ticket.benchId === 'string'
      && typeof ticket.description === 'string' && ticket.description.length <= 300
      && typeof ticket.reportedBy === 'string' && (ticket.status === 'Active' || ticket.status === 'Repaired')
      && typeof ticket.createdAt === 'string'
      && (ticket.repairedAt === null || typeof ticket.repairedAt === 'string'))
}

function readLocalSnapshot(): LabSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seedSnapshot()
    const parsed: unknown = JSON.parse(raw)
    return isSnapshot(parsed) ? parsed : seedSnapshot()
  } catch {
    return seedSnapshot()
  }
}

function writeLocalSnapshot(snapshot: LabSnapshot): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
}

function mapBench(row: { id: string; name: string; hardware: string[]; usage_count: number; booked_slot: string | null; status: HardwareStatus }): LabBench {
  return { id: row.id, name: row.name, hardware: row.hardware, usageCount: row.usage_count, bookedSlot: row.booked_slot, status: row.status }
}

function mapExperiment(row: { id: string; name: string; course: string; required_hardware: string[] }): Experiment {
  return { id: row.id, name: row.name, course: row.course, requiredHardware: row.required_hardware }
}

function mapAllocation(row: { id: string; experiment_id: string; bench_id: string; batch_name: string; batch_size: number; students_per_bench: number; slot: string; roll_numbers: string[]; created_at: string }): BenchAllocation {
  return { id: row.id, experimentId: row.experiment_id, benchId: row.bench_id, batchName: row.batch_name, batchSize: row.batch_size, studentsPerBench: row.students_per_bench, slot: row.slot, rollNumbers: row.roll_numbers, createdAt: row.created_at }
}

function mapTicket(row: { id: string; bench_id: string; description: string; reported_by: string; status: 'Active' | 'Repaired'; created_at: string; repaired_at: string | null }): FaultTicket {
  return { id: row.id, benchId: row.bench_id, description: row.description, reportedBy: row.reported_by, status: row.status, createdAt: row.created_at, repairedAt: row.repaired_at }
}

class LabRepository {
  private mode: RepositoryMode = 'local'

  getMode(): RepositoryMode {
    return this.mode
  }

  async initialize(): Promise<void> {
    if (!supabase) {
      this.mode = 'local'
      return
    }
    try {
      const { error } = await supabase.from('lab_benches').select('id').limit(1)
      if (error) throw error
      this.mode = 'cloud'
    } catch {
      this.mode = 'local'
    }
  }

  async getSnapshot(): Promise<LabSnapshot> {
    if (this.mode === 'cloud' && supabase) {
      try {
        const [benches, experiments, allocations, tickets] = await Promise.all([
          supabase.from('lab_benches').select('*').order('name'),
          supabase.from('experiments').select('*').order('name'),
          supabase.from('batch_allocations').select('*').order('created_at', { ascending: false }),
          supabase.from('fault_tickets').select('*').order('created_at', { ascending: false }),
        ])
        if (benches.error) throw benches.error
        if (experiments.error) throw experiments.error
        if (allocations.error) throw allocations.error
        if (tickets.error) throw tickets.error
        return {
          benches: (benches.data ?? []).map(mapBench),
          experiments: (experiments.data ?? []).map(mapExperiment),
          allocations: (allocations.data ?? []).map(mapAllocation),
          tickets: (tickets.data ?? []).map(mapTicket),
        }
      } catch {
        this.mode = 'local'
      }
    }
    const snapshot = readLocalSnapshot()
    if (!localStorage.getItem(STORAGE_KEY)) writeLocalSnapshot(snapshot)
    return snapshot
  }

  async saveAllocations(records: BenchAllocation[]): Promise<void> {
    if (records.length === 0) return
    if (this.mode === 'cloud' && supabase) {
      try {
        const { error } = await supabase.from('batch_allocations').insert(records.map((record) => ({
          id: record.id,
          experiment_id: record.experimentId,
          bench_id: record.benchId,
          batch_name: record.batchName,
          batch_size: record.batchSize,
          students_per_bench: record.studentsPerBench,
          slot: record.slot,
          roll_numbers: record.rollNumbers,
          created_at: record.createdAt,
        })))
        if (error) throw error
        for (const record of records) {
          const { error: updateError } = await supabase.from('lab_benches')
            .update({ booked_slot: record.slot, usage_count: (await this.getBenchUsage(record.benchId)) + 1 })
            .eq('id', record.benchId)
          if (updateError) throw updateError
        }
        return
      } catch {
        this.mode = 'local'
      }
    }
    const snapshot = readLocalSnapshot()
    for (const record of records) {
      snapshot.allocations.unshift(record)
      const bench = snapshot.benches.find((item) => item.id === record.benchId)
      if (bench) {
        bench.bookedSlot = record.slot
        bench.usageCount += 1
      }
    }
    writeLocalSnapshot(snapshot)
  }

  async reportFault(ticket: FaultTicket): Promise<void> {
    if (this.mode === 'cloud' && supabase) {
      try {
        const { error } = await supabase.from('fault_tickets').insert({
          id: ticket.id, bench_id: ticket.benchId, description: ticket.description,
          reported_by: ticket.reportedBy, status: ticket.status, created_at: ticket.createdAt,
          repaired_at: ticket.repairedAt,
        })
        if (error) throw error
        const { error: updateError } = await supabase.from('lab_benches').update({ status: 'Faulty' }).eq('id', ticket.benchId)
        if (updateError) throw updateError
        return
      } catch {
        this.mode = 'local'
      }
    }
    const snapshot = readLocalSnapshot()
    snapshot.tickets.unshift(ticket)
    const bench = snapshot.benches.find((item) => item.id === ticket.benchId)
    if (bench) bench.status = 'Faulty'
    writeLocalSnapshot(snapshot)
  }

  async repairTicket(ticketId: string): Promise<void> {
    const repairedAt = new Date().toISOString()
    const current = await this.getSnapshot()
    const ticket = current.tickets.find((item) => item.id === ticketId)
    if (!ticket) throw new Error('Maintenance ticket was not found.')
    if (this.mode === 'cloud' && supabase) {
      try {
        const { error } = await supabase.from('fault_tickets').update({ status: 'Repaired', repaired_at: repairedAt }).eq('id', ticketId)
        if (error) throw error
        const { error: updateError } = await supabase.from('lab_benches').update({ status: 'Working' }).eq('id', ticket.benchId)
        if (updateError) throw updateError
        return
      } catch {
        this.mode = 'local'
      }
    }
    const snapshot = readLocalSnapshot()
    const localTicket = snapshot.tickets.find((item) => item.id === ticketId)
    if (localTicket) {
      localTicket.status = 'Repaired'
      localTicket.repairedAt = repairedAt
    }
    const bench = snapshot.benches.find((item) => item.id === ticket.benchId)
    if (bench) bench.status = 'Working'
    writeLocalSnapshot(snapshot)
  }

  async resetDemoData(): Promise<void> {
    if (this.mode === 'cloud' && supabase) {
      try {
        const { error: allocationError } = await supabase.from('batch_allocations').delete().gte('created_at', '1970-01-01T00:00:00.000Z')
        if (allocationError) throw allocationError
        const { error: ticketError } = await supabase.from('fault_tickets').delete().gte('created_at', '1970-01-01T00:00:00.000Z')
        if (ticketError) throw ticketError
        for (const bench of SEED_BENCHES) {
          const { error } = await supabase.from('lab_benches').update({
            status: bench.status, usage_count: bench.usageCount, booked_slot: bench.bookedSlot,
          }).eq('id', bench.id)
          if (error) throw error
        }
        return
      } catch {
        this.mode = 'local'
      }
    }
    writeLocalSnapshot(seedSnapshot())
  }

  private async getBenchUsage(benchId: string): Promise<number> {
    if (!supabase) return 0
    const { data, error } = await supabase.from('lab_benches').select('usage_count').eq('id', benchId).single()
    if (error) throw error
    return data.usage_count
  }
}

export const labRepository = new LabRepository()