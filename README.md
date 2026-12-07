# LabFlow

Smart Engineering Lab & Practical Manager for campus engineering laboratories. LabFlow coordinates bench readiness, practical batch allocation, maintenance tickets, and pre-lab observations in one responsive workspace.

## Chosen Vertical

Campus Environment: Electronics and Computer Engineering (ECE) teaching laboratories.

## Identified Problem

Laboratory teams often track bench availability, equipment faults, practical group allocation, and student observations in separate spreadsheets or paper logs. That makes faulty or uncalibrated instruments easy to allocate accidentally, creates avoidable timetable conflicts, and leaves students with little feedback before a practical assessment.

## Proposed Solution

LabFlow provides a shared lab floor view with equipment status, a constraint-based batch scheduler, a maintenance queue, and a pre-lab measurement analyzer that creates focused viva prompts. It runs immediately in a validated browser-local demo mode and can persist shared data to Supabase when configured.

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

## Supabase and Vercel Setup

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project's URL and public anon/publishable key. Never put a `service_role` or `sb_secret_` key in a `VITE_` variable.
3. Install and run locally with `npm install` and `npm run dev`. Without valid, reachable Supabase credentials, LabFlow automatically uses its seeded local demo data.
4. In Vercel, import the Git repository, keep the default Vite build command (`npm run build`) and output directory (`dist`), and add the two public Supabase environment variables for the Production, Preview, and Development environments as needed.
5. Deploy. `vercel.json` directs application routes to `index.html` and adds the configured security response headers.

## Working Methodology

The interface supports three role perspectives: Faculty / Lab In-Charge, Student, and Lab Technician. Faculty coordinate benches and batches, students use the pre-lab analyzer, and technicians manage repair tickets. Role switching is a client-side workflow aid, not authentication. Reset Demo Data restores the original 12 benches and clears allocations and tickets in the selected persistence mode.

## Security and Code Quality Measures

- Strict TypeScript interfaces are used for application data; no `any` types are declared.
- Browser configuration reads only Vite environment variables and rejects server-only Supabase keys at runtime.
- Text fields are trimmed and bounded; batch names are limited to 120 characters and ticket descriptions to 300. Numeric values are finite and clamped to supported ranges.
- Browser storage parsing is guarded and schema-validated. React renders user strings as text; the app does not use HTML injection, dynamic code evaluation, or document-writing APIs.
- RLS is enabled for every application table, with separate table/operation policies and database constraints. This no-login campus demo grants the public `anon` role access needed for shared read/write behavior, so RLS is not an identity boundary. Do not store sensitive or personally identifying student information in this configuration. For production use with private data, add Supabase Auth and restrict policies to authenticated users and institution-specific roles.
- The Supabase anon key is intended for browser use with RLS; service-role and secret keys must remain server-side.
- Vercel sends `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy` headers.

## Assumptions

- A bench can support one confirmed practical booking per time slot, and the selected students-per-bench value determines its allocation capacity.
- Roll numbers are generated from a user-provided prefix and starting integer; the demo does not hold a student directory.
- Hardware inventories and experiment requirements are illustrative ECE teaching-lab data and can be adapted in the seed data.
- With Supabase configured, the schema migration must be applied before the cloud connection is considered ready. If the cloud becomes unavailable, new changes go to local browser storage and are not automatically synchronized back to Supabase.
- Browser-local fallback is device- and browser-specific. Use Supabase for shared campus records.
