# Final stabilization and regression verification — 29 November 2026

Tester: Codex (AI-assisted), requested and coordinated by Abiha. This supplements slice-owner testing; it does not establish independent human acceptance or change S00–S14 ownership.

## Scope and method

Reviewed the defects and evidence in [the integration audit](RUNTIME_STABILIZATION_AUDIT.md) and [the live workflow report](LIVE_E2E_RESULTS.md). Used the existing application at `http://localhost:3001`, its existing background worker, real Prisma/PostgreSQL records and actual private Supabase images. No duplicate application/worker process was started in this phase. Chrome DevTools Protocol drives native browser inputs, buttons, navigation and file upload; browser tests do not replace backend responses with mocks. Unit tests use isolated doubles where appropriate.

Fresh synthetic accounts and records use prefix `E2E-90cbe63b`. Failure/recovery checks reuse isolated synthetic accounts and the retained photo from the preceding phase. Credentials remain in private temporary ledgers, never in this report. Persistence is checked through Prisma and page refresh. Only test-owned pending duties/bookings are cancelled through normal application actions. Worker tests age test-owned timestamps and wait for the existing five-minute poll; they do not change thresholds or invoke worker handlers directly.

## Defects and corrections

**Eleven confirmed functional defects discovered and fixed across the three stabilization phases: eight previously, three in this phase.** Operational cache/logging incidents and browser-driver mistakes are recorded separately and excluded from that count.

| Phase | Confirmed defect | Correction and evidence |
|---|---|---|
| Earlier integration audit | Schedule inputs read cleared `event.currentTarget` inside deferred state updates | Capture the four values synchronously; actual-handler regression and native create/edit pass. |
| Earlier integration audit | Warden filters/cursors were transformed twice | Preserve raw boundary-validated input for service validation; route/service and real filtered requests pass. |
| Earlier integration audit | Older schedule response replaced the selected day | Ignore superseded responses; deferred-response regression and live schedule checks pass. |
| Earlier integration audit | Older Warden list response replaced the selected filter | Request-generation checks; ordering regression and live filters pass. |
| Earlier integration audit | Older Warden detail replaced the selected complaint | Ignore superseded detail responses; ordering regression passes. |
| Earlier integration audit | Warden action completion replaced a newer selection | Apply results only to the originating selection; refresh the list otherwise; regression passes. |
| Earlier integration audit | Duplicate React sibling key in urgency controls | Give the correction controls a distinct key; transition/render regression passes. |
| Earlier live testing | Atomic 21-item menu save exceeded Prisma's five-second transaction default | Explicit 10-second acquisition/30-second transaction limits, preserving atomicity/locking. Actual menu save and a real read-only transaction exceeding five seconds pass. |
| This phase | Expired sessions appeared as generic network failures | Distinguish authentication failures in existing views/actions and show sign-in guidance. Real expired signed tokens return 401; Student, Warden, Kitchen and Manager failure/recovery checks execute. Invalid-password handling and authorization remain intact. |
| This phase | A stalled browser transport could leave loading indefinitely | Bound existing client requests at 45 seconds, preserve cancellation and original HTTP failures, and report uncertain write outcomes honestly. A real browser request held before transport reproduces the defect; timeout/retry regression verifies recovery. |
| This phase | Failed private images left broken images without recovery guidance | Handle the image error and reuse the existing View photo action to obtain a fresh signed URL. An actually expired provider URL fails; the fresh authenticated image loads. |

Additionally, unexpected API exceptions now retain credential-free exception type and a recognized error code when supplied. Existing generic 500 bodies remain unchanged. The negative database probe verifies controlled authentication/read failures, diagnostics and absence of unhandled rejections. Prisma initialization errors do not always include a code, so their exception type is retained rather than fabricating one. No empty catches or fake successes were added to application error paths.

## Executed workflow coverage

| Module | Actual execution |
|---|---|
| Authentication and roles | Native login/logout across all four synthetic roles; invalid credentials, inactive account, anonymous/wrong-role denial, real expired-token rejection and recovery. |
| Rooms and membership | Manager house/room creation, primary Warden, placements; Warden verification, refresh, private scope and Student transfer with unfinished assignment withdrawal. |
| Schedule | Native create/edit/reset, invalid interval, date selection, refresh, private scope and direct persistence; successful create/edit after failure recovery. |
| Responsibilities | Proposal, distribution, acceptance/completion, assistance, fairness/reopen/withdrawal review, redistribution, wording edit, cancellation review, manual/timeout incomplete confirmation and deduplication. |
| Complaints | Submit, priority correction, start/resolve, history/outcome, recurrence/disagreement, eligible Student escalation, status/urgency filters and other-Student exclusion. Designated-account actions remain blocked below. |
| Meals | Kitchen 21-field draft/save/publish and validation; Student menu refresh; approval/reservation/linked notices and Kitchen/Warden copies; portions, matching/mismatching final audits, discrepancies and immutable snapshots after menu edit. |
| Collection settings | Existing Manager settings and invalid submission with no shared setting change. Successful global mutation is deliberately excluded. |
| Laundry | Real selectors, reservation, booked availability, refresh, ownership and cancellation. Two real HTTP requests from UI-issued sessions yield one 201 and one 409, with one persisted booking. |
| Lost & Found | Actual multipart photo upload, retained image/private signed URL, search/detail/text report, claim evidence/history and recipient privacy; ordinary-Warden denial; failed-image recovery. |
| Notifications and worker | Real activity/duty reminders, 18-hour eligibility, 24-hour automatic escalation, incomplete-duty alert and deduplication, inbox read state, refresh and pagination. |
| Navigation/rendering | Every page accessible to synthetic roles, desktop/mobile navigation and refresh; browser exceptions, console errors, HTTP statuses and persistent web/worker logs monitored. |

## Failure isolation and limits

Offline and stalled transport checks affect only the test browser. Empty lists, missing record 404s and malformed identifiers are exercised against the actual application. The connectivity probe invokes the actual authentication middleware and schedule route using a separate process whose database URL points to a closed loopback port. It obtains real Prisma failures and controlled 500 responses without interrupting shared Supabase or the running server. It is not a claim of a live shared-database outage test.

Four workflow groups remain blocked: designated Manager escalation queue/detail/final review, designated Warden unassigned-intake triage, designated Lost & Found Warden verification/rejection/handover, and successful global collection-window changes. The user explicitly selected synthetic accounts and left designated-account checks blocked. No designation/password is changed and no shared operational setting is mutated.

Unverified: exhaustive invalid inputs, every possible simultaneous UI interaction, worker retry/restart behavior under injected live outages, storage cleanup after provider outages, other browser engines, long-running reliability, independent human acceptance, deployment and the PRD's response-time/usability/monthly-availability targets. Previously recorded dependency security findings remain deferred by the user; this phase neither upgrades dependencies nor declares those findings resolved.

## Checks, evidence and review

**Consolidated latest results: 51 workflow/check groups, 47 passed, zero unresolved failures and four blocked.** This comprises 35 passed/four blocked core groups and 12 passed failure/recovery groups. Corrected reruns supersede earlier failures for the same named case; original machine-readable histories are retained.

The fresh core run recorded **378 API responses/requests**, zero unexpected 5xx responses, zero browser exceptions, zero console errors and no matched web/worker error markers. Expected 400/401/403/404/409 responses are asserted rather than treated as successes. The isolated unreachable-database probe separately returned the expected two controlled 500s. Final read-only checks found eight target worker jobs `SUCCEEDED`, no failed target jobs, zero active synthetic duties and zero active synthetic laundry bookings. Historical records and future synthetic meal tickets remain; shared data is not reset.

| Final check | Result |
|---|---|
| `npm.cmd test` | 203 passed; zero failed, cancelled or skipped. Includes seven added timeout/cancellation/response-preservation, authentication-state, safe-diagnostic and photo-recovery tests. |
| Automated Chrome browser/API suite | 35 core groups passed, four blocked; native forms, real backend, persistence and worker checks. |
| Failure/recovery suite | All 12 groups passed after fixes/reruns: expired sessions across roles, offline/stalled transport, missing/empty records, connectivity failure, image recovery, no unhandled errors and successful subsequent operations. |
| `npm.cmd run typecheck` | Passed. |
| `npm.cmd run lint` | Passed. |
| `npm.cmd run build` | Passed for final source in an isolated temporary snapshot. |
| `git diff --check` | Passed. |

Production builds use a separate temporary source snapshot with a junction to installed dependencies; the running application's `.next` is never built into or cleaned. The build establishes production compilation, not production-mode end-to-end acceptance. One sandboxed test invocation failed to spawn Node children (`EPERM`); the complete suite was rerun with the necessary process permission and passed. Dependencies were not installed or upgraded.

Browser-driver corrections are not counted as application defects. The first meal journey persisted its ticket before a later input lost focus during a dynamic refresh; replaying the same slot then correctly found its reservation button hidden. Atomic input focus and an unused synthetic meal slot allowed the entire approval/reservation/notice/copy journey to execute successfully. A fresh inbox initially had only one page; the pagination precondition now generates additional notices through a normal synthetic duty/create-cancel journey if needed. A stalled-request repeat overlapped source hot reload; after edits stopped, the actual 45-second deadline and successful retry passed again. A read-only evidence query incorrectly included a date among UUID targets; correcting the probe's filter produced the persistence totals above. None required weakening application validation.

Public reports/screenshots and private ledgers are kept separately in local temporary evidence directories:

- `%TEMP%\hms-live-e2e-ZtyxfL\final-combined-report.json`: consolidated latest result, with the original `report.json` retained; `final-persistence.json` records the final database counts.
- `%TEMP%\hms-final-followup-264646dc`: corrected meal/pagination/expiry reruns and original failure history.
- `%TEMP%\hms-final-failures-W879UO`: before/after negative-path history and recovery evidence.
- `%TEMP%\hms-live-e2e-ZtyxfL`: screenshots including `rooms-manager.png`, `complaint-resolved.png`, `student-published-menu.png`, `real-supabase-photo.png`, `real-worker-reminders.png` and `mobile-studentA.png`, `mobile-warden.png`, `mobile-manager.png`, `mobile-kitchen.png`.
- `%TEMP%\hms-final-tests-after.txt`: final 203-test TAP output.
- `%TEMP%\hms-final-build-25b82c45a29b42238b365efe6fb3fbf2\build-final.log`: final production-build output.

**Do not share `private-state.json`**: it contains synthetic login credentials and signed image data. Public reports omit login bodies, headers and URL query tokens. Individual exploratory commands can return a failed exit status because their ledger still contained a failure later corrected in the follow-up; the consolidated report uses the latest executed result per case and does not erase original failures.

Repeatable entry points are `scripts/live-e2e.mjs`, `scripts/live-e2e-workflows.mjs`, `scripts/final-failure-checks.mjs` and `scripts/database-failure-check.mjs`. Live tests require explicit `LIVE_E2E_CONFIRM_SHARED_DEV=1`; resume a private fixture ledger using `LIVE_E2E_RUN_DIR`. Set `LIVE_E2E_SUITE=failures` for failure checks and use `LIVE_E2E_CASE` to select named cases. The image-failure case requires a retained photo and actually expired original signed URL. The older disposable-database audit starts separate temporary processes and was not run against this active checkout in this phase.

Final diff review preserves earlier uncommitted work and the user's `.gitignore` edit. Application changes are limited to existing frontend error handling, the prior confirmed fixes, API exception diagnostics and the prior Prisma transaction timeout correction. No dependency/lockfile, schema/migration, environment or configuration changes are introduced. No commit, push or deployment is performed.

This phase adds `src/shared/api/client-fetch.ts`, `src/components/auth/session-expired-message.ts`, four failure-regression test files, and the two negative-path scripts. It updates existing request callers in auth, schedules/room management/responsibilities, complaints, notifications, laundry, meals and Lost & Found, their relevant error-state views, and the existing API/middleware exception boundaries. Two earlier component regression harnesses now supply the request helper. Earlier schedule/Warden/Prisma fixes and documentation remain in the same uncommitted worktree. No page layout, endpoint contract, permission, business rule, transaction isolation or worker interval changes were made in this phase.

## Demonstration readiness

**The successfully executed paths are ready for a supervised local demonstration/rehearsal. Full application sign-off remains conditional.** No executed case remains failed after fixes and reruns, and actual persistence/worker/image checks support that conclusion beyond compilation. The designated Manager and Warden actions must still be rehearsed with authorized designated accounts before including them in a complete four-role demonstration; global collection-setting changes were not verified. This report does not declare the entire application defect-free or production-ready.
