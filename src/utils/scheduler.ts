import type { BenchAllocation, Experiment, LabBench } from '../types/lab'

export const LAB_SLOTS = ['09:00-11:00', '11:00-13:00', '14:00-16:00', '16:00-18:00'] as const

export interface ScheduleRequest {
  benches: LabBench[]
  allocations: BenchAllocation[]
  experiment: Experiment
  batchName: string
  batchSize: number
  studentsPerBench: number
  slot: string
  rollPrefix: string
  startingRollNumber: number
}

export interface BenchAssignment {
  bench: LabBench
  rollNumbers: string[]
}

export interface ScheduleResult {
  assignments: BenchAssignment[]
  requestedStudents: number
  assignedStudents: number
  overflow: number
  nextAvailableSlot: string | null
}

export type ScheduleDetails = Omit<ScheduleRequest, 'benches' | 'allocations'>

function finiteInteger(value: number, min: number, max: number, label: string): number {
  if (!Number.isFinite(value)) throw new Error(`${label} must be a finite number.`)
  return Math.min(max, Math.max(min, Math.trunc(value)))
}

function eligibleBenches(benches: LabBench[], allocations: BenchAllocation[], experiment: Experiment, slot: string): LabBench[] {
  return benches
    .filter((bench) => bench.status === 'Working')
    .filter((bench) => bench.bookedSlot !== slot)
    .filter((bench) => !allocations.some((allocation) => allocation.benchId === bench.id && allocation.slot === slot))
    .filter((bench) => experiment.requiredHardware.every((item) => bench.hardware.includes(item)))
    .sort((left, right) => left.usageCount - right.usageCount || left.id.localeCompare(right.id))
}

/** Allocates the least-used compatible benches and reports any capacity overflow. */
export function scheduleBatch(request: ScheduleRequest): ScheduleResult {
  const batchSize = finiteInteger(request.batchSize, 1, 120, 'Batch size')
  const studentsPerBench = finiteInteger(request.studentsPerBench, 1, 4, 'Students per bench')
  const startingRollNumber = finiteInteger(request.startingRollNumber, 1, 999999, 'Starting roll number')
  const batchName = request.batchName.trim().slice(0, 120)
  const rollPrefix = request.rollPrefix.trim().slice(0, 12)
  if (!batchName) throw new Error('Enter a batch name.')
  if (!rollPrefix) throw new Error('Enter a roll-number prefix.')
  if (!LAB_SLOTS.includes(request.slot as (typeof LAB_SLOTS)[number])) throw new Error('Choose a valid lab slot.')

  const available = eligibleBenches(request.benches, request.allocations, request.experiment, request.slot)
  const assignedStudents = Math.min(batchSize, available.length * studentsPerBench)
  let nextStudent = 0
  const assignments: BenchAssignment[] = []

  for (const bench of available) {
    if (nextStudent >= assignedStudents) break
    const count = Math.min(studentsPerBench, assignedStudents - nextStudent)
    const rollNumbers = Array.from({ length: count }, (_, index) => {
      const number = startingRollNumber + nextStudent + index
      return `${rollPrefix}-${String(number).padStart(3, '0')}`
    })
    assignments.push({ bench, rollNumbers })
    nextStudent += count
  }

  const overflow = batchSize - assignedStudents
  const slotIndex = LAB_SLOTS.indexOf(request.slot as (typeof LAB_SLOTS)[number])
  const laterSlots = [...LAB_SLOTS.slice(slotIndex + 1), ...LAB_SLOTS.slice(0, slotIndex)]
  const nextAvailableSlot = overflow > 0
    ? laterSlots.find((slot) => eligibleBenches(request.benches, request.allocations, request.experiment, slot).length * studentsPerBench >= overflow) ?? null
    : null

  return { assignments, requestedStudents: batchSize, assignedStudents, overflow, nextAvailableSlot }
}

/** Converts confirmed bench assignments to repository records. */
export function toAllocationRecords(
  result: ScheduleResult,
  request: ScheduleDetails,
): BenchAllocation[] {
  const now = new Date().toISOString()
  return result.assignments.map(({ bench, rollNumbers }) => ({
    id: crypto.randomUUID(),
    experimentId: request.experiment.id,
    benchId: bench.id,
    batchName: request.batchName.trim().slice(0, 120),
    batchSize: rollNumbers.length,
    studentsPerBench: finiteInteger(request.studentsPerBench, 1, 4, 'Students per bench'),
    slot: request.slot,
    rollNumbers,
    createdAt: now,
  }))
}