create table if not exists public.lab_benches (
  id text primary key,
  name text not null unique,
  hardware text[] not null default '{}',
  usage_count integer not null default 0 check (usage_count >= 0),
  booked_slot text,
  status text not null default 'Working'
    check (status in ('Working', 'Needs Calibration', 'Faulty'))
);

create table if not exists public.experiments (
  id text primary key,
  name text not null unique,
  course text not null,
  required_hardware text[] not null default '{}'
);

create table if not exists public.batch_allocations (
  id uuid primary key default gen_random_uuid(),
  experiment_id text not null references public.experiments(id) on update cascade on delete restrict,
  bench_id text not null references public.lab_benches(id) on update cascade on delete restrict,
  batch_name text not null check (length(trim(batch_name)) between 1 and 120),
  batch_size integer not null check (batch_size between 1 and 120),
  students_per_bench integer not null check (students_per_bench between 1 and 4),
  slot text not null,
  roll_numbers text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.fault_tickets (
  id uuid primary key default gen_random_uuid(),
  bench_id text not null references public.lab_benches(id) on update cascade on delete restrict,
  description text not null check (length(trim(description)) between 1 and 300),
  reported_by text not null check (length(trim(reported_by)) between 1 and 80),
  status text not null default 'Active' check (status in ('Active', 'Repaired')),
  created_at timestamptz not null default now(),
  repaired_at timestamptz
);

create index if not exists batch_allocations_created_at_idx on public.batch_allocations(created_at desc);
create index if not exists batch_allocations_bench_slot_idx on public.batch_allocations(bench_id, slot);
create index if not exists fault_tickets_queue_idx on public.fault_tickets(status, created_at desc);

alter table public.lab_benches enable row level security;
alter table public.experiments enable row level security;
alter table public.batch_allocations enable row level security;
alter table public.fault_tickets enable row level security;

drop policy if exists "Public can view lab benches" on public.lab_benches;
create policy "Public can view lab benches" on public.lab_benches
  for select to anon using (true);
drop policy if exists "Public can update known lab benches" on public.lab_benches;
create policy "Public can update known lab benches" on public.lab_benches
  for update to anon using (id like 'bench-%') with check (id like 'bench-%');

drop policy if exists "Public can view experiments" on public.experiments;
create policy "Public can view experiments" on public.experiments
  for select to anon using (true);

drop policy if exists "Public can view batch allocations" on public.batch_allocations;
create policy "Public can view batch allocations" on public.batch_allocations
  for select to anon using (true);
drop policy if exists "Public can create bounded batch allocations" on public.batch_allocations;
create policy "Public can create bounded batch allocations" on public.batch_allocations
  for insert to anon with check (batch_size between 1 and 120 and students_per_bench between 1 and 4 and length(trim(batch_name)) between 1 and 120);
drop policy if exists "Public can reset batch allocations" on public.batch_allocations;
create policy "Public can reset batch allocations" on public.batch_allocations
  for delete to anon using (true);

drop policy if exists "Public can view fault tickets" on public.fault_tickets;
create policy "Public can view fault tickets" on public.fault_tickets
  for select to anon using (true);
drop policy if exists "Public can create bounded fault tickets" on public.fault_tickets;
create policy "Public can create bounded fault tickets" on public.fault_tickets
  for insert to anon with check (length(trim(description)) between 1 and 300 and status = 'Active');
drop policy if exists "Public can update fault tickets" on public.fault_tickets;
create policy "Public can update fault tickets" on public.fault_tickets
  for update to anon using (true) with check (status in ('Active', 'Repaired'));
drop policy if exists "Public can reset fault tickets" on public.fault_tickets;
create policy "Public can reset fault tickets" on public.fault_tickets
  for delete to anon using (true);

grant select, update on public.lab_benches to anon;
grant select on public.experiments to anon;
grant select, insert, delete on public.batch_allocations to anon;
grant select, insert, update, delete on public.fault_tickets to anon;

insert into public.lab_benches (id, name, hardware, usage_count, booked_slot, status) values
  ('bench-01', 'Bench 01', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', 'FPGA Kit'], 51, null, 'Working'),
  ('bench-02', 'Bench 02', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', '8051 Kit'], 68, null, 'Working'),
  ('bench-03', 'Bench 03', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', 'FPGA Kit'], 85, null, 'Working'),
  ('bench-04', 'Bench 04', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', '8051 Kit'], 33, '09:00-11:00', 'Faulty'),
  ('bench-05', 'Bench 05', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', 'FPGA Kit'], 67, '14:00-16:00', 'Working'),
  ('bench-06', 'Bench 06', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', '8051 Kit'], 84, null, 'Working'),
  ('bench-07', 'Bench 07', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', 'FPGA Kit'], 32, null, 'Needs Calibration'),
  ('bench-08', 'Bench 08', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', '8051 Kit'], 49, '09:00-11:00', 'Working'),
  ('bench-09', 'Bench 09', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', 'FPGA Kit'], 66, null, 'Working'),
  ('bench-10', 'Bench 10', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', '8051 Kit'], 83, '14:00-16:00', 'Working'),
  ('bench-11', 'Bench 11', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', 'FPGA Kit'], 100, null, 'Working'),
  ('bench-12', 'Bench 12', array['CRO', 'Function Generator', 'DC Power Supply', 'Digital Multimeter', '8051 Kit'], 48, '09:00-11:00', 'Working')
on conflict (id) do nothing;

insert into public.experiments (id, name, course, required_hardware) values
  ('exp-ohms-law', 'Ohm''s Law and Network Theorems', 'Basic Electrical Engineering', array['DC Power Supply', 'Digital Multimeter']),
  ('exp-rc-response', 'RC Transient Response', 'Electronic Circuits', array['CRO', 'Function Generator', 'DC Power Supply']),
  ('exp-8051-timer', '8051 Timer and Counter', 'Microcontrollers', array['8051 Kit']),
  ('exp-fpga-adder', 'FPGA Combinational Logic', 'Digital Systems', array['FPGA Kit'])
on conflict (id) do nothing;