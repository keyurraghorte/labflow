import { memo, useMemo, useState, type FormEvent } from 'react'
import { Activity, AlertTriangle, CheckCircle2, CircleHelp, FlaskConical, Gauge, LoaderCircle } from 'lucide-react'
import type { CircuitReading, ReadingAnalysis } from '../types/lab'
import { analyzeReadings, generateVivaQuestions, troubleshootingHint } from '../utils/vivaAnalyzer'

const initialReadings: CircuitReading[] = [
  { parameter: 'Output voltage', theoretical: 5, observed: 4.82, unit: 'V' },
  { parameter: 'Load current', theoretical: 10, observed: 8.7, unit: 'mA' },
  { parameter: 'Signal frequency', theoretical: 1000, observed: 990, unit: 'Hz' },
]

export const PreLabPanel = memo(function PreLabPanel() {
  const [readings, setReadings] = useState(initialReadings)
  const [analysis, setAnalysis] = useState<ReadingAnalysis[] | null>(null)
  const [error, setError] = useState('')
  const [analyzing, setAnalyzing] = useState(false)

  function updateReading(index: number, value: string) {
    setReadings((current) => current.map((reading, itemIndex) => itemIndex === index ? { ...reading, observed: Number(value) } : reading))
    setAnalysis(null)
  }

  async function runAnalysis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAnalyzing(true)
    setAnalysis(null)
    setError('')
    try {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 450))
      setAnalysis(analyzeReadings(readings))
    } catch (analysisError) {
      setError(analysisError instanceof Error ? analysisError.message : 'Check the circuit readings.')
    } finally {
      setAnalyzing(false)
    }
  }

  const weakest = useMemo(() => analysis
    ? [...analysis].sort((left, right) => right.deviationPercent - left.deviationPercent)[0]
    : undefined, [analysis])
  const questions = useMemo(() => analysis ? generateVivaQuestions(analysis) : [], [analysis])
  const outOfToleranceCount = analysis?.filter((reading) => reading.outOfTolerance).length ?? 0

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <section className="panel p-5">
        <div className="mb-5 flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-lg bg-[#E8F2EF] text-teal"><FlaskConical size={19} /></span><div><h2 className="section-title">Pre-lab observations</h2><p className="section-copy">Enter measured values to compare against theoretical targets.</p></div></div>
        <form onSubmit={runAnalysis}>
          <div className="space-y-3">
            {readings.map((reading, index) => <div className="grid grid-cols-[minmax(0,1fr)_112px] items-center gap-3 border-b border-line pb-3 last:border-0" key={reading.parameter}>
              <div><p className="text-sm font-medium text-ink">{reading.parameter}</p><p className="mt-0.5 font-mono text-xs text-muted">Theory: {reading.theoretical} {reading.unit}</p></div>
              <label className="relative"><span className="sr-only">Observed {reading.parameter}</span><input aria-label={`Observed ${reading.parameter}`} className="field-input pr-10 text-right font-mono" disabled={analyzing} max="1000000000" min="-1000000000" onChange={(event) => updateReading(index, event.target.value)} step="any" type="number" value={reading.observed} /><span className="pointer-events-none absolute right-3 top-2.5 text-xs text-muted">{reading.unit}</span></label>
            </div>)}
          </div>
          {error && <p className="mt-3 text-sm text-[#DC2626]" role="alert">{error}</p>}
          <button aria-busy={analyzing} className="primary-button mt-5 w-full" disabled={analyzing} type="submit">{analyzing ? <><LoaderCircle aria-hidden="true" className="animate-spin" size={16} /> Analyzing readings…</> : <><Gauge size={16} /> Analyze readings</>}</button>
        </form>
      </section>
      <section className="panel p-5">
        <div className="mb-5 flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-lg bg-[#F1EEE5] text-[#8A6A20]"><Activity size={19} /></span><div><h2 className="section-title">Final analysis</h2><p className="section-copy">Deviation summary, tolerance checks, and viva questions.</p></div></div>
        {analyzing ? <div aria-live="polite" className="grid min-h-52 place-items-center rounded-lg border border-dashed border-line bg-[#FAFAF8] px-6 text-center" role="status"><div><LoaderCircle aria-hidden="true" className="mx-auto mb-2 animate-spin text-teal" size={23} /><p className="text-sm font-medium text-ink">Comparing readings with theory…</p></div></div> : !analysis ? <div className="grid min-h-52 place-items-center rounded-lg border border-dashed border-line bg-[#FAFAF8] px-6 text-center"><p className="text-sm text-muted">Run an analysis to see deviations and focused viva questions.</p></div> : <div aria-live="polite" className="analysis-results">
          <div className={`mb-4 flex items-start gap-3 rounded-lg border p-3 ${outOfToleranceCount ? 'border-[#FDE68A] bg-[#FEF3C7]/60' : 'border-[#BBF7D0] bg-[#DCFCE7]/60'}`}>
            {outOfToleranceCount ? <AlertTriangle aria-hidden="true" className="mt-0.5 shrink-0 text-[#D97706]" size={18} /> : <CheckCircle2 aria-hidden="true" className="mt-0.5 shrink-0 text-[#15803D]" size={18} />}
            <div><h3 className="text-sm font-semibold text-ink">{outOfToleranceCount ? 'Review recommended' : 'All readings within tolerance'}</h3><p className="mt-1 text-sm text-muted">{outOfToleranceCount ? `${outOfToleranceCount} of ${analysis.length} readings exceed the 10% tolerance.` : `${analysis.length} readings are within the 10% tolerance.`}{weakest && ` Largest deviation: ${weakest.parameter} at ${weakest.deviationPercent.toFixed(2)}%.`}</p></div>
          </div>
          <div className="space-y-2">
            {analysis.map((reading) => <div className={`flex items-center justify-between gap-4 rounded-lg border px-3 py-2.5 ${reading.outOfTolerance ? 'border-[#FDE68A] bg-[#FEF3C7]/60' : 'border-line bg-[#FAFAF8]'}`} key={reading.parameter}><div><p className="text-sm font-medium text-ink">{reading.parameter}</p><p className="font-mono text-xs text-muted">{reading.observed} {reading.unit} observed</p></div><span className={`font-mono text-sm font-semibold ${reading.outOfTolerance ? 'text-[#D97706]' : 'text-[#15803D]'}`}>{reading.deviationPercent.toFixed(2)}%</span></div>)}
          </div>
          {weakest && <div className="mt-4 rounded-lg border border-line bg-white p-3"><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted"><CircleHelp size={14} /> Troubleshooting lead</p><p className="mt-2 text-sm leading-6 text-ink">{troubleshootingHint(weakest)}</p></div>}
          <div className="mt-4"><h3 className="mb-2 text-sm font-semibold text-ink">Viva questions</h3><ol className="space-y-2">{questions.map((question, index) => <li className="flex gap-2 text-sm leading-5 text-muted" key={question}><span className="font-mono text-teal">0{index + 1}</span><span>{question}</span></li>)}</ol></div>
        </div>}
      </section>
    </div>
  )
})