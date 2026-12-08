import { describe, expect, it } from 'vitest'
import { getVisibleNavigation } from './navigation'
import type { UserRole } from '../types/lab'

describe('role navigation permissions', () => {
  it.each([
    ['Faculty / Lab In-Charge', ['floor', 'scheduler', 'prelab', 'maintenance']],
    ['Student', ['floor', 'prelab']],
    ['Lab Technician', ['floor', 'scheduler', 'maintenance']],
  ] as const satisfies readonly (readonly [UserRole, readonly string[]])[])(
    '%s sees only its assigned views',
    (role, expectedIds) => {
      expect(getVisibleNavigation(role).map((item) => item.id)).toEqual(expectedIds)
    },
  )
})