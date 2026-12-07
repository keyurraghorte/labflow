export type HardwareStatus = 'Working' | 'Needs Calibration' | 'Faulty'

export type UserRole = 'Faculty / Lab In-Charge' | 'Student' | 'Lab Technician'

export type RepositoryMode = 'cloud' | 'local'

export interface LabBench {
  id: string
  name: string
  hardware: string[]
  usageCount: number
  bookedSlot: string | null
  status: HardwareStatus
}

export interface Experiment {
  id: string
  name: string
  course: string
  requiredHardware: string[]
}

export interface BenchAllocation {
  id: string
  experimentId: string
  benchId: string
  batchName: string
  batchSize: number
  studentsPerBench: number
  slot: string
  rollNumbers: string[]
  createdAt: string
}

export interface FaultTicket {
  id: string
  benchId: string
  description: string
  reportedBy: string
  status: 'Active' | 'Repaired'
  createdAt: string
  repairedAt: string | null
}

export interface LabSnapshot {
  benches: LabBench[]
  experiments: Experiment[]
  allocations: BenchAllocation[]
  tickets: FaultTicket[]
}

export interface CircuitReading {
  parameter: string
  theoretical: number
  observed: number
  unit: string
}

export interface ReadingAnalysis extends CircuitReading {
  deviationPercent: number
  outOfTolerance: boolean
}