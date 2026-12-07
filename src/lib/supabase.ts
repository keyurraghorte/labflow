import { createClient } from '@supabase/supabase-js'

type Table<Row extends Record<string, unknown>, Insert extends Record<string, unknown>, Update extends Record<string, unknown> = Partial<Insert>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

interface BenchRow extends Record<string, unknown> {
  id: string
  name: string
  hardware: string[]
  usage_count: number
  booked_slot: string | null
  status: 'Working' | 'Needs Calibration' | 'Faulty'
}

interface ExperimentRow extends Record<string, unknown> {
  id: string
  name: string
  course: string
  required_hardware: string[]
}

interface AllocationRow extends Record<string, unknown> {
  id: string
  experiment_id: string
  bench_id: string
  batch_name: string
  batch_size: number
  students_per_bench: number
  slot: string
  roll_numbers: string[]
  created_at: string
}

interface TicketRow extends Record<string, unknown> {
  id: string
  bench_id: string
  description: string
  reported_by: string
  status: 'Active' | 'Repaired'
  created_at: string
  repaired_at: string | null
}

interface LabMemberRow extends Record<string, unknown> {
  user_id: string
  role: 'Faculty / Lab In-Charge' | 'Student' | 'Lab Technician'
}

export interface Database {
  public: {
    Tables: {
      lab_benches: Table<BenchRow, Omit<BenchRow, 'id'> & { id?: string }>
      experiments: Table<ExperimentRow, ExperimentRow>
      batch_allocations: Table<AllocationRow, Omit<AllocationRow, 'id' | 'created_at'> & { id?: string; created_at?: string }>
      fault_tickets: Table<TicketRow, Omit<TicketRow, 'id' | 'created_at' | 'repaired_at'> & { id?: string; created_at?: string; repaired_at?: string | null }>
      lab_members: Table<LabMemberRow, LabMemberRow>
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

function isServerOnlyKey(key: string): boolean {
  if (/service_role|sb_secret_/i.test(key)) return true
  const payload = key.split('.')[1]
  if (!payload) return false
  try {
    const paddedPayload = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=')
    const decoded: unknown = JSON.parse(atob(paddedPayload))
    return typeof decoded === 'object' && decoded !== null && 'role' in decoded && decoded.role === 'service_role'
  } catch {
    return false
  }
}

if (isServerOnlyKey(supabaseAnonKey)) {
  throw new Error('A server-only Supabase key was supplied to the browser. Use the anon/publishable key.')
}

if (supabaseUrl) {
  try {
    const parsedUrl = new URL(supabaseUrl)
    if (parsedUrl.protocol !== 'https:' && parsedUrl.hostname !== 'localhost') {
      throw new Error('Supabase URL must use HTTPS outside localhost.')
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('must use HTTPS')) throw error
    throw new Error('VITE_SUPABASE_URL must be a valid URL.')
  }
}

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null