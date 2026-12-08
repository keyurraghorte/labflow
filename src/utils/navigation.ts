import { BookOpenCheck, Boxes, LayoutDashboard, Wrench } from 'lucide-react'
import type { UserRole } from '../types/lab'

export type ViewId = 'floor' | 'scheduler' | 'prelab' | 'maintenance'

export interface NavigationItem {
  id: ViewId
  label: string
  icon: typeof LayoutDashboard
  roles: UserRole[]
}

export const facultyRole: UserRole = 'Faculty / Lab In-Charge'
export const studentRole: UserRole = 'Student'
export const technicianRole: UserRole = 'Lab Technician'
export const roles: UserRole[] = [facultyRole, studentRole, technicianRole]

export const navigation: NavigationItem[] = [
  { id: 'floor', label: 'Lab floor', icon: LayoutDashboard, roles },
  { id: 'scheduler', label: 'Batch scheduler', icon: Boxes, roles: [facultyRole, technicianRole] },
  { id: 'prelab', label: 'Pre-lab & viva', icon: BookOpenCheck, roles: [facultyRole, studentRole] },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench, roles: [facultyRole, technicianRole] },
]

export function getVisibleNavigation(role: UserRole): NavigationItem[] {
  return navigation.filter((item) => item.roles.includes(role))
}