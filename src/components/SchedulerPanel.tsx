import { memo, useMemo, useState, type FormEvent } from 'react'
import { CalendarClock, Check, ChevronDown, Users } from 'lucide-react'
import type { BenchAllocation, Experiment, LabBench } from '../types/lab'
import { LAB_SLOTS, scheduleBatch, type ScheduleDetails, type ScheduleResult } from '../utils/scheduler'

interface SchedulerPanelProps {
  benches: LabBench[]
  allocations: BenchAllocation[]
  experiments: Experiment[]
  onSave: (request: ScheduleDetails, result: ScheduleResult) => Promise<void>
}

export const SchedulerPanel = memo(function SchedulerPanel({ benches, allocations, experiments, onSave }: SchedulerPanelProps) {
  const [experimentId, setExperimentId] = useState(experiments[0]?.id ?? '')
  const [batchName, setBatchName] = useState('ECE Practical Batch A')
  const [batchSize, setBatchSize] = useState(24)
  const [studentsPerBench, setStudentsPerBench] = useState(2)
  const [slot, setSlot] = useState<string>(LAB_SLOTS[0])
  const [rollPrefix, setRollPrefix] = useState('ECE24')
  const [startingRollNumber, setStartingRollNumber] = useState(1)
  const [result, setResult] = useState<ScheduleResult | null>(null)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const experiment = useMemo(() => experiments.find((item) => item.id === experimentId), [experimentId, experiments])

  function prepareSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    if (!experiment) {
      setMessage('No experiment is available. Apply the Supabase schema or reset the local demo data.')
      return
    }
    try {
      const request = { experiment, batchName: batchName.trim().slice(0, 120), batchSize, studentsPerBench, slot, rollPrefix, startingRollNumber }
      setResult(scheduleBatch({ ...request, benches, allocations }))
    } catch (error) {
      setResult(null)
      setMessage(error instanceof Error ? error.message : 'Review the schedule inputs.')
    }
  }

  async function confirmSchedule() {
    if (!experiment || !result || result.assignments.length === 0) return
    setSaving(true)
    try {
      await onSave({ experiment, batchName: batchName.trim().slice(0, 120), batchSize, studentsPerBench, slot, rollPrefix, startingRollNumber }, result)
      setMessage('Bench allocation saved.')
      setResult(null)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save the allocation.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
      <section className="panel p-5">
        <div className="mb-5 flex items-start gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-[#E8F2EF] text-teal"><CalendarClock size={19} /></span>
          <div><h2 className="section-title">Batch scheduler</h2><p className="section-copy">Match practical requirements to free, working benches.</p></div>
        </div>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={prepareSchedule}>
          <div className="sm:col-span-2"><label className="field-label" htmlFor="experiment">Experiment</label><div className="select-wrap"><select className="field-input" id="experiment" onChange={(event) => { setExperimentId(event.target.value); setResult(null) }} value={experimentId}>{experiments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><ChevronDown aria-hidden="true" className="select-chevron" size={16} /></div></div>
          {experiment && <p className="-mt-2 text-xs text-muted sm:col-span-2">Required: {experiment.requiredHardware.join(' · ')}</p>}
          <div className="sm:col-span-2"><label className="field-label" htmlFor="batch-name">Batch name</label><input className="field-input" id="batch-name" maxLength={120} onChange={(event) => { setBatchName(event.target.value); setResult(null) }} required value={batchName} /></div>
          <div><label className="field-label" htmlFor="batch-size">Students <span>(1–120)</span></label><input className="field-input font-mono" id="batch-size" max={120} min={1} onChange={(event) => { setBatchSize(Number(event.target.value)); setResult(null) }} required type="number" value={batchSize} /></div>
          <div><label className="field-label" htmlFor="students-per-bench">Per bench <span>(1–4)</span></label><input className="field-input font-mono" id="students-per-bench" max={4} min={1} onChange={(event) => { setStudentsPerBench(Number(event.target.value)); setResult(null) }} required type="number" value={studentsPerBench} /></div>
          <div><label className="field-label" htmlFor="slot">Practical slot</label><div className="select-wrap"><select className="field-input font-mono" id="slot" onChange={(event) => { setSlot(event.target.value); setResult(null) }} value={slot}>{LAB_SLOTS.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown aria-hidden="true" className="select-chevron" size={16} /></div></div>
          <div><label className="field-label" htmlFor="roll-prefix">Roll prefix</label><input className="field-input font-mono" id="roll-prefix" maxLength={12} onChange={(event) => { setRollPrefix(event.target.value); setResult(null) }} required value={rollPrefix} /></div>
          <div className="sm:col-span-2"><label className="field-label" htmlFor="roll-start">Starting roll number</label><input className="field-input font-mono" id="roll-start" max={999999} min={1} onChange={(event) => { setStartingRollNumber(Number(event.target.value)); setResult(null) }} required type="number" value={startingRollNumber} /></div>
          {message && <p className="text-sm text-muted sm:col-span-2" role="status">{message}</p>}
          <button className="primary-button sm:col-span-2" type="submit"><Users size={16} /> Find compatible benches</button>
        </form>
      </section>

      <section className="panel min-h-80 p-5">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div><h2 className="section-title">Allocation preview</h2><p className="section-copy">Least-used eligible benches are assigned first.</p></div>
          {result && <span className="rounded-full bg-[#E8F2EF] px-3 py-1 text-xs font-semibold text-teal">{result.assignedStudents}/{result.requestedStudents} placed</span>}
        </div>
        {!result ? <div className="grid min-h-52 place-items-center rounded-lg border border-dashed border-line bg-[#FAFAF8] px-6 text-center"><div><CalendarClock className="mx-auto mb-2 text-muted" size={23} /><p className="text-sm text-muted">Your allocation preview will appear here.</p></div></div> : <>
          <div className="divide-y divide-line rounded-lg border border-line">
            {result.assignments.map(({ bench, rollNumbers }) => <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" key={bench.id}><div><p className="font-semibold text-ink">{bench.name} <span className="ml-1 font-mono text-xs font-normal text-muted">{bench.id.toUpperCase()}</span></p><p className="mt-1 text-xs text-muted">{bench.hardware.filter((item) => experiment?.requiredHardware.includes(item)).join(' · ')}</p></div><div className="flex max-w-full flex-wrap gap-1.5">{rollNumbers.map((roll) => <span className="rounded border border-line bg-[#FAFAF8] px-2 py-1 font-mono text-xs text-ink" key={roll}>{roll}</span>)}</div></div>)}
            {result.assignments.length === 0 && <p className="p-4 text-sm text-muted">No compatible working bench is free in this slot.</p>}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            {result.overflow > 0 ? <p className="text-[#D97706]">{result.overflow} student{result.overflow === 1 ? '' : 's'} over capacity{result.nextAvailableSlot ? ` · next slot with capacity: ${result.nextAvailableSlot}` : ' · no later slot is available'}.</p> : <p className="flex items-center gap-1.5 text-[#15803D]"><Check size={16} /> All students placed</p>}
            <button className="primary-button" disabled={saving || result.assignments.length === 0} onClick={confirmSchedule} type="button">{saving ? 'Saving…' : 'Confirm allocation'}</button>
          </div>
        </>}
      </section>
    </div>
  )
})