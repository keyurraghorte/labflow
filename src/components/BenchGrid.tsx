import { memo } from 'react'
import { AlertTriangle, Activity, Clock3, Wrench } from 'lucide-react'
import type { LabBench } from '../types/lab'
import { StatusPill } from './StatusPill'

interface BenchGridProps {
  benches: LabBench[]
  onReportFault: (bench: LabBench) => void
}

export const BenchGrid = memo(function BenchGrid({ benches, onReportFault }: BenchGridProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {benches.map((bench) => (
        <article className="panel group p-4 transition-shadow hover:shadow-soft" key={bench.id}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#E8F2EF] text-teal">
                <Activity size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="font-semibold text-ink">{bench.name}</h3>
                <p className="font-mono text-xs text-muted">{bench.id.toUpperCase()}</p>
              </div>
            </div>
            <StatusPill status={bench.status} />
          </div>
          <div className="my-4 flex min-h-12 flex-wrap content-start gap-1.5">
            {bench.hardware.map((item) => (
              <span className="rounded border border-line bg-[#FAFAF8] px-2 py-1 text-[11px] text-muted" key={item}>{item}</span>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs">
            <div>
              <span className="mb-1 flex items-center gap-1.5 text-muted"><Activity size={13} /> Usage cycles</span>
              <span className="font-mono font-medium text-ink">{bench.usageCount}</span>
            </div>
            <div>
              <span className="mb-1 flex items-center gap-1.5 text-muted"><Clock3 size={13} /> Booking slot</span>
              <span className="font-mono font-medium text-ink">{bench.bookedSlot ?? 'Available'}</span>
            </div>
          </div>
          <button className="quiet-button mt-4 w-full" onClick={() => onReportFault(bench)} type="button">
            {bench.status === 'Faulty' ? <AlertTriangle size={15} /> : <Wrench size={15} />}
            Report hardware fault
          </button>
        </article>
      ))}
    </div>
  )
})