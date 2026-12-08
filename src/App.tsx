import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Activity, AlertTriangle, Cpu, FlaskConical, LoaderCircle, LogOut, RotateCcw, ShieldCheck, Wrench } from 'lucide-react'
import { AuthPanel } from './components/AuthPanel'
import { BenchGrid } from './components/BenchGrid'
import { FaultModal } from './components/FaultModal'
import { StatusPill } from './components/StatusPill'
import { labRepository } from './services/labRepository'
import { supabase } from './lib/supabase'
import type { LabBench, LabSnapshot, RepositoryMode, UserRole } from './types/lab'
import { facultyRole, getVisibleNavigation, roles, technicianRole, type ViewId } from './utils/navigation'
import { toAllocationRecords, type ScheduleDetails, type ScheduleResult } from './utils/scheduler'

const MaintenanceQueue = lazy(() => import('./components/MaintenanceQueue').then(({ MaintenanceQueue }) => ({ default: MaintenanceQueue })))
const PreLabPanel = lazy(() => import('./components/PreLabPanel').then(({ PreLabPanel }) => ({ default: PreLabPanel })))
const SchedulerPanel = lazy(() => import('./components/SchedulerPanel').then(({ SchedulerPanel }) => ({ default: SchedulerPanel })))

function modeLabel(mode: RepositoryMode): string {
  return mode === 'cloud' ? 'Connected: Supabase Cloud' : 'Mode: Local Demo Fallback'
}

export default function App() {
  const [snapshot, setSnapshot] = useState<LabSnapshot | null>(null)
  const [mode, setMode] = useState<RepositoryMode>('local')
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [localDemo, setLocalDemo] = useState(false)
  const [role, setRole] = useState<UserRole>(facultyRole)
  const [view, setView] = useState<ViewId>('floor')
  const [faultBench, setFaultBench] = useState<LabBench | null>(null)
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const [signingOut, setSigningOut] = useState(false)

  const refreshSnapshot = useCallback(async () => {
    const nextSnapshot = await labRepository.getSnapshot()
    setSnapshot(nextSnapshot)
    setMode(labRepository.getMode())
  }, [])

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true)
      return
    }
    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (!nextSession) setSnapshot(null)
      setAuthReady(true)
    })
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setLoadError(error.message)
      setSession(data.session)
      setAuthReady(true)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!authReady || (supabase && !session && !localDemo)) return
    let active = true
    void (async () => {
      if (localDemo && !session) labRepository.useLocalDemo()
      else await labRepository.initialize()
      const nextSnapshot = await labRepository.getSnapshot()
      if (!active) return
      setSnapshot(nextSnapshot)
      setMode(labRepository.getMode())
      if (session && labRepository.getMode() === 'cloud') {
        const userRole = await labRepository.getUserRole(session.user.id)
        setRole(userRole)
        if (userRole === technicianRole) setView('maintenance')
      } else {
        setRole(facultyRole)
      }
    })().catch((error: unknown) => {
      if (active) setLoadError(error instanceof Error ? error.message : 'Could not load lab data.')
    })
    return () => { active = false }
  }, [authReady, localDemo, session])

  useEffect(() => {
    if (notice) {
      const timeout = window.setTimeout(() => setNotice(''), 3500)
      return () => window.clearTimeout(timeout)
    }
  }, [notice])

  const visibleNavigation = useMemo(() => getVisibleNavigation(role), [role])

  useEffect(() => {
    if (!visibleNavigation.some((item) => item.id === view)) setView(visibleNavigation[0]?.id ?? 'floor')
  }, [view, visibleNavigation])

  const handleSaveAllocation = useCallback(async (request: ScheduleDetails, result: ScheduleResult) => {
    const records = toAllocationRecords(result, request)
    await labRepository.saveAllocations(records)
    await refreshSnapshot()
    setNotice(`${result.assignedStudents} student${result.assignedStudents === 1 ? '' : 's'} allocated across ${records.length} bench${records.length === 1 ? '' : 'es'}.`)
  }, [refreshSnapshot])

  const handleFault = useCallback(async (description: string) => {
    if (!faultBench) return
    await labRepository.reportFault({
      id: crypto.randomUUID(), benchId: faultBench.id, description: description.trim().slice(0, 300),
      reportedBy: role, status: 'Active', createdAt: new Date().toISOString(), repairedAt: null,
    })
    await refreshSnapshot()
    setNotice(`Maintenance ticket opened for ${faultBench.name}.`)
    setFaultBench(null)
  }, [faultBench, refreshSnapshot, role])

  const handleRepair = useCallback(async (ticketId: string) => {
    try {
      await labRepository.repairTicket(ticketId)
      await refreshSnapshot()
      setNotice('Bench restored to Working and ticket closed.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not close the maintenance ticket.')
    }
  }, [refreshSnapshot])

  const handleSignOut = useCallback(async () => {
    if (!supabase) return
    setSigningOut(true)
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        setNotice(error.message)
        setSigningOut(false)
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not sign out.')
      setSigningOut(false)
    }
  }, [])

  const closeFaultModal = useCallback(() => setFaultBench(null), [])

  const counts = useMemo(() => ({
    working: snapshot?.benches.filter((bench) => bench.status === 'Working').length ?? 0,
    calibration: snapshot?.benches.filter((bench) => bench.status === 'Needs Calibration').length ?? 0,
    faults: snapshot?.benches.filter((bench) => bench.status === 'Faulty').length ?? 0,
    openTickets: snapshot?.tickets.filter((ticket) => ticket.status === 'Active').length ?? 0,
  }), [snapshot])

  if (!authReady) return <main className="grid min-h-screen place-items-center bg-canvas"><div className="flex items-center gap-3 text-sm font-medium text-muted"><span className="loading-dot" /> Checking your session…</div></main>
  if (!localDemo && (!supabase || !session)) return <AuthPanel onUseLocalDemo={() => { setLoadError(''); setLocalDemo(true) }} />
  if (loadError) return <main className="grid min-h-screen place-items-center bg-canvas p-6"><section className="panel max-w-md p-6"><AlertTriangle className="mb-3 text-[#DC2626]" size={24} /><h1 className="section-title">Lab data unavailable</h1><p className="mt-2 text-sm text-muted">{loadError}</p><button className="primary-button mt-4" onClick={() => window.location.reload()} type="button"><RotateCcw size={15} /> Retry</button></section></main>
  if (!snapshot) return <main className="grid min-h-screen place-items-center bg-canvas"><div className="flex items-center gap-3 text-sm font-medium text-muted"><span className="loading-dot" /> Preparing the lab floor…</div></main>

  const activeNavigation = visibleNavigation.find((item) => item.id === view)
  return <div className="min-h-screen bg-canvas text-ink">
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-[72px] flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-teal text-white"><Cpu size={21} /></span><div><p className="text-lg font-bold leading-5 tracking-tight">LabFlow</p><p className="mt-1 text-xs text-muted">Engineering practicals, in sync</p></div></div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span className={`connection-pill ${mode === 'cloud' ? 'connection-cloud' : 'connection-local'}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{modeLabel(mode)}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-line py-2.5">
          <nav aria-label="Main navigation" className="flex gap-1 overflow-x-auto">
            {visibleNavigation.map((item) => { const Icon = item.icon; return <button aria-current={view === item.id ? 'page' : undefined} className={`nav-tab ${view === item.id ? 'nav-tab-active' : ''}`} key={item.id} onClick={() => setView(item.id)} type="button"><Icon size={15} />{item.label}</button> })}
          </nav>
          {session && mode === 'cloud' ? <div className="flex flex-wrap items-center gap-2"><span className="rounded-md border border-line bg-[#FAFAF8] px-2.5 py-1.5 text-xs font-medium text-muted">{role} · {session.user.email}</span><button className="quiet-button" disabled={signingOut} onClick={() => void handleSignOut()} type="button">{signingOut ? <LoaderCircle aria-hidden="true" className="animate-spin" size={14} /> : <LogOut size={14} />}{signingOut ? 'Signing out…' : 'Sign out'}</button></div> : <div aria-label="Preview demo role" className="role-switch" role="group">{roles.map((item) => <button aria-pressed={role === item} className={`role-option ${role === item ? 'role-option-active' : ''}`} key={item} onClick={() => setRole(item)} type="button">{item}</button>)}</div>}
        </div>
      </div>
    </header>

    <main className="mx-auto max-w-[1440px] px-4 pb-12 pt-7 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-teal"><ShieldCheck size={14} /> Campus environment · ECE lab</div><h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">{activeNavigation?.label ?? 'Lab floor'}</h1><p className="mt-1.5 text-sm text-muted">{role === 'Student' ? 'Get ready for your next practical session.' : role === 'Lab Technician' ? 'Keep instruments reliable and the lab operational.' : 'A clear view of equipment, practical sessions, and lab readiness.'}</p></div>
        <div className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm"><Activity className="text-teal" size={16} /><span className="font-medium text-ink">{snapshot.benches.length} benches</span><span className="text-line">|</span><span className="text-muted">{counts.openTickets} open tickets</span></div>
      </div>

      {view === 'floor' && <>
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric label="Operational" value={counts.working} detail="Ready for allocation" tone="green" icon={<Activity size={16} />} />
          <Metric label="Needs calibration" value={counts.calibration} detail="Service recommended" tone="amber" icon={<GaugeIcon />} />
          <Metric label="Faulty equipment" value={counts.faults} detail="Unavailable for use" tone="red" icon={<AlertTriangle size={16} />} />
          <Metric label="Open tickets" value={counts.openTickets} detail="Awaiting technician" tone="stone" icon={<Wrench size={16} />} />
        </div>
        <section><div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="section-title">Equipment health</h2><p className="section-copy">Instrument sets, usage cycles, and current booking windows.</p></div><div className="hidden items-center gap-2 text-xs text-muted md:flex"><StatusPill status="Working" /><StatusPill status="Needs Calibration" /><StatusPill status="Faulty" /></div></div><BenchGrid benches={snapshot.benches} onReportFault={setFaultBench} /></section>
      </>}
      <Suspense fallback={<ViewLoading />}>
        {view === 'scheduler' && <SchedulerPanel allocations={snapshot.allocations} benches={snapshot.benches} experiments={snapshot.experiments} onSave={handleSaveAllocation} />}
        {view === 'prelab' && <PreLabPanel />}
        {view === 'maintenance' && <MaintenanceQueue benches={snapshot.benches} onRepair={handleRepair} tickets={snapshot.tickets} />}
      </Suspense>

      {snapshot.allocations.length > 0 && view === 'floor' && <section className="mt-8"><div className="mb-3"><h2 className="section-title">Recent batch allocations</h2><p className="section-copy">Latest confirmed practical bench assignments.</p></div><div className="overflow-x-auto rounded-lg border border-line bg-white"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-[#FAFAF8] text-xs uppercase text-muted"><tr><th className="px-4 py-3 font-semibold">Batch</th><th className="px-4 py-3 font-semibold">Experiment</th><th className="px-4 py-3 font-semibold">Bench</th><th className="px-4 py-3 font-semibold">Slot</th><th className="px-4 py-3 font-semibold">Roll numbers</th></tr></thead><tbody className="divide-y divide-line">{snapshot.allocations.slice(0, 8).map((allocation) => <tr key={allocation.id}><td className="px-4 py-3 font-medium text-ink">{allocation.batchName}</td><td className="px-4 py-3 text-muted">{snapshot.experiments.find((item) => item.id === allocation.experimentId)?.name ?? allocation.experimentId}</td><td className="px-4 py-3 font-mono text-xs">{allocation.benchId.toUpperCase()}</td><td className="px-4 py-3 font-mono text-xs">{allocation.slot}</td><td className="px-4 py-3 font-mono text-xs">{allocation.rollNumbers.join(', ')}</td></tr>)}</tbody></table></div></section>}
      <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-muted"><span>LabFlow · Smart Engineering Lab & Practical Manager</span><span className="flex items-center gap-1.5"><FlaskConical size={13} /> Ready for the next practical</span></footer>
    </main>

    {notice && <div aria-live="polite" className="fixed bottom-5 right-5 z-40 flex max-w-sm items-start gap-2 rounded-lg border border-[#BBF7D0] bg-white px-4 py-3 text-sm text-ink shadow-soft" role="status"><ShieldCheck className="mt-0.5 shrink-0 text-[#15803D]" size={16} />{notice}</div>}
    {faultBench && <FaultModal bench={faultBench} onClose={closeFaultModal} onSubmit={handleFault} role={role} />}
  </div>
}

function Metric({ label, value, detail, tone, icon }: { label: string; value: number; detail: string; tone: 'green' | 'amber' | 'red' | 'stone'; icon: import('react').ReactNode }) {
  const toneStyles = { green: 'bg-[#DCFCE7] text-[#15803D]', amber: 'bg-[#FEF3C7] text-[#D97706]', red: 'bg-[#FEE2E2] text-[#DC2626]', stone: 'bg-[#F1EEE5] text-muted' }
  return <div className="panel flex min-h-28 items-center justify-between gap-2 p-4"><div><p className="text-xs font-medium text-muted">{label}</p><p className="mt-1 font-mono text-2xl font-semibold text-ink">{value}</p><p className="mt-1 text-[11px] text-muted">{detail}</p></div><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${toneStyles[tone]}`}>{icon}</span></div>
}

function GaugeIcon() {
  return <Activity size={16} />
}

function ViewLoading() {
  return <div aria-live="polite" className="panel grid min-h-52 place-items-center text-sm text-muted" role="status"><span className="flex items-center gap-3"><span className="loading-dot" /> Loading view…</span></div>
}