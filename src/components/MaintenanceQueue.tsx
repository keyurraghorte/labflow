import { memo } from 'react'
import { CheckCircle2, Clock3, Wrench } from 'lucide-react'
import type { FaultTicket, LabBench } from '../types/lab'

interface MaintenanceQueueProps {
  tickets: FaultTicket[]
  benches: LabBench[]
  onRepair: (ticketId: string) => Promise<void>
}

export const MaintenanceQueue = memo(function MaintenanceQueue({ tickets, benches, onRepair }: MaintenanceQueueProps) {
  const activeTickets = tickets.filter((ticket) => ticket.status === 'Active').sort((left, right) => {
    const leftBench = benches.find((bench) => bench.id === left.benchId)
    const rightBench = benches.find((bench) => bench.id === right.benchId)
    const statusRank = (status: LabBench['status'] | undefined) => status === 'Faulty' ? 0 : status === 'Needs Calibration' ? 1 : 2
    return statusRank(leftBench?.status) - statusRank(rightBench?.status)
      || (rightBench?.usageCount ?? 0) - (leftBench?.usageCount ?? 0)
      || left.createdAt.localeCompare(right.createdAt)
  })
  const repairedTickets = tickets.filter((ticket) => ticket.status === 'Repaired').slice(0, 4)

  return <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
    <section className="panel p-5">
      <div className="mb-5 flex items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-lg bg-[#FEE2E2] text-[#DC2626]"><Wrench size={18} /></span><div><h2 className="section-title">Active maintenance queue</h2><p className="section-copy">Faulted, high-use equipment is prioritized first.</p></div></div><span className="rounded-full bg-[#FEE2E2] px-3 py-1 text-xs font-semibold text-[#DC2626]">{activeTickets.length} open</span></div>
      {activeTickets.length === 0 ? <div className="grid min-h-48 place-items-center rounded-lg border border-dashed border-line bg-[#FAFAF8] px-6 text-center"><div><CheckCircle2 className="mx-auto mb-2 text-[#15803D]" size={24} /><p className="text-sm font-medium text-ink">No active fault tickets</p><p className="mt-1 text-sm text-muted">The lab queue is clear.</p></div></div> : <div className="space-y-3">{activeTickets.map((ticket) => {
        const bench = benches.find((item) => item.id === ticket.benchId)
        return <article className="rounded-lg border border-line p-4" key={ticket.id}><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-ink">{bench?.name ?? ticket.benchId}<span className="ml-2 font-mono text-xs font-normal text-muted">{ticket.benchId.toUpperCase()}</span></p><p className="mt-2 max-w-2xl text-sm leading-5 text-muted">{ticket.description}</p></div><button className="primary-button shrink-0" onClick={() => void onRepair(ticket.id)} type="button"><CheckCircle2 size={15} /> Mark repaired & recalibrated</button></div><div className="mt-3 flex flex-wrap gap-4 border-t border-line pt-3 text-xs text-muted"><span>Reported by {ticket.reportedBy}</span><span className="flex items-center gap-1"><Clock3 size={13} /> {new Date(ticket.createdAt).toLocaleString()}</span><span>Usage cycles: <span className="font-mono text-ink">{bench?.usageCount ?? '—'}</span></span></div></article>
      })}</div>}
    </section>
    <section className="panel p-5"><h2 className="section-title">Recently repaired</h2><p className="section-copy">Latest closed maintenance tickets.</p>{repairedTickets.length === 0 ? <p className="mt-6 text-sm text-muted">No completed repairs yet.</p> : <div className="mt-4 divide-y divide-line">{repairedTickets.map((ticket) => <div className="py-3 first:pt-0" key={ticket.id}><div className="flex items-center justify-between gap-3"><p className="font-semibold text-ink">{benches.find((bench) => bench.id === ticket.benchId)?.name ?? ticket.benchId}</p><span className="rounded-full border border-[#BBF7D0] bg-[#DCFCE7] px-2 py-1 text-xs font-medium text-[#15803D]">Repaired</span></div><p className="mt-1 text-xs text-muted">{ticket.description}</p>{ticket.repairedAt && <p className="mt-1 font-mono text-[11px] text-muted">{new Date(ticket.repairedAt).toLocaleDateString()}</p>}</div>)}</div>}</section>
  </div>
})