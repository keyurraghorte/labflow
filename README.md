# LabFlow

Smart Engineering Lab & Practical Manager for campus engineering laboratories. LabFlow coordinates bench readiness, practical batch allocation, maintenance tickets, and pre-lab observations in one responsive workspace.

## Chosen Vertical

Campus Environment: Electronics and Computer Engineering (ECE) teaching laboratories.

## Identified Problem

Laboratory teams often track bench availability, equipment faults, practical group allocation, and student observations in separate spreadsheets or paper logs. That makes faulty or uncalibrated instruments easy to allocate accidentally, creates avoidable timetable conflicts, and leaves students with little feedback before a practical assessment.

## Proposed Solution

LabFlow provides a lab floor view, a constraint-based batch scheduler, a maintenance queue, and a pre-lab measurement analyzer. Supabase email/password accounts protect shared cloud data; reviewers can still open a browser-local demo without signing in.

## Approach and Logic

- The floor view tracks 12 instrument benches, usage cycles, booked slots, and hardware health. Bench 04 starts Faulty and Bench 07 starts Needs Calibration.
- The scheduler rejects invalid numeric inputs, excludes faulty and non-working benches, filters for required experiment hardware, avoids benches booked in the requested slot, and assigns the least-used compatible benches first. Student roll numbers are assigned sequentially. Capacity overflow and the next slot with available compatible equipment are shown before confirmation.
- Confirmed assignments are saved per bench, and usage counts and booking slots are updated.
- The pre-lab analyzer calculates absolute percentage deviation from theory, treats a zero theoretical target without division, flags deviations above 10%, and generates three viva prompts for the weakest reading.
- Fault reports update bench health and create a ticket. The technician queue prioritizes faulty and heavily used benches; closing a ticket restores the bench to Working.

## Technology Stack

- React 18 and TypeScript with strict compiler checks
- Vite and Tailwind CSS
- Lucide React icons
- Supabase JavaScript client and PostgreSQL with Row Level Security
- Vercel static deployment with SPA rewrites and security headers

## Architecture and Verification

- `src/App.tsx` coordinates the authenticated session, active role, shared lab snapshot, and four role-filtered views. Scheduler, pre-lab, and maintenance views are loaded on demand.
- `src/services/labRepository.ts` provides the cloud repository and validated browser-local demo fallback. `src/utils/` contains the scheduler, reading analyzer, and role-to-view permissions.
- `supabase/schema.sql` defines the tables, role profiles, triggers, grants, and row-level security policies.
- Vitest runs the real scheduling and analysis utilities plus UI tests for demo launch, role switching, navigation, and the fault dialog.

Run the app and checks from the repository root:

```bash
npm install
npm run dev
npm test
npm run build
```

## Supabase and Vercel Setup

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor. For an existing LabFlow project, run the updated file again to replace its old anonymous policies with authenticated policies; the migration preserves existing lab rows and demo records.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project's URL and public anon/publishable key. Never put a `service_role` or `sb_secret_` key in a `VITE_` variable.
3. Install and run locally with `npm install` and `npm run dev`. If Supabase is unavailable or not configured, LabFlow uses seeded browser-local demo data. When cloud is available, users sign in or create an account before accessing shared records.
4. In Vercel, import the Git repository, keep the default Vite build command (`npm run build`) and output directory (`dist`), and add the two public Supabase environment variables for the Production, Preview, and Development environments as needed.
5. In Supabase Auth settings, configure the site URL and allowed redirect URLs for the Vercel domain. Email confirmation may be enabled; new users then confirm their email before signing in.
6. Deploy. `vercel.json` directs application routes to `index.html` and adds the configured security response headers.

New accounts receive the Student role. A project administrator can promote a trusted account to a staff role in the Supabase SQL Editor after signup, for example:

```sql
update public.lab_members
set role = 'Faculty / Lab In-Charge'
where user_id = (select id from auth.users where email = 'staff@example.edu');
```

Use `Lab Technician` instead for a technician account. Do not let users choose their own staff role during signup.

## Working Methodology

Cloud users receive one database-assigned role: Faculty / Lab In-Charge, Student, or Lab Technician. Faculty and technicians can schedule batches and repair tickets; students can use pre-lab analysis and report faults. The local demo allows role previewing without changing cloud records.

## Security and Code Quality Measures

- Strict TypeScript interfaces are used for application data; no `any` types are declared.
- Browser configuration reads only Vite environment variables and rejects server-only Supabase keys at runtime.
- Text fields are trimmed and bounded; batch names are limited to 120 characters and ticket descriptions to 300. Numeric values are finite and clamped to supported ranges.
- Browser storage parsing is guarded and schema-validated. React renders user strings as text; the app does not use HTML injection, dynamic code evaluation, or document-writing APIs.
- RLS is enabled for every application table. Anonymous database access is revoked; authenticated policies use database-assigned roles, and new accounts default to Student. Staff roles must be assigned by a trusted project administrator. Ticket triggers synchronize bench status inside the database.
- Local demo mode uses synthetic browser-local data and does not sign in. Do not enter real student records in the demo.
- The Supabase anon key is intended for browser use with RLS; service-role and secret keys must remain server-side.
- Vercel sends `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy` headers.

## Assumptions

- A bench can support one confirmed practical booking per time slot, and the selected students-per-bench value determines its allocation capacity.
- Roll numbers are generated from a user-provided prefix and starting integer; the demo does not hold a student directory.
- Hardware inventories and experiment requirements are illustrative ECE teaching-lab data and can be adapted in the seed data.
- With Supabase configured, run the schema SQL before using authenticated cloud mode. If the cloud becomes unavailable, changes go to browser-local storage and are not automatically synchronized back to Supabase.
- Browser-local fallback is device- and browser-specific. Use Supabase for shared campus records.
