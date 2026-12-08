import { describe, expect, it } from 'vitest'
import type { BenchAllocation, Experiment, LabBench } from '../types/lab'
import { scheduleBatch } from './scheduler'

const experiment: Experiment = {
  id: 'exp-circuit',
  name: 'Circuit practical',
  course: 'ECE',
  requiredHardware: ['CRO', 'Multimeter'],
}

function makeBench(id: string, overrides: Partial<LabBench> = {}): LabBench {
  return {
    id,
    name: id,
    hardware: ['CRO', 'Multimeter'],
    usageCount: 0,
    bookedSlot: null,
    status: 'Working',
    ...overrides,
  }
}

function makeRequest(overrides: Partial<Parameters<typeof scheduleBatch>[0]> = {}) {
  return {
    benches: [makeBench('bench-01'), makeBench('bench-02')],
    allocations: [],
    experiment,
    batchName: 'ECE Batch A',
    batchSize: 3,
    studentsPerBench: 2,
    slot: '09:00-11:00',
    rollPrefix: 'ECE24',
    startingRollNumber: 1,
    ...overrides,
  }
}

describe('scheduleBatch', () => {
  it('filters faulty, calibration, incompatible, and already-booked benches', () => {
    const allocations: BenchAllocation[] = [{
      id: 'allocation-01', experimentId: experiment.id, benchId: 'allocated', batchName: 'Existing',
      batchSize: 1, studentsPerBench: 1, slot: '09:00-11:00', rollNumbers: ['ECE-001'], createdAt: '',
    }]
    const result = scheduleBatch(makeRequest({
      benches: [
        makeBench('faulty', { status: 'Faulty' }),
        makeBench('calibration', { status: 'Needs Calibration' }),
        makeBench('incompatible', { hardware: ['CRO'] }),
        makeBench('booked', { bookedSlot: '09:00-11:00' }),
        makeBench('allocated'),
        makeBench('eligible'),
      ],
      allocations,
      batchSize: 1,
      studentsPerBench: 1,
    }))

    expect(result.assignments.map(({ bench }) => bench.id)).toEqual(['eligible'])
  })

  it('assigns least-used benches first and produces sequential roll numbers', () => {
    const result = scheduleBatch(makeRequest({
      benches: [makeBench('bench-02', { usageCount: 8 }), makeBench('bench-01', { usageCount: 2 })],
      batchSize: 3,
    }))

    expect(result.assignments.map(({ bench }) => bench.id)).toEqual(['bench-01', 'bench-02'])
    expect(result.assignments.flatMap(({ rollNumbers }) => rollNumbers)).toEqual(['ECE24-001', 'ECE24-002', 'ECE24-003'])
    expect(result.assignedStudents).toBe(3)
    expect(result.overflow).toBe(0)
  })

  it('reports capacity overflow and the next slot with enough capacity', () => {
    const result = scheduleBatch(makeRequest({
      benches: [makeBench('current-slot'), makeBench('later-slot', { bookedSlot: '09:00-11:00' })],
      batchSize: 3,
      studentsPerBench: 1,
    }))

    expect(result.assignedStudents).toBe(1)
    expect(result.overflow).toBe(2)
    expect(result.nextAvailableSlot).toBe('11:00-13:00')
  })

  it('clamps numeric values to supported capacity boundaries', () => {
    const result = scheduleBatch(makeRequest({ batchSize: 0, studentsPerBench: 0 }))

    expect(result.requestedStudents).toBe(1)
    expect(result.assignedStudents).toBe(1)
    expect(result.assignments[0]?.rollNumbers).toEqual(['ECE24-001'])
  })

  it('rejects invalid text and lab slots', () => {
    expect(() => scheduleBatch(makeRequest({ batchName: '   ' }))).toThrow('Enter a batch name.')
    expect(() => scheduleBatch(makeRequest({ rollPrefix: '   ' }))).toThrow('Enter a roll-number prefix.')
    expect(() => scheduleBatch(makeRequest({ slot: 'overnight' }))).toThrow('Choose a valid lab slot.')
    expect(() => scheduleBatch(makeRequest({ batchSize: Number.POSITIVE_INFINITY }))).toThrow('Batch size must be a finite number.')
  })
})