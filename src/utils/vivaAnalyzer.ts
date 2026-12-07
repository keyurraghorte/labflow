import type { CircuitReading, ReadingAnalysis } from '../types/lab'

/** Compares measured circuit values with theory, guarding invalid and zero targets. */
export function analyzeReadings(readings: CircuitReading[]): ReadingAnalysis[] {
  return readings.map((reading) => {
    if (!Number.isFinite(reading.theoretical) || !Number.isFinite(reading.observed)) {
      throw new Error(`Enter finite values for ${reading.parameter}.`)
    }
    const deviationPercent = reading.theoretical === 0
      ? (reading.observed === 0 ? 0 : 100)
      : Math.abs(reading.observed - reading.theoretical) / Math.abs(reading.theoretical) * 100
    return { ...reading, deviationPercent, outOfTolerance: deviationPercent > 10 }
  })
}

/** Suggests a focused circuit check for the measurement furthest from theory. */
export function troubleshootingHint(reading: ReadingAnalysis): string {
  const parameter = reading.parameter.toLowerCase()
  if (parameter.includes('frequency')) return 'Check the function generator range, time-base setting, and probe compensation.'
  if (parameter.includes('current')) return 'Confirm the ammeter is in series, check its range, and inspect resistor connections.'
  if (parameter.includes('voltage')) return 'Verify supply polarity, meter reference points, and the DC supply limit.'
  if (parameter.includes('resistance')) return 'Isolate the component before measuring and confirm its colour code or nominal value.'
  return 'Recheck component values, instrument range, probe contact, and circuit wiring.'
}

/** Generates three viva prompts targeted at the weakest measured parameter. */
export function generateVivaQuestions(readings: ReadingAnalysis[]): string[] {
  if (readings.length === 0) return []
  const weakest = [...readings].sort((left, right) => right.deviationPercent - left.deviationPercent)[0]
  if (!weakest) return []
  return [
    `Which instrument and measurement range are appropriate for ${weakest.parameter.toLowerCase()}, and why?`,
    `How could component tolerance or instrument loading affect the measured ${weakest.parameter.toLowerCase()}?`,
    `What circuit-side check would you perform first if ${weakest.parameter.toLowerCase()} differs from theory?`,
  ]
}