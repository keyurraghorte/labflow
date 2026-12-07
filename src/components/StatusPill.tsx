import type { HardwareStatus } from '../types/lab'

const styles: Record<HardwareStatus, string> = {
  Working: 'border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]',
  'Needs Calibration': 'border-[#FDE68A] bg-[#FEF3C7] text-[#D97706]',
  Faulty: 'border-[#FECACA] bg-[#FEE2E2] text-[#DC2626]',
}

export function StatusPill({ status }: { status: HardwareStatus }) {
  const dot = status === 'Working' ? 'bg-[#15803D]' : status === 'Faulty' ? 'bg-[#DC2626]' : 'bg-[#D97706]'
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {status}
    </span>
  )
}