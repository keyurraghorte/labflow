import { useState, type FormEvent } from 'react'
import { Cpu, KeyRound, LogIn, UserPlus } from 'lucide-react'
import { supabase } from '../lib/supabase'

interface AuthPanelProps {
  onUseLocalDemo: () => void
}

export function AuthPanel({ onUseLocalDemo }: AuthPanelProps) {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setSubmitting(true)
    setMessage('')
    setError('')
    try {
      const cleanEmail = email.trim().toLowerCase()
      if (mode === 'sign-in') {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
        if (authError) throw authError
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (authError) throw authError
        if (!data.session) setMessage('Account created. Check your email to confirm it, then sign in. New accounts start with Student access.')
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Authentication failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function changeMode(nextMode: 'sign-in' | 'sign-up') {
    setMode(nextMode)
    setMessage('')
    setError('')
  }

  return (
    <main className="grid min-h-screen place-items-center bg-canvas p-4 sm:p-6">
      <section className="w-full max-w-md overflow-hidden rounded-xl border border-line bg-white shadow-soft">
        <div className="border-b border-line px-6 pb-5 pt-6 sm:px-8">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal text-white"><Cpu size={21} /></span>
            <div><p className="text-lg font-bold leading-5 text-ink">LabFlow</p><p className="mt-1 text-xs text-muted">Engineering practicals, in sync</p></div>
          </div>
          <div aria-label="Authentication mode" className="role-switch w-fit" role="group">
            <button aria-pressed={mode === 'sign-in'} className={`role-option ${mode === 'sign-in' ? 'role-option-active' : ''}`} onClick={() => changeMode('sign-in')} type="button">Sign in</button>
            <button aria-pressed={mode === 'sign-up'} className={`role-option ${mode === 'sign-up' ? 'role-option-active' : ''}`} onClick={() => changeMode('sign-up')} type="button">Create account</button>
          </div>
          <h1 className="mt-5 text-xl font-semibold text-ink">{mode === 'sign-in' ? 'Welcome back' : 'Create your account'}</h1>
          <p className="mt-1 text-sm leading-5 text-muted">{mode === 'sign-in' ? 'Sign in to access your campus lab workspace.' : 'New accounts receive Student access. A lab administrator assigns staff roles.'}</p>
        </div>
        <form className="space-y-4 px-6 py-5 sm:px-8" onSubmit={handleSubmit}>
          <div><label className="field-label" htmlFor="auth-email">Email</label><input autoComplete="email" className="field-input" id="auth-email" maxLength={254} onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></div>
          <div><label className="field-label" htmlFor="auth-password">Password</label><input autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} className="field-input" id="auth-password" maxLength={128} minLength={8} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} /></div>
          {message && <p className="rounded-md border border-[#BBF7D0] bg-[#DCFCE7] px-3 py-2 text-sm text-[#15803D]" role="status">{message}</p>}
          {error && <p className="rounded-md border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-sm text-[#DC2626]" role="alert">{error}</p>}
          <button className="primary-button w-full" disabled={submitting} type="submit">{mode === 'sign-in' ? <LogIn size={16} /> : <UserPlus size={16} />}{submitting ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}</button>
          <div className="border-t border-line pt-4 text-center">
            <p className="text-xs leading-5 text-muted">Trying LabFlow for a review? Open the local demo with sample data. Changes in demo mode stay in this browser.</p>
            <button className="quiet-button mt-3 w-full" onClick={onUseLocalDemo} type="button"><KeyRound size={15} /> Continue with local demo</button>
          </div>
        </form>
      </section>
    </main>
  )
}