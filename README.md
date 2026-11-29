# Hostel Management System

The project uses the approved three-tier architecture:

- Presentation: Next.js application and components under `src/app/` and `src/components/`.
- Business Logic: six domain-module locations under `src/business/modules/`, plus the shared notification and worker locations.
- Data: Prisma/database access, module repositories, and storage boundaries under `src/data/`.

Implementation for S00-S14 is present on main: authentication, notifications, private schedules, shared responsibilities, complaints and escalation, weekly menus and meal arrangements/audits, laundry reservations, and Lost & Found reports/claims. Local test results and outstanding acceptance work are recorded in [docs/test.md](docs/test.md).

## Documentation and work distribution

| Member | Implementation and self-testing |
|---|---|
| Khadija | S00-S02: foundation, authentication/RBAC, notifications |
| Ifadha | S03-S05: schedules, shared responsibilities, reminders |
| Reema | S06-S07: Student and Warden complaints |
| Abiha | S08-S11: escalation, menus, meal arrangements and audits |
| Ishmal | S12-S14: laundry and Lost & Found |

See the ordered [contribution log](docs/GROUP_CONTRIBUTION_LOG.md), [slice register](SLICE_REGISTER.md), [implementation plan](plan.md), [validated PRD](Final_PRD.md), [architecture](architecture.md), [slice specifications](docs/slices/README.md), and [workflow evidence](docs/WORKFLOW_EVIDENCE_LOG.md). Independent review and acceptance are tracked separately from self-testing.

## Prerequisites

- Node.js 22.18 or later
- npm 10 or later
- PostgreSQL database credentials for the implemented workflows; Supabase Storage credentials for Lost & Found photos

The exact package versions are pinned in `package.json`; the checked-in `package-lock.json` supports reproducible installs with `npm ci`.

## Local setup

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL` and a private random `JWT_SECRET` of at least 32 UTF-8 bytes. Never commit `.env`.
3. Install dependencies:

   ```bash
   npm ci
   ```

4. Generate the Prisma client and apply the checked-in migrations to an empty development database:

   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```

   For a database with existing tables, reconcile its schema and migration history first. In particular,
   the users migration precedes the notification and schedule migrations.

5. Use the team's controlled account provisioning process to prepare active test accounts with bcrypt
   password hashes. Open `/login` to sign in. A Manager can provision houses, rooms, Warden assignments,
   and student room memberships at `/room-management`. Set `COMPLAINT_INTAKE_WARDEN_ID` to the
   UUID of the active Warden who handles unassigned complaints. Use **Unassigned intake** in the
   Warden complaint queue for cases without a verified submission house, including older rows
   without a recorded submission house. An assigned Warden verifies the initial
   memberships there; a Manager can correct a placement by transferring the student.

6. Configure feature routing in `.env` using active account UUIDs: `COMPLAINT_ESCALATION_MANAGER_ID`,
   `MEAL_INTAKE_WARDEN_ID`, and `LOST_FOUND_WARDEN_ID`. Complaint intake uses the Warden set above.
   For optional Lost & Found photos, configure `SUPABASE_URL`, `SUPABASE_STORAGE_SERVICE_ROLE_KEY`,
   and `SUPABASE_LOST_FOUND_BUCKET` for a private bucket; keep the service role key server-side.
   Laundry requires active machines; `scripts/seed-laundry-demo.mjs` is available for synthetic local setup.

7. Open **Shared Responsibilities** after signing in. Students with a verified room can propose
   duties. Wardens distribute duties to verified residents. Students accept their own assignments
   and may request Warden assistance. The Warden Assistance page is a read-only queue.

## Run locally

Start the web application:

```bash
npm run dev
```

Start the worker independently in another terminal:

```bash
npm run worker
```

The worker polls every five minutes and calls the Schedules service to deliver private activity
reminders at the first poll in the 30-minute window before an activity starts. The current
implementation skips an activity that has already started and treats a changed start time as a new
reminder event. The same worker delivers responsibility reminders at the approved 24-hour and 1-hour
thresholds. Students can report non-completion after a delivered reminder. The worker also checks
accepted assignments one hour after the deadline, requires a delivered reminder for the current
version, and shares the one-alert-per-duty rule with student reports. Worker attempts are persisted.

For complaint escalation, set `COMPLAINT_ESCALATION_MANAGER_ID` to the UUID of the existing
active Manager designated for S08. Run the worker alongside the app. The Manager can view
assigned cases under **Escalated complaints**. See the [S08 verification steps](docs/slices/S08-complaint-escalation-and-linked-complaints.md#manual-verification).

## Validation commands

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

The tracked suite covers validation, authentication, authorization and domain contracts/services/repositories/routes/views. Shared API responses follow `{ "data": ... }` for success and `{ "error": { "code", "message", "details?" } }` for failures. Run typecheck and build sequentially because build regenerates `.next/types`. See [testing evidence and limitations](docs/test.md) for database/browser coverage.

For the running site's manual test order, use [Manual testing](docs/MANUAL_TESTING.md). Keep both the web app and worker running. The schedule input crash reported on 29 November is fixed; the existing Node/Next.js/dependency versions are retained for coursework testing. The development overlay's “outdated” version notice is separate from an application exception. Dependency audit findings remain recorded as deferred, not resolved.

See the [runtime stabilization audit](docs/RUNTIME_STABILIZATION_AUDIT.md) for cross-slice API/PostgreSQL/browser coverage, confirmed fixes and remaining shared-provider acceptance work. Run production builds in a separate checkout or temporary snapshot while the development server is active; both commands otherwise write to `.next`.

## Environment and secrets

`.env.example` contains placeholders only. Do not commit `.env`, real connection strings, JWTs, passwords, or tokens. `JWT_SECRET` is required and must contain at least 32 UTF-8 bytes. Private secret provisioning and rotation remain operational decisions.
