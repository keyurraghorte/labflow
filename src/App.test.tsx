import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./lib/supabase', () => ({ supabase: null }))

import App from './App'

async function enterLocalDemo(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /continue with local demo/i }))
  await screen.findByRole('navigation', { name: 'Main navigation' })
  await screen.findByText('Mode: Local Demo Fallback')
}

describe('LabFlow workspace', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('launches the local demo and preserves role-specific view switching', async () => {
    const user = userEvent.setup()
    render(<App />)
    await enterLocalDemo(user)

    const navigation = screen.getByRole('navigation', { name: 'Main navigation' })
    await user.click(screen.getByRole('button', { name: 'Student' }))
    expect(within(navigation).getByRole('button', { name: 'Pre-lab & viva' })).toBeInTheDocument()
    expect(within(navigation).queryByRole('button', { name: 'Batch scheduler' })).not.toBeInTheDocument()
    await user.click(within(navigation).getByRole('button', { name: 'Pre-lab & viva' }))
    expect(await screen.findByRole('heading', { name: 'Pre-lab observations' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Analyze readings' }))
    expect(await screen.findByRole('heading', { name: 'Review recommended' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Lab Technician' }))
    expect(within(navigation).getByRole('button', { name: 'Maintenance' })).toBeInTheDocument()
    expect(within(navigation).queryByRole('button', { name: 'Pre-lab & viva' })).not.toBeInTheDocument()
    await user.click(within(navigation).getByRole('button', { name: 'Maintenance' }))
    expect(await screen.findByRole('heading', { name: 'Active maintenance queue' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Faculty / Lab In-Charge' }))
    expect(within(navigation).getByRole('button', { name: 'Batch scheduler' })).toBeInTheDocument()
    await user.click(within(navigation).getByRole('button', { name: 'Batch scheduler' }))
    expect(await screen.findByRole('heading', { name: 'Batch scheduler', level: 1 })).toBeInTheDocument()
    await user.click(within(navigation).getByRole('button', { name: 'Lab floor' }))
    expect(await screen.findByRole('heading', { name: 'Equipment health' })).toBeInTheDocument()
  })

  it('opens the fault dialog and closes it with Escape, restoring focus', async () => {
    const user = userEvent.setup()
    render(<App />)
    await enterLocalDemo(user)

    const reportButton = screen.getAllByRole('button', { name: 'Report hardware fault' })[0]
    expect(reportButton).toBeDefined()
    await user.click(reportButton!)

    const dialog = await screen.findByRole('dialog', { name: 'Report hardware fault' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(within(dialog).getByRole('textbox', { name: /fault description/i })).toBeInTheDocument()
    await user.type(within(dialog).getByRole('textbox', { name: /fault description/i }), '   ')
    await user.click(within(dialog).getByRole('button', { name: 'Create maintenance ticket' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Describe the hardware issue')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(reportButton).toHaveFocus()
  })
})