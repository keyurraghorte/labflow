import { useState, type FormEvent } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import type { LabBench, UserRole } from '../types/lab'

interface FaultModalProps {
  bench: LabBench
  role: UserRole
  onClose: () => void
  onSubmit: (description: string) => Promise<void>
}

export function FaultModal({ bench, role, onClose, onSubmit }: FaultModalProps) {
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanDescription = description.trim().slice(0, 300)
    if (!cleanDescription) {
      setError('Describe the hardware issue before submitting.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSubmit(cleanDescription)
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not save this ticket.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#1C1917]/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section aria-labelledby="fault-title" aria-modal="true" className="w-full max-w-lg rounded-xl border border-line bg-white shadow-2xl" role="dialog">
        <header className="flex items-start justify-between border-b border-line px-5 py-4">
          <div className="flex gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#FEE2E2] text-[#DC2626]"><AlertTriangle size={18} /></span>
            <div><h2 className="font-semibold text-ink" id="fault-title">Report hardware fault</h2><p className="mt-0.5 font-mono text-xs text-muted">{bench.name} · {bench.id.toUpperCase()}</p></div>
          </div>
          <button aria-label="Close dialog" className="icon-button" onClick={onClose} type="button"><X size={18} /></button>
        </header>
        <form className="space-y-4 p-5" onSubmit={handleSubmit}>
          <label className="field-label" htmlFor="fault-description">Fault description <span className="font-normal text-muted">(up to 300 characters)</span></label>
          <textarea autoFocus className="field-input min-h-28 resize-y" id="fault-description" maxLength={300} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the instrument, symptom, and any safety concern..." value={description} />
          <p className="-mt-3 text-right text-xs text-muted">{description.length}/300</p>
          <p className="text-xs text-muted">Reported by {role}</p>
          {error && <p className="text-sm font-medium text-[#DC2626]" role="alert">{error}</p>}
          <footer className="flex justify-end gap-2 border-t border-line pt-4">
            <button className="quiet-button" onClick={onClose} type="button">Cancel</button>
            <button className="primary-button" disabled={saving} type="submit">{saving ? 'Submitting…' : 'Create maintenance ticket'}</button>
          </footer>
        </form>
      </section>
    </div>
  )
}