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

create table if not exists public.lab_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'Student'
    check (role in ('Faculty / Lab In-Charge', 'Student', 'Lab Technician'))
);

create or replace function public.current_lab_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.lab_members where user_id = auth.uid()
$$;

create or replace function public.create_lab_member_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.lab_members (user_id, role)
  values (new.id, 'Student')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_labflow on auth.users;
create trigger on_auth_user_created_labflow
  after insert on auth.users
  for each row execute function public.create_lab_member_profile();

insert into public.lab_members (user_id, role)
select id, 'Student' from auth.users
on conflict (user_id) do nothing;

create or replace function public.sync_bench_status_from_ticket()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and new.status = 'Active' then
    update public.lab_benches set status = 'Faulty' where id = new.bench_id;
  elsif tg_op = 'UPDATE' and old.status = 'Active' and new.status = 'Repaired' then
    update public.lab_benches
    set status = case when exists (
      select 1 from public.fault_tickets
      where bench_id = new.bench_id and id <> new.id and status = 'Active'
    ) then 'Faulty' else 'Working' end
    where id = new.bench_id;
  end if;
  return new;
end;
$$;

drop trigger if exists sync_bench_status_from_ticket on public.fault_tickets;
create trigger sync_bench_status_from_ticket
  after insert or update of status on public.fault_tickets
  for each row execute function public.sync_bench_status_from_ticket();

alter table public.lab_benches enable row level security;
alter table public.experiments enable row level security;
alter table public.batch_allocations enable row level security;
alter table public.fault_tickets enable row level security;
alter table public.lab_members enable row level security;

drop policy if exists "Public can view lab benches" on public.lab_benches;
drop policy if exists "Public can update known lab benches" on public.lab_benches;
drop policy if exists "Authenticated members can view lab benches" on public.lab_benches;
create policy "Authenticated members can view lab benches" on public.lab_benches
  for select to authenticated using (true);
drop policy if exists "Lab staff can update bookings" on public.lab_benches;
create policy "Lab staff can update bookings" on public.lab_benches
  for update to authenticated
  using (public.current_lab_role() in ('Faculty / Lab In-Charge', 'Lab Technician'))
  with check (public.current_lab_role() in ('Faculty / Lab In-Charge', 'Lab Technician'));

drop policy if exists "Public can view experiments" on public.experiments;
drop policy if exists "Authenticated members can view experiments" on public.experiments;
create policy "Authenticated members can view experiments" on public.experiments
  for select to authenticated using (true);

drop policy if exists "Public can view batch allocations" on public.batch_allocations;
drop policy if exists "Public can create bounded batch allocations" on public.batch_allocations;
drop policy if exists "Public can reset batch allocations" on public.batch_allocations;
drop policy if exists "Authenticated members can view batch allocations" on public.batch_allocations;
create policy "Authenticated members can view batch allocations" on public.batch_allocations
  for select to authenticated using (true);
drop policy if exists "Lab staff can create bounded batch allocations" on public.batch_allocations;
create policy "Lab staff can create bounded batch allocations" on public.batch_allocations
  for insert to authenticated
  with check (
    public.current_lab_role() in ('Faculty / Lab In-Charge', 'Lab Technician')
    and batch_size between 1 and 120
    and students_per_bench between 1 and 4
    and length(trim(batch_name)) between 1 and 120
  );

drop policy if exists "Public can view fault tickets" on public.fault_tickets;
drop policy if exists "Public can create bounded fault tickets" on public.fault_tickets;
drop policy if exists "Public can update fault tickets" on public.fault_tickets;
drop policy if exists "Public can reset fault tickets" on public.fault_tickets;
drop policy if exists "Authenticated members can view fault tickets" on public.fault_tickets;
create policy "Authenticated members can view fault tickets" on public.fault_tickets
  for select to authenticated using (true);
drop policy if exists "Authenticated members can report bounded faults" on public.fault_tickets;
create policy "Authenticated members can report bounded faults" on public.fault_tickets
  for insert to authenticated
  with check (
    status = 'Active'
    and length(trim(description)) between 1 and 300
    and length(trim(reported_by)) between 1 and 80
  );
drop policy if exists "Lab staff can close active fault tickets" on public.fault_tickets;
create policy "Lab staff can close active fault tickets" on public.fault_tickets
  for update to authenticated
  using (
    status = 'Active'
    and public.current_lab_role() in ('Faculty / Lab In-Charge', 'Lab Technician')
  )
  with check (
    status = 'Repaired'
    and public.current_lab_role() in ('Faculty / Lab In-Charge', 'Lab Technician')
  );

drop policy if exists "Members can view their own lab profile" on public.lab_members;
create policy "Members can view their own lab profile" on public.lab_members
  for select to authenticated using (user_id = auth.uid());

revoke all on public.lab_benches, public.experiments, public.batch_allocations, public.fault_tickets, public.lab_members from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.lab_benches, public.experiments, public.batch_allocations, public.fault_tickets to authenticated;
grant update (booked_slot, usage_count) on public.lab_benches to authenticated;
grant insert on public.batch_allocations to authenticated;
grant insert on public.fault_tickets to authenticated;
grant update (status, repaired_at) on public.fault_tickets to authenticated;
grant select on public.lab_members to authenticated;

revoke all on function public.current_lab_role() from public, anon;
grant execute on function public.current_lab_role() to authenticated;
revoke all on function public.create_lab_member_profile() from public, anon, authenticated;
revoke all on function public.sync_bench_status_from_ticket() from public, anon, authenticated;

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