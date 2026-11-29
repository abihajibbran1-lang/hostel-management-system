# Runtime stabilization audit - 29 November 2026

Abiha requested an application-wide integration audit and explicitly authorized confirmed frontend and backend bug fixes. Codex performed this AI-assisted verification. It is not independent human acceptance or a change to S00-S14 ownership.

## Scope and isolation

Reviewed the existing frontend, registered API methods and dynamic parameters, request/response contracts, domain services, repositories, Prisma models/migrations and worker/storage boundaries. Tested actual workflows through a temporary Next.js server, real HTTP authentication cookies, Prisma and a disposable PostgreSQL 18 instance. Browser journeys use headless Chrome with native typing, real form handlers and actual API responses.

All writes used synthetic accounts in a dedicated localhost database. The 16 existing migrations were applied unchanged to that empty database. Supabase was not reset, seeded or written to. Storage integration used a local HTTP provider double; application upload validation, signed-URL adapter and image downloading were exercised. No dependencies, schema, environment files, business rules, security controls or UI designs were changed. The user's running server and its `.next` directory were kept separate from this audit and its production build.

Existing uncommitted documentation and earlier schedule/Warden fixes were preserved. Runtime source changes are limited to:

- `src/components/schedules/personal-schedule.tsx`
- `src/components/complaints/warden-complaint-queue.tsx`
- `src/components/complaints/warden-complaint-view.ts`
- `src/app/api/warden/complaints/warden-complaint-collection-handler.ts`

Regression evidence is in `tests/personal-schedule-form.test.ts`, `tests/frontend-request-order.test.ts`, `tests/warden-complaint-routes.test.ts` and `tests/warden-complaint-view.test.ts`. Repeatable opt-in integration drivers are `scripts/runtime-audit.mjs` and `scripts/runtime-audit-browser.mjs`.

## Confirmed defects and fixes

| Defect | Reproduction and cause | Correction and verification |
|---|---|---|
| Schedule input crashes with `Cannot read properties of null (reading 'value')` | Deferred React state updaters read `event.currentTarget` after the event handler ends. A regression executes the actual handlers, clears `currentTarget` and then flushes updates. | Capture all four field values synchronously. The regression failed before the fix and passes afterward; native browser typing and real create/edit requests also pass. |
| Valid Warden urgency/cursor requests fail validation | Handler and real service both parse the same query schema; the handler passed transformed booleans/decoded cursors to a service expecting raw query input. | Retain boundary validation and pass original input to the validating service. Route-to-real-service regression plus PostgreSQL-backed filtered and cursor GET requests verify the fix. |
| Schedule results belong to an earlier selected day | Delay the actual first day's HTTP response, select another day and deliver the earlier response last. It overwrote the currently selected day's data. | Request generation checks discard superseded successes and failures; effect cleanup invalidates abandoned requests. Actual browser regression and deferred-response tests verify ordering. |
| Warden list belongs to an earlier status filter | Delay the actual Pending response, select In Progress and then deliver Pending last. | Apply request generation checks to list results, cursor and error state. Browser and deferred-response tests verify ordering without altering filters or API semantics. |
| Warden details revert to an earlier selected complaint | Select two actual records while delaying the first detail response. The first record replaced the last selection. | Separate detail request generations discard stale detail success/error responses. Browser and actual component regression verify the last selection persists. |
| Warden action response reselects a previously viewed complaint | Component regression starts a complaint, selects another record and resolves the earlier action afterward. Before correction, the previous record replaced the selection. | Associate action feedback with the selection at action start. A completed action still refreshes the queue but cannot replace another selection or display its errors there. Regression fails before correction and passes afterward. |
| Duplicate React identity in complaint details | Browser console reported two siblings with key `urgency` while showing Pending/In Progress details. React can duplicate or omit children with duplicate keys. | Give the correction controls a separate key. A real-view tree regression fails before correction and passes for all three lifecycle detail states afterward; browser console capture verifies the affected journey. |

The reported missing `.next/routes-manifest.json` was a generated development-server artifact problem. Restarting with valid generated output restored the Warden page. That incident does not justify changing complaint business rules or dependencies. Build verification now uses a separate temporary snapshot.

### Configured Storage blocker

A separate read-only check using the existing Storage adapter and local `.env` failed with `PhotoStorageUnavailable`. The configured provider's bucket-metadata endpoint returned HTTP 400 with `Unauthorized`. All required Storage variables are present, but the configured three-part key's payload cannot be decoded as valid JSON. No key value or token was printed. No bucket or object was changed.

Real photo testing needs a valid server-side service-role key for the same Supabase project, stored in `SUPABASE_STORAGE_SERVICE_ROLE_KEY`, followed by a development-server restart. Copy the complete credential from the team's authorized project settings; do not put it in a public/frontend variable. The existing private-bucket requirement should remain enforced. Bucket privacy and provider acceptance could not be established with the currently rejected credential. This is a remaining setup blocker, not a reason to weaken the adapter or publish the bucket.

## Workflow coverage

Each row follows the existing frontend/API contract into the owning service/repository and real PostgreSQL records. No mock replacement API responses were supplied to the browser. The race checks delay delivery of genuine responses solely to reproduce response-order bugs.

| Workflow | Actual integration checks |
|---|---|
| Authentication/shared shell | Password hashing and cookie login for all four roles; invalid/inactive users; HttpOnly cookie; anonymous and wrong-role denial; cross-origin mutation rejection; all existing role pages and mobile navigation; logout. |
| Room foundation | Manager creates houses/rooms, assigns Wardens and places students; Warden verifies memberships; other-house directory and mutation boundaries; room transfer history and unfinished-duty effects. |
| Personal schedules | Create, list/day, detail, update, invalid interval/ID and another student's denial; native form input/edit and date-response ordering. |
| Complaints | Mandatory payloads, private list/detail, Warden house/intake queues, urgency and status/cursor filtering, priority correction, start/resolve, immutable resolved parent, recurrence/disagreement references, direct escalation, Manager queue/detail, missing IDs and response-order regressions. Browser submits and resolves a real complaint. |
| Shared responsibilities | Proposal, distribution, own-part privacy, acceptance/rejection, assistance deduplication, Warden assistance, completion, reopen review, fairness review rejection, approved withdrawal, redistribution, wording edit, cancellation and room transfer. Browser proposal/distribution forms. |
| Weekly menus | Kitchen creates draft, edits all 21 slots and publishes; incomplete publishing rejected; Student draft isolation; stable IDs and missing menu handling. Browser saves/publishes all 21 form entries. |
| Meal arrangements | Warden approval, idempotent reservation, collection-notice replay/ownership, Student/Kitchen/Warden queues, Manager collection windows and historical reservation snapshots after menu edits. Browser reservation and collection notice. |
| Portions/audits | Kitchen logging, Warden final audit/discrepancy, repeated audit and conflicting-final rejection, original allocation snapshot retained after menu edit. Browser logging/final audit. |
| Laundry | Real concurrent HTTP bookings from independently authenticated sessions produce one success and one conflict; own cancellation, foreign cancellation denial and rebooking. Browser selectors/reserve/cancel. |
| Lost & Found reporting | Real multipart form, actual Sharp-validated image bytes, list/search/detail/eligibility, private signed photo URL and download, controlled provider-outage error. Browser file input/upload/view photo. |
| Lost & Found claims | Own-report claim denied; private evidence; designated-Warden scope; competing approvals retain one approved claim; other pending claim rejected; handover and idempotent retry. Browser claim/approval/handover. |
| Notifications | Delivery from real consuming modules, recipient isolation, cursor paging, read mutation and persisted read state. Browser inbox action. |
| Worker | Real repository/service handlers create, claim and process activity reminders, responsibility reminder/timeout and complaint eligibility/escalation jobs; reruns deduplicate; failed jobs persist retry state; expired lease is reclaimed. Temporal fixtures advance domain timestamps in the disposable DB. |
| API boundaries | Existing routes and exported methods inventoried; controlled validation/not-found/forbidden responses exercised; unsupported DELETE requests checked against every registered API path. No missing frontend endpoint or incorrect frontend HTTP method was found. |

## Verification results

The complete regression suite passed **196 tests, zero failures, zero skipped**. ESLint and TypeScript checks passed. The production build passed in a separate temporary snapshot, including after the final React-key correction. The installed runtime was Node 22.23.5 / npm 10.9.9; no version was changed for this task.

Evidence from the broad run is under `%TEMP%\hms-runtime-audit-8E8Jfh`: 200 recorded API requests and 29 grouped cases. Of those, 28 passed; the meal-browser case hit a test-driver null when it tried to type while successful reservation data was refreshing. Failure capture showed the application displaying its normal loading state. That driver's element wait was corrected. All role pages, mobile navigation, logout, the other browser journeys, API suites, room transfer and worker checks passed. Console capture also identified the duplicate-key defect described above, which was subsequently corrected.

The focused follow-up under `%TEMP%\hms-runtime-audit-4Y3i9B` passed **all 20 grouped cases, zero failures**, with **198 recorded API requests**. It reruns all API/worker suites, transfers and API method boundaries, plus the affected meal and Warden complaint/filter/detail browser journeys. All **49 registered API paths** returned 405 for unsupported DELETE requests. Browser events show zero uncaught exceptions, unexpected 5xx responses, console errors or warnings. Unselected browser cases are not counted as passes. Both run directories contain machine-readable reports, server logs and applicable screenshots; the broad run also contains mobile screenshots for all four roles. `browser-warden-resolved.png` shows a complaint submitted and resolved through the real forms.

Build output is under `%TEMP%\hms-runtime-build-fa26e7b1b80f4348a5557530100930ce\build-final.log`; regression output is `%TEMP%\hms-runtime-regression-final.txt`.

Read-only checks against the configured Supabase database passed queries for **all 31 Prisma models** without printing returned records. `prisma migrate status` reported all **16 migrations current**; it did not apply migrations or check for arbitrary manual schema drift. The original server on port 3000 returned 200 for `/login` and the expected 401 for unauthenticated `/api/warden/complaints`. These checks complement, rather than replace, the synthetic write workflows against disposable PostgreSQL. The separate real Storage credential failure remains unresolved.

The audit's own temporary servers/browser profiles were stopped. The labeled disposable container and its synthetic databases were removed after verification; evidence files remain in the temporary directories. The original development server was left running. No commit or push was made.

Earlier exploratory runs exposed test-driver issues as well as application defects. Cold development pages require waiting for React hydration before typing/submitting; refreshed lists temporarily remove their buttons; reused synthetic room/menu fixtures can collide with existing unique constraints. Those driver assumptions were corrected rather than weakening application validation or treating expected 403/404/409 responses as application failures. Earlier failed runs are not represented as passes.

## Repeating the integration checks

Use an empty disposable local database named `hms_audit` or `hms_audit_*`, with the installed dependencies and generated Prisma client. These tests create synthetic records; they are not a shared-deployment acceptance script. The driver requires an explicit loopback database URL and never falls back to `.env` or `DATABASE_URL`.

```powershell
$env:RUNTIME_AUDIT_DATABASE_URL = 'postgresql://<user>:<password>@127.0.0.1:<port>/hms_audit'
$env:DATABASE_URL = $env:RUNTIME_AUDIT_DATABASE_URL
node node_modules/prisma/build/index.js migrate deploy
$env:RUNTIME_AUDIT_BROWSER = '1'
# Optional if Chrome is installed elsewhere:
# $env:RUNTIME_AUDIT_CHROME = 'C:/path/to/chrome.exe'
node scripts/runtime-audit.mjs
```

Port 3108 must be free. The driver copies source into a fresh temporary directory, starts its own server/profile, records `report.json`, `progress.json`, `server.log`, browser events and screenshots, then stops its own server/browser. It leaves database disposal to the operator. It does not use or clear the workspace `.next` output.

For a focused browser rerun, set `RUNTIME_AUDIT_BROWSER_CASE` to a substring of the case name (or several substrings separated by `|`); unmatched browser cases are omitted, not reported as passed. API and worker suites and final browser error checks still run. Remove that variable for the complete browser suite.

## Remaining verification limits

- Real Supabase Storage currently rejects the configured credential, as detailed above. Private-bucket policies, actual signed-URL expiry, provider cleanup and outage/recovery require shared-provider acceptance after configuration is corrected. A local Storage double cannot establish them.
- Worker handlers and durable lease/retry state were executed against PostgreSQL. Continuous five-minute polling over real 18/24-hour periods, process restart recovery and operational scheduling require a persistent worker acceptance run.
- Synthetic browser and API coverage does not prove every combination of inputs, production traffic, every account's deployed configuration, prolonged outages or all browser versions. There is no claim that the application is defect-free.
- The PRD latency, usability and monthly-availability targets require their own measured acceptance evidence. Independent human testing/review remains pending.
- Dependency upgrades remain outside this task. Versions and lockfile were retained.

No commit, push or further phase is authorized by this audit request.
