import { describe, expect, it } from 'vitest'
import type { CircuitReading } from '../types/lab'
import { analyzeReadings, generateVivaQuestions, troubleshootingHint } from './vivaAnalyzer'

const reading: CircuitReading = { parameter: 'Load current', theoretical: 10, observed: 8.7, unit: 'mA' }

describe('reading analysis', () => {
  it('calculates absolute deviation and flags values above ten percent', () => {
    const [result] = analyzeReadings([
      { ...reading, observed: 9 },
      reading,
    ])

    expect(result?.deviationPercent).toBe(10)
    expect(result?.outOfTolerance).toBe(false)
    expect(analyzeReadings([reading])[0]?.outOfTolerance).toBe(true)
  })

  it('handles a zero theoretical target without division by zero', () => {
    const result = analyzeReadings([
      { parameter: 'Offset', theoretical: 0, observed: 0, unit: 'V' },
      { parameter: 'Offset', theoretical: 0, observed: 1, unit: 'V' },
    ])

    expect(result.map(({ deviationPercent }) => deviationPercent)).toEqual([0, 100])
  })

  it('rejects non-finite readings and accepts an empty list', () => {
    expect(() => analyzeReadings([{ ...reading, observed: Number.NaN }])).toThrow('Enter finite values for Load current.')
    expect(analyzeReadings([])).toEqual([])
    expect(generateVivaQuestions([])).toEqual([])
  })

  it('generates three questions and a relevant troubleshooting hint', () => {
    const analysis = analyzeReadings([reading])

    expect(generateVivaQuestions(analysis)).toHaveLength(3)
    expect(generateVivaQuestions(analysis)[0]).toContain('load current')
    expect(troubleshootingHint(analysis[0]!)).toContain('ammeter')
  })
})