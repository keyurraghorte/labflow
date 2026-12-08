import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: {
    auth: {
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
    },
    from: vi.fn(),
  },
}))

vi.mock('../lib/supabase', () => ({ supabase: supabaseMock }))

import { AuthPanel } from './AuthPanel'

describe('AuthPanel', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('creates member accounts and explains email confirmation', async () => {
    const user = userEvent.setup()
    supabaseMock.auth.signUp.mockResolvedValue({ data: { session: null, user: { id: 'user-1' } }, error: null })
    render(<AuthPanel onUseLocalDemo={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await user.type(screen.getByRole('textbox', { name: 'Email' }), '  NEW@EXAMPLE.COM ')
    await user.type(screen.getByLabelText('Password'), 'valid-password')
    const form = screen.getByRole('textbox', { name: 'Email' }).closest('form')
    expect(form).not.toBeNull()
    await user.click(within(form!).getByRole('button', { name: 'Create account' }))

    expect(supabaseMock.auth.signUp).toHaveBeenCalledWith(expect.objectContaining({ email: 'new@example.com' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Check your inbox for the confirmation link')
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
  })

  it('rejects non-technician accounts in the technician login path', async () => {
    const user = userEvent.setup()
    supabaseMock.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'user-1' }, session: {} },
      error: null,
    })
    const maybeSingle = vi.fn().mockResolvedValue({ data: { role: 'Student' }, error: null })
    const eq = vi.fn().mockReturnValue({ maybeSingle })
    const select = vi.fn().mockReturnValue({ eq })
    supabaseMock.from.mockReturnValue({ select })
    supabaseMock.auth.signOut.mockResolvedValue({ error: null })
    render(<AuthPanel onUseLocalDemo={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Lab Technician' }))
    await user.type(screen.getByRole('textbox', { name: 'Email' }), 'member@example.com')
    await user.type(screen.getByLabelText('Password'), 'valid-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('does not have Lab Technician access')
    expect(supabaseMock.auth.signOut).toHaveBeenCalledOnce()
    expect(maybeSingle).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: 'Continue with local demo' })).not.toBeInTheDocument()
  })
})