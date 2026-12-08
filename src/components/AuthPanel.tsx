import { useState, type FormEvent } from 'react'
import { Cpu, KeyRound, LogIn, UserPlus } from 'lucide-react'
import { supabase } from '../lib/supabase'

interface AuthPanelProps {
  onUseLocalDemo: () => void
}

export function AuthPanel({ onUseLocalDemo }: AuthPanelProps) {
  const [loginAudience, setLoginAudience] = useState<'member' | 'technician'>('member')
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [emailRateLimited, setEmailRateLimited] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setSubmitting(true)
    setMessage('')
    setError('')
    setEmailRateLimited(false)
    try {
      const cleanEmail = email.trim().toLowerCase()
      if (mode === 'sign-in') {
        const { data, error: authError } = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
        if (authError) throw authError
        if (loginAudience === 'technician') {
          const { data: member, error: roleError } = await supabase
            .from('lab_members')
            .select('role')
            .eq('user_id', data.user.id)
            .maybeSingle()
          if (roleError || member?.role !== 'Lab Technician') {
            await supabase.auth.signOut()
            throw new Error('This account does not have Lab Technician access. Ask a project administrator to assign that role, then sign in again.')
          }
        }
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (authError) throw authError
        if (!data.session) {
          setMode('sign-in')
          setPassword('')
          setMessage('Check your inbox for the confirmation link. After verifying, return here and sign in with the same email and password. If you already have an account, use Sign in instead of creating another.')
        }
      }
    } catch (authError) {
      const errorMessage = authError instanceof Error ? authError.message : 'Authentication failed. Please try again.'
      if (/invalid login credentials/i.test(errorMessage)) {
        setError('Invalid email or password. If this is a new account, confirm your email using the Gmail link first. Otherwise, check the email and password you used when creating the account. Do not create another account.')
      } else if (/email rate limit exceeded|rate limit/i.test(errorMessage)) {
        setEmailRateLimited(true)
        setError('Supabase temporarily limited confirmation emails after repeated signup attempts. Wait before trying again. If you already created this account, switch to Sign in; otherwise ask the project admin to configure custom SMTP in Supabase Auth.')
      } else if (/error sending confirmation email/i.test(errorMessage)) {
        setError('Supabase could not send the confirmation email. The project admin must configure valid SMTP credentials and a sender address on a verified Resend domain. Do not keep retrying signup; try again after SMTP is fixed.')
      } else {
        setError(/email not confirmed/i.test(errorMessage)
          ? 'Verify your email using the link we sent, then sign in with the same email and password.'
          : errorMessage)
      }
    } finally {
      setSubmitting(false)
    }
  }

  function changeMode(nextMode: 'sign-in' | 'sign-up') {
    setMode(nextMode)
    setMessage('')
    setError('')
    setEmailRateLimited(false)
  }

  function changeLoginAudience(nextAudience: 'member' | 'technician') {
    setLoginAudience(nextAudience)
    setMode('sign-in')
    setPassword('')
    setMessage('')
    setError('')
    setEmailRateLimited(false)
  }

  return (
    <main className="grid min-h-screen place-items-center bg-canvas p-4 sm:p-6">
      <section className="w-full max-w-md overflow-hidden rounded-xl border border-line bg-white shadow-soft">
        <div className="border-b border-line px-6 pb-5 pt-6 sm:px-8">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal text-white"><Cpu size={21} /></span>
            <div><p className="text-lg font-bold leading-5 text-ink">LabFlow</p><p className="mt-1 text-xs text-muted">Engineering practicals, in sync</p></div>
          </div>
          <div aria-label="Login type" className="role-switch w-fit" role="group">
            <button aria-pressed={loginAudience === 'member'} className={`role-option ${loginAudience === 'member' ? 'role-option-active' : ''}`} onClick={() => changeLoginAudience('member')} type="button">Member</button>
            <button aria-pressed={loginAudience === 'technician'} className={`role-option ${loginAudience === 'technician' ? 'role-option-active' : ''}`} onClick={() => changeLoginAudience('technician')} type="button">Lab Technician</button>
          </div>
          {loginAudience === 'member' && <div aria-label="Authentication mode" className="role-switch mt-4 w-fit" role="group">
            <button aria-pressed={mode === 'sign-in'} className={`role-option ${mode === 'sign-in' ? 'role-option-active' : ''}`} disabled={!supabase} onClick={() => changeMode('sign-in')} type="button">Sign in</button>
            <button aria-pressed={mode === 'sign-up'} className={`role-option ${mode === 'sign-up' ? 'role-option-active' : ''}`} disabled={!supabase} onClick={() => changeMode('sign-up')} type="button">Create account</button>
          </div>}
          <h1 className="mt-5 text-xl font-semibold text-ink">{loginAudience === 'technician' ? 'Technician sign in' : mode === 'sign-in' ? 'Welcome back' : 'Create your account'}</h1>
          <p className="mt-1 text-sm leading-5 text-muted">{loginAudience === 'technician' ? 'Use an account that has been assigned Lab Technician access by a project administrator.' : mode === 'sign-in' ? 'Sign in to access your campus lab workspace.' : 'New accounts receive Student access. A lab administrator assigns staff roles.'}</p>
        </div>
        <form className="space-y-4 px-6 py-5 sm:px-8" onSubmit={handleSubmit}>
          {!supabase && <p className="rounded-md border border-[#FDE68A] bg-[#FEF3C7] px-3 py-2 text-sm text-[#92400E]" role="status">Cloud sign-in is not configured. Add your Supabase URL and public anon key to `.env.local`, then restart the dev server.</p>}
          <div><label className="field-label" htmlFor="auth-email">Email</label><input autoComplete="email" className="field-input" disabled={!supabase} id="auth-email" maxLength={254} onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></div>
          <div><label className="field-label" htmlFor="auth-password">Password</label><input autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} className="field-input" disabled={!supabase} id="auth-password" maxLength={128} minLength={8} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} /></div>
          {message && <p className="rounded-md border border-[#BBF7D0] bg-[#DCFCE7] px-3 py-2 text-sm text-[#15803D]" role="status">{message}</p>}
          {error && <p className="rounded-md border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-sm text-[#DC2626]" role="alert">{error}</p>}
          {emailRateLimited && mode === 'sign-up' && <button className="quiet-button w-full" onClick={() => changeMode('sign-in')} type="button">Switch to sign in</button>}
          <button className="primary-button w-full" disabled={submitting || !supabase} type="submit">{mode === 'sign-in' ? <LogIn size={16} /> : <UserPlus size={16} />}{submitting ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}</button>
          {loginAudience === 'member' && <div className="border-t border-line pt-4 text-center">
            <p className="text-xs leading-5 text-muted">Trying LabFlow for a review? Open the local demo with sample data. Changes in demo mode stay in this browser.</p>
            <button className="quiet-button mt-3 w-full" onClick={onUseLocalDemo} type="button"><KeyRound size={15} /> Continue with local demo</button>
          </div>}
        </form>
      </section>
    </main>
  )
}