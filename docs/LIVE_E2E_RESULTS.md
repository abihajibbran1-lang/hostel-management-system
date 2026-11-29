# Live end-to-end testing - 29 November 2026

## Environment and method

Tester: Codex, automated live-browser testing requested by Abiha. This is separate from slice-owner self-testing and independent human acceptance.

Target: the actual development site at `http://localhost:3001`, its configured Supabase PostgreSQL/Storage, and the separately running background worker. Existing Chrome/CDP infrastructure was reused; Playwright and other dependencies were not installed. No backend responses, Storage responses, job handlers or frontend data were mocked.

`scripts/live-e2e.mjs` and `scripts/live-e2e-workflows.mjs` drive actual login forms, field input, file selection, buttons, links and mobile navigation. Database queries independently verify writes and status changes; navigation/reload verifies persisted presentation. Browser exceptions, console messages, HTTP statuses, the existing `logs/dev.log` / `logs/worker.log`, and persisted worker jobs are monitored. Credentials, cookies, password hashes and signed-image tokens are excluded from the public report.

Synthetic accounts and records use prefix **`E2E-af938c93`**. The test accounts have random credentials kept only in a private temporary ledger. No existing password, staff designation, schema, migration, dependency or environment file was changed. Existing records were not reset or deleted. New menus use previously empty future weeks; houses, room memberships, schedules, complaints, duties, uploads and claims belong to the synthetic run. Normal cancellation actions release synthetic laundry bookings and close pending synthetic duties.

The user explicitly chose synthetic accounts and requested that checks requiring configured designated staff credentials remain blocked. Those credentials were not bypassed or replaced. Global meal collection settings are not changed merely for testing isolated records.

## Confirmed application defect fixed

**Prisma's default five-second interactive transaction deadline was insufficient for real multi-query operations over the configured hosted database.**

- The actual Kitchen form's 21-item save returned 500. Reproduction with the owning menu service against that synthetic draft raised `P2028` during `menuItem.upsert`; the transaction had closed.
- A read-only regression with a delayed SELECT reproduced the explicit error: the transaction timeout was 5000 ms and it had expired after 5596 ms. It takes no row locks and changes no records.
- The responsibility review path also produced a real 500 near the five-second limit. The first room-directory request produced a 500, but its original underlying exception was not captured; it is not independently attributed to the timeout.
- `src/data/database/prisma.ts` now supplies bounded defaults of **10 seconds to acquire a transaction and 30 seconds to finish one**. Explicit per-operation overrides remain in effect. Row locks, isolation levels, transaction boundaries, validation, authorization, business deadlines and snapshots are unchanged.
- After the required process restart, the read-only regression passed. The native 21-item save returned 200 in approximately 8.3 seconds, persisted all entries and published. Real meal reservations and laundry cancellation also completed beyond the former default limit. Further module verification is recorded below.

Temporary sanitized diagnostic logging in the room/responsibility handlers was removed. The Prisma constructor is the only application-source change made during this phase; previous uncommitted fixes were retained.

## Runtime and driver incidents

- A stale port-3000 dev server from the earlier session was found sharing this checkout's `.next` with port 3001 and stopped. The target server and worker were replaced, rather than duplicated, to load the Prisma fix.
- The original logs were UTF-16. The first restart helper appended UTF-8, so raw backups were preserved and the logs normalized to readable UTF-8 before matching logging was restored. No prior log lines were dropped.
- Later, generated route/app manifests disappeared and login returned 500 while only one dev server was visible. The user reported attempting another `npm run dev` command whose logging pipeline failed because `dev.log` was already open. Another startup can clean the shared output before failing; that is a possible contributor, not a proven filesystem history. The incomplete `.next` was archived, not deleted, and only the target web server was restarted. The worker continued running. Subsequent verification must use the existing processes without concurrent builds, cache removal or additional dev servers.
- Driver failures were kept separate from product defects: cold-page hydration, waiting for dynamic duty forms, CSS capitalization of `Cancelled`, selecting an older duplicate fixture, querying a presentation-only `outcome` field, and selecting a recurrence card because it also contained its parent's ID. Locators and persistence assertions were corrected, then affected UI journeys rerun. These exploratory failures remain in the machine-readable history.

## Module results

Consolidated latest results: **39 groups: 35 passed, 0 unresolved failures, 4 blocked**. Corrected follow-up runs supersede earlier driver failures for the same case; original histories remain available. Blocked and untested items are not counted as passes.

After the clean server recovery at 15:02 Karachi time, **277 recorded API requests** returned expected responses (254 x 200, 17 x 201, and expected validation/authentication/scope/conflict responses). There were **zero unexpected 5xx responses, browser exceptions or console errors** in that verification window. Earlier real failures and their remediation remain recorded above; this does not represent every exploratory run as successful.

| Module | Executed coverage and result |
|---|---|
| Authentication and permissions | Native sign-in/logout for Student, Warden, Manager and Kitchen Staff; invalid password and inactive synthetic-account rejection; anonymous and wrong-role API denial. Passed. |
| Rooms/membership | Manager house/room creation, primary-Warden assignment and Student placement; Warden membership verification and reload; other-Warden house exclusion; actual transfer with preserved membership history, withdrawn unfinished part and redistribution flag. Passed after the initial directory incident. |
| Schedules | Native create, description edit, cancel edit, invalid interval, selected-day refresh, direct PostgreSQL checks and second-Student exclusion. Passed. Real activity reminder delivery is checked through worker records. |
| Responsibilities | Proposal/distribution, acceptance/decline, completion, assistance, fairness/reopen/withdrawal reviews, redistribution, wording-only edit preserving assignment IDs, cancellation review approve/decline, direct cancellation, manual incomplete reporting after a real reminder, repeat-action deduplication and transfer effects. Passed. |
| Complaints | Native submission, urgency correction, start/resolve, persisted outcome/history, recurrence, disagreement and Student escalation with immutable resolved parent; other-Student exclusion; Manager assigned scope; actual status/urgency filters and refresh. Passed. Designated Manager queue/detail and unassigned-intake Warden triage remain blocked. |
| Menus | Real 21-field draft/save/publish, incomplete-publish validation, Student viewing and reload passed after the timeout fix. |
| Meal arrangements | Actual Warden approval, Student reservation, linked collection notice, Kitchen/Warden copies and refresh/database persistence passed. |
| Portions/audits | Actual logging, matching and mismatching final audits, discrepancy record and historical snapshot retention after menu edit passed. |
| Manager collection settings | Actual settings display and invalid form submission passed: equal opening/closing times returned 400 and all shared settings remained unchanged. Successful mutation is blocked to preserve shared operational values. |
| Laundry | Native selectors, future booking, other-Student history exclusion, booked availability, cancellation, refresh and PostgreSQL state checks passed. Simultaneous real HTTP booking requests using two sessions issued by UI logins produced exactly one 201 and one 409, with one confirmed database booking; its winner was cancelled through the UI. This race is an API integration check, not a claim of two simultaneous button clicks. |
| Lost & Found reports/images | Real multipart upload to Supabase, image records, signed-image display, reload and private access passed. Private-bucket metadata returned 200 with `public=false`. Tokenless/public URLs returned 400. The original token had a 900-second lifetime and returned 400 after actual expiry; a fresh authenticated link still displayed the retained photo. The earlier credential failure is no longer reproduced; no credential was changed by this phase. |
| Lost & Found claims | Real text report, search, detail, evidence submission, own claim history and another Student's exclusion passed. Ordinary Warden denial passed. Designated Warden review/reject/handover is blocked by the user's account choice. |
| Notifications | Native mark-read, exact HTTP action-to-database-record correlation, reload persistence, actual load-more pagination and recipient privacy passed. An older activity reminder was reached through real pagination. |
| Worker/integrations | The existing cron worker delivered the activity reminder once, unlocked 18-hour eligibility, automatically escalated the 25-hour fixture, delivered both responsibility reminders, confirmed both overdue parts and persisted one Warden alert. The Student's manual escalation and manual incomplete confirmation also passed. Eight target jobs are `SUCCEEDED`; there are no failed jobs among these targets. No worker handler was manually invoked. |
| Navigation/runtime | All existing pages available to the synthetic roles loaded with desktop/mobile navigation, actual link selection and refresh. Designated staff-only pages remain blocked. After recovery, browser console/network and server/worker log checks passed. |

The four blocked groups are the designated Manager's escalation queue/detail, designated Warden's unassigned-intake triage, designated Lost & Found Warden review/handover, and successful mutation of global collection settings. No executed workflow remains failed after the documented fixes/reruns. This is functional verification, not a claim that every possible input or deployment condition is defect-free.

## Worker timing fixtures

Long thresholds are not silently shortened in application code. Complaints and duties are first created through the real UI. Only those newly created synthetic records have their temporal fields adjusted to represent 19/25-hour complaints or reminder/timeout eligibility. The actual existing cron worker then discovers and processes them at its normal five-minute polls. Verification reads durable job status, notifications and final record state, and uses the frontend's escalation/incomplete controls where applicable.

This proves the worker against eligible real database fixtures. It does not claim to have waited a full 18/24 hours or established uninterrupted term-long operation. No failed-job injection, forced database outage or destructive worker testing is performed against shared Supabase.

## Evidence and safe checks

Machine-readable history, screenshots and the private fixture ledger are under `%TEMP%\hms-live-e2e-eJi2ky`. The independent UI follow-up is under `%TEMP%\hms-live-ui-followup-PHKA9P`. **`combined-report.json` in the first directory is the consolidated latest result**; it combines corrected cases across both histories and final read-only persistence checks. Individual exploratory command exit codes can reflect earlier failures that were subsequently rerun in the other ledger. Share public reports and reviewed screenshots only; **do not share `private-state.json`**, which contains test login credentials and a signed image URL. Reports strip request query strings and record no request headers or login payloads.

`npm.cmd test` passed **196 tests, zero failures/skips** after the Prisma change. ESLint, typecheck and diff checks passed. No production build was run against the active `.next` output. The read-only delayed transaction regression is an opt-in live database check in the new driver.

Final read-only checks found zero active synthetic laundry bookings, zero active synthetic duties and zero still-active aged synthetic house complaints. Automatic and manual incomplete-report paths each retained exactly one Warden alert; the activity retained exactly one reminder. The eight target worker jobs all succeeded. One unassigned synthetic complaint remains in intake because its designated Warden login was intentionally unavailable; it was not deleted or forcibly resolved. Other synthetic history, future test menus, images and claims remain identifiable by the account/prefix for authorized inspection.

To repeat authorized tests against the existing server/worker, explicitly set `LIVE_E2E_CONFIRM_SHARED_DEV=1` and run `node --env-file=.env scripts/live-e2e.mjs`. The driver never starts an application server or worker. `LIVE_E2E_RUN_DIR` resumes a private run; `LIVE_E2E_CASE` selects name substrings separated by `|`. Only matched/executed cases count; previous failures are retained, and current status uses the latest result for each case. Do not rerun the fixture-creation suites blindly against shared data: the retained ledger is intended for controlled diagnostics.

## Remaining acceptance boundaries

- Designated escalation Manager queue/detail, unassigned-intake Warden triage and designated Lost & Found Warden verification/handover remain blocked without those authorized credentials, as the user requested. Competing staff claim approvals could not be exercised on the live deployment under this account restriction.
- Successful changes to global collection hours remain untested to preserve shared operational settings. Reading and rejected invalid submissions are safe to verify separately.
- No destructive provider/database fault injection, full-scale load test, every-browser compatibility run or months-long scheduling test is claimed.
- PRD latency, first-time usability and monthly availability still require measured acceptance evidence. Human acceptance and original slice ownership are unchanged.

The target application and a single worker are left running, with readable append-only logs at the requested paths. Browser test processes are stopped. No commit or push was made.
