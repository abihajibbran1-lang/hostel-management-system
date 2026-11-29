# Lightweight testing and quality gates — S00–S14

Updated 29 November 2026. This is the existing project testing record (`docs/test.md`).

## 1. Objective and approach

Check workflows, invalid inputs, privacy and integration against the [PRD](../Final_PRD.md), [architecture](../architecture.md), [ADRs](../Architecture_Decision_Records/), [AGENTS.md](../AGENTS.md), [slice specifications](slices/README.md) and [register](../SLICE_REGISTER.md). Use selected functional/negative/integration checks, with Equivalence Partitioning (EP) and Boundary Value Analysis (BVA) for meaningful classes/limits.

**Every member completed manual testing of their own slices**, using the supplied walkthroughs and [manual guide](MANUAL_TESTING.md), as confirmed by the team. Names/work are explicit below. Manual completion is distinct from automated results and formal acceptance; individual manual outcomes/timings were not supplied.

Evidence: [workflow](WORKFLOW_EVIDENCE_LOG.md)/[contribution](GROUP_CONTRIBUTION_LOG.md) logs, `tests/`, [integration audit](RUNTIME_STABILIZATION_AUDIT.md), [live E2E](LIVE_E2E_RESULTS.md) and [final results](FINAL_STABILIZATION_REPORT.md). Suite counts are cumulative checkpoints. **Pass** applies only to stated checks; **Pending/Blocked/Not Tested** are not passes.

## 2. Slice-wise testing evidence

**Khadija manually tested S00, S01 and S02:** local setup/startup, authentication/logout and role access, notification inbox/read state/privacy.

| Test ID | Slice / Requirement | Test Type | Input / Condition | Expected Result | Actual Result | Pass / Fail |
|---|---|---|---|---|---|---|
| T00 | **S00 — Khadija**; architecture §§4,12,14–17; ADR-001/005; AC-S00-01–10 | Setup/constraint | README setup, web/worker, invalid input | Runnable, separated tiers; standard errors | Historical clean-clone HTTP 200, 2/2 tests, Prisma/lint/typecheck/build passed; later cache incident §4. | Pass recorded setup |
| T01 | **S01 — Khadija**; NFR-01, BR-01/04, CON-02, ADR-003; AC-S01-01–12 | Functional/negative/integration | Valid/invalid/inactive users; roles, expired JWT, foreign IDs/Origin | Authenticate valid users; deny unauthorized access | 38-test checkpoint; cookie/JWT/RBAC/spoofing checks passed. Real four-role login/logout, expiry and privacy passed. | Pass |
| T02 | **S02 — Khadija**; FR-02–05/10–11 notification boundaries, NFR-01; AC-S02-01–11 | Functional/negative/integration | Dispatch/repeat key, inbox/cursor/read, foreign recipient | Deduplicated private notifications; persistent read state | 52-test checkpoint; service/repository/routes/views passed. Live consumer alerts, paging/read/refresh/privacy passed. S10 owns tickets. | Pass |

**Ifadha manually tested S03, S04 and S05:** schedule create/edit/date validation/privacy; duty proposal, distribution, acceptance/completion and Warden assistance; reminders and incomplete-duty handling.

| Test ID | Slice / Requirement | Test Type | Input / Condition | Expected Result | Actual Result | Pass / Fail |
|---|---|---|---|---|---|---|
| T03 | **S03 — Ifadha**; FR-01/03, BR-04, NFR-01/02; AC-S03-01–09 | Functional/negative/integration | Create/edit/reset/day filter; invalid/foreign activity | Correct persisted private schedule; safe errors/reminder | 86-test checkpoint; validation/time/routes/views passed. Later DB/browser refresh, race regression and reminder passed; AC-S03-09 unmeasured. | Pass functions; NFR Pending |
| T04 | **S04 — Ifadha**; FR-02, BR-08, NFR-01; AC-FR-02-02, AC-S04-01–10 | Functional/negative/integration | Verified/unrelated roommates; duty/assistance/review/transfer | Own-part actions; all-part completion; one private assistance alert | 159-test checkpoint/build/Prisma passed; local DB and live UI agreement, reviews, redistribution, cancellation, transfer/privacy passed. | Pass recorded functions |
| T05 | **S05 — Ifadha**; FR-03/04, BR-08, ADR-005; AC05-01–07 | Timing/negative/integration | 24h/1h reminders; self-report/timeout; stale/completed work | Eligible reminders; one post-reminder confirmed-incomplete alert | 160-test checkpoint and boundary/exclusion smoke passed. Real worker reminders, self-report, timeout/deduplication passed; live restart recovery unverified. | Pass paths; AC05-07 Pending |

**Reema manually tested S06 and S07:** complaint submission/validation/private tracking; Warden queue/filter/detail, urgency correction, start/resolve/history and Student-visible outcomes.

| Test ID | Slice / Requirement | Test Type | Input / Condition | Expected Result | Actual Result | Pass / Fail |
|---|---|---|---|---|---|---|
| T06 | **S06 — Reema**; FR-07/09, BR-01/04, NFR-01–03; AC-FR-07-01, AC06-01–07 | Functional/negative/integration | Required/invalid fields; anonymous/foreign user; outcome refresh | Identified Pending complaint/history; private updated outcome | 109-test checkpoint/lint/typecheck/build passed; validation, atomic rollback and live submission-to-outcome/privacy passed. AC06-07 measurements missing. | Pass functions; NFR Pending |
| T07 | **S07 — Reema**; FR-08/09, BR-06/07; AC07-01–07 | Functional/negative/integration | House queue/filter/cursor; urgency/start/resolve; illegal edits | Scoped auditable lifecycle; immutable resolution | Contract/repository/service/routes/views: 5/5,16/16,11/11,7/7,7/7; suite 149/149. Later live house/filter/outcome/race checks passed; automated intake blocked. | Pass house/local; intake Blocked |

**Abiha manually tested S08, S09, S10 and S11:** escalation/linked complaints and Manager viewing; menu publication; Warden approval, reservations/notices and staff copies; portion logging, audits and preserved history.

| Test ID | Slice / Requirement | Test Type | Input / Condition | Expected Result | Actual Result | Pass / Fail |
|---|---|---|---|---|---|---|
| T08 | **S08 — Abiha**; FR-10–12, BR-02/03/05/07, CON-01, ADR-005; AC-FR-10-01/02, AC-FR-11-01, AC08-01–09 | Timing/negative/integration | 18h/24h boundaries, Warden reset, linked complaint/retry | Correct poll/action/routing; immutable parent; no duplicates | 164-test checkpoint; nine local migrations. Boundaries, routing failure/retry/isolation passed; live worker/escalation passed. Designated Manager automated check blocked. | Pass paths; Manager Blocked |
| T09 | **S09 — Abiha**; FR-15, BR-12, NFR-01, ADR-004; AC09-01–05 | Functional/negative/integration | Complete/incomplete 21-slot week; draft/duplicate/failure/menu edit | Valid atomic publication; private drafts; stable history | 168-test checkpoint; DB/browser validation, competing creates, rollback/stable IDs passed. Hosted 21-input save/publish/refresh and S10/S11 history passed after timeout fix. | Pass after fix |
| T10 | **S10 — Abiha**; FR-05/15, BR-12, NFR-01, ADR-004; AC-FR-05-01, AC10-01–06 | Functional/negative/integration | Approval/reservation/notice; cutoff, ownership, retry/failure | Correct ticket/routing/copy; valid timing; immutable allocation | 171-test checkpoint; 12 local migrations. Local cutoff/window/scope/rollback/retry passed; hosted approval/ticket/linked notice/copies passed. Shared window mutation excluded. | Pass core/local; shared setting Blocked |
| T11 | **S11 — Abiha**; FR-06, BR-09/12, NFR-01, ADR-004; AC-FR-06-02, AC11-01–06 | Functional/negative/integration | Whole/invalid servings; match/mismatch/zero; denied write/retry | Warden-only final audit; permanent mismatch discrepancy; atomic history | 174-test checkpoint; 13 local migrations. DB/browser zero-count/rollback/retry/conflict passed; hosted logs/audits and menu-edit history passed. | Pass |

**Ishmal manually tested S12, S13 and S14:** laundry availability/reservation/cancellation/conflicts; item reporting/search/images; private claims, Warden verification and handover.

| Test ID | Slice / Requirement | Test Type | Input / Condition | Expected Result | Actual Result | Pass / Fail |
|---|---|---|---|---|---|---|
| T12 | **S12 — Ishmal**; FR-13, BR-10, NFR-01, ADR-002; AC12-01–07 | Functional/negative/concurrency | Same-slot race; cancel/rebook; foreign/past/inactive/invalid requests | One booking/conflict; private consistent history/availability | 177 tests; 14 local migrations; independent PostgreSQL/Chrome constraint/boundary/rollback checks passed. Hosted race: 201/409, one booking; UI cancellation passed. | Pass |
| T13 | **S13 — Ishmal**; FR-14, BR-11, NFR-01; AC13-01–06 | Functional/negative/integration | Report/search/date/image classes; private URL; failed upload | Valid private report/image; expiry; safe rollback/cleanup | 183 tests; 15 local migrations; PostgreSQL/Chrome/Storage-double checks passed. Actual upload/privacy/900s expiry/image retry passed; provider-outage cleanup unverified. | Pass paths; cleanup Pending |
| T14 | **S14 — Ishmal**; FR-14, BR-11, NFR-01, ADR-003; AC14-01–07 | Functional/negative/concurrency | Claim/privacy; competing approval; handover/retry/failure | Authorized one-winner verification; atomic Returned state once | 187 tests; 16 local migrations; standalone DB/Chrome/lock-observer scope/race/rollback/handover passed. Hosted claim/history/privacy passed; designated Warden automated check blocked. | Pass local/Student; hosted handover Blocked |

### Selected EP/BVA checks (existing tests only)

| Test ID | Slice / Requirement | Test Type | Input / Condition | Expected Result | Actual Result | Pass / Fail |
|---|---|---|---|---|---|---|
| B01 | S03, FR-01; AC-S03-04 | EP/BVA | Blank title/bad date; end before/equal start; positive 1 ms interval | Invalid classes rejected; positive interval accepted | Existing contract assertions passed in this update's spot check. | Pass |
| B02 | S12, FR-13; AC12-03/04 | BVA | Today−1, today, today+6, today+7; hourly grid 08:00–20:00 Karachi | Inclusive seven-day date horizon; 12 non-overlapping 60-minute slots | Exact date-range and grid assertions passed in the spot check. | Pass |
| B03 | S13, FR-14; AC13-03 | EP/BVA | JPEG/PNG/WebP vs unsupported/spoofed/corrupt; 5 MB+1 byte; fourth photo | Valid formats accepted; oversize/excess/invalid files rejected | Spot check passed; historical browser accepted three near-5-MB files. Exact 5-MB acceptance is not separately claimed. | Pass stated inputs |

Documentation spot check: **22/22 passed**, no failures/skips; `node --test` on existing `personal-schedule-contract`, `meal-arrangements`, `laundry-reservations`, `lost-found` and `complaint-escalation` tests. No functionality, processes or shared data changed.

## 3. Slice quality gates (1–4)

Gate 1 checks specification/owner/dependencies/approval; Gate 2 checks functionality/negative cases; Gate 3 checks architecture/constraints; Gate 4 checks regression/integration. **Technical Pass is not human approval.** Formal readiness/reviewer evidence remains incomplete.

| Slice | Gate 1: Slice Readiness | Gate 2: Functional Verification | Gate 3: Architecture / Constraint Check | Gate 4: Regression / Integration Check |
|---|---|---|---|---|
| S00 | Pending approval record | Pass: historical setup | Pass: tier/schema/worker checks; security follow-up open | Pending: recurring cache lock cause |
| S01 | Pending approval record | Pass | Pass: ADR-003/ownership/Origin | Pass: four-role and consumer checks |
| S02 | Pending approval record | Pass | Pass: shared dispatch/recipient privacy | Pass: consuming slices/inbox/deduplication |
| S03 | Pending approval record | Pending: AC-S03-09 measurement; functions pass | Pass: ownership/Karachi boundary | Pass: schedule/reminder/race checks |
| S04 | Pending formal team confirmation | Pass: listed workflow checks | Pass: room scope/no schedule leakage | Pending: owner-applied 2-second target measurement/confirmation |
| S05 | Pending approval record | Pass: reminder/confirmation checks | Pass: ADR-005/privacy/deduplication | Pending: live AC05-07 restart/outage recovery |
| S06 | Pending approval record | Pending: AC06-07 NFRs; functions pass | Pass: identified owner/history transaction | Pass: S07 outcome/S08 integration |
| S07 | Pending approval record | Pass: local/house scope | Pass: house scope/immutability/audit | Blocked: designated intake live check |
| S08 | Owner plan approved; formal review Pending | Pass: recorded local/worker cases | Pass: timing/immutable parents/ADR-005 | Blocked: designated Manager; live restart recovery Pending |
| S09 | Owner plan approved; formal review Pending | Pass after transaction fix | Pass: ADR-004/draft access/atomicity | Pass: S10/S11 snapshots |
| S10 | Owner plan approved; formal review Pending | Pass: local/core scope | Pass: ADR-004/routing/ownership | Blocked: shared global window mutation |
| S11 | Owner plan approved; formal review Pending | Pass | Pass: final audit/discrepancy/snapshots | Pass: S09/S10 history regression |
| S12 | Owner plan approved; formal review Pending | Pass | Pass: ADR-002 independent locking/rollback | Pass: real competing sessions/cancellation |
| S13 | Owner plan approved; formal review Pending | Pass: recorded local/live scope | Pass: private storage/BR-11/limits | Pending: cleanup during actual provider outage |
| S14 | Owner plan approved; formal review Pending | Pass: local/Student scope | Pass: designated guard/privacy/atomicity | Blocked: live designated-Warden verification/handover |

The register remains **Testing** for all slices. Pending/Blocked cells above must be resolved or explicitly accepted before treating all four gates as complete.

## 4. Important defects, failed attempts, revisions and retesting

**Eleven functional defects were fixed during stabilization; operational/setup incidents are additional.** Original failures remain in the linked evidence, rather than being relabelled as initial passes.

| Area | Failure / revision | Retesting and current status |
|---|---|---|
| S03 | Deferred `event.currentTarget.value` access crashed the schedule form | Capture four values synchronously; regression first failed, then passed; native create/edit passed. Suite reached 188. |
| S07 | Valid urgency/cursor API requests returned 400 after double query transformation | Pass raw validated input to service; both urgency filters/cursors passed route/service and real GET checks. Suite reached 189. |
| S03/S07 (4 defects) | Late schedule/list/detail responses and action completion overwrote newer selections | Request-generation/selection guards; failing-before/passing-after regressions and genuine-response browser checks passed. |
| S07 | Duplicate React urgency key could omit/duplicate controls | Unique sibling key; transition/render and console checks passed. Integration suite reached 196. |
| S09/cross-slice | Actual weekly save returned 500/P2028; five-second Prisma transaction expired. Other live 500s investigated; the first room-directory error lacked a captured root exception | Bounded 10s acquisition/30s transaction; 21-item save (~8.3s), read-only delayed transaction and affected workflow retests passed. Do not invent the uncaptured directory error's cause. |
| Auth/client/images (3 defects) | Expired sessions looked like network failure; stalled requests never ended loading; failed signed images lacked recovery | Sign-in guidance, 45s request bound, existing photo retry and safe API diagnostics; 12 failure/recovery groups passed. Final suite 203/203. Real isolated DB failures returned controlled 500s without unhandled rejection. |
| Earlier S06/S13/S14 | Stale Prisma client; large multipart clone failure; unsupported TS parameter property | Regeneration, original-stream authentication and ordinary property assignment; recorded reruns passed. |
| Storage/configuration | Actual provider initially rejected malformed credential (400/Unauthorized) | Team corrected configuration; later actual private upload/image/expiry passed. Credentials were not exposed; provider-outage cleanup remains Pending. |
| Generated runtime | `_not-found` invariant, missing `.next/routes-manifest.json`, Windows EBUSY/webpack ENOENT | Earlier isolated builds/restarts passed. Latest lock cause unresolved; matching preview outside OneDrive passed four-role login/logout/mobile/desktop smoke. Work preserved; workaround, not proven cause/fix. |
| Test attempts | Fixture/origin/statistics, hydration, pagination, existing ticket, hot reload, EPERM | Correct setup/helper/permission and rerun; original failures retained. These are not application fixes. |

Dependency upgrades were deferred by the user: historical audit findings (1 critical, 5 high, 1 moderate) are **not resolved or newly reassessed** by passing tests.

## 5. Final product end-to-end testing and Gate 5

Gate 5 combines workflows, NFRs and demonstration conditions. Live testing used synthetic records, real UI/API/Prisma/Supabase and refresh/persistence checks; earlier isolated runs used disposable PostgreSQL/Storage doubles. **47 groups passed, 0 unresolved executed failures, 4 blocked; 203 tests, lint, typecheck and isolated build passed.** The core run recorded 378 API requests, zero unexpected 5xx/browser/console errors, eight successful worker jobs and no active synthetic duties/bookings after cleanup. These results precede the later cache incident.

| Test ID | Slice / Requirement | Test Type | Input / Condition | Expected Result | Actual Result | Pass / Fail |
|---|---|---|---|---|---|---|
| E01 | S00–S05; FR-01–04, AC-FR-02-02 | Live E2E | Room setup/verification → schedule/duty → assistance/reminders | Private persisted state; correct alerts | Real forms, DB/refresh and worker checks passed. | Pass |
| E02 | S06–S08; FR-07–12, complaint PRD ACs | Live E2E | Submit → Warden resolution → outcome/follow-up/escalation | Audited lifecycle; immutable parent | House lifecycle/worker/privacy passed; designated Manager and intake-Warden automated checks blocked. | Pass path; 2 groups Blocked |
| E03 | S09–S11; FR-05/06/15, meal PRD ACs | Live E2E | Publish → reserve/notice → staff copies → audit/menu edit | Correct routing/discrepancy; preserved snapshots | Hosted journey passed; successful shared collection-window mutation excluded (historical local test passed). | Pass core; 1 group Blocked |
| E04 | S12; FR-13, BR-10 | Live UI/API concurrency | Two UI-issued sessions book one slot; owner cancels | One booking/conflict; restored availability | Actual HTTP 201/409 and persisted cancellation passed. | Pass |
| E05 | S13/S14; FR-14, BR-11 | Live E2E | Upload/search/image/claim → verification/handover | Private evidence; valid return lifecycle | Actual upload/claim/privacy/900s expiry/retry passed; designated Warden automated check blocked (local flow passed). | Pass path; 1 group Blocked |
| E06 | S01–S14; NFR-01, CON-02 | Security/failure integration | Wrong role/owner, expiry, missing record, offline/stalled request, isolated DB outage | Denial/controlled error; recoverable page | Expected 400/401/403/404/409 and two isolated 500s; recovery passed. | Pass tested scope |
| N02 | S03/S06; NFR-02, AC-S03-09/AC06-07 | Performance | Standard-workload schedule update/complaint tracking | Maximum 2.0s | Formal workload/measurement evidence missing. | Pending |
| N03 | S06; NFR-03, AC06-07 | Usability | First-time valid complaint, without instruction | ≥90% within 3 minutes | No measured cohort; guided owner testing cannot establish this. | Not Tested |
| N04 | Product; NFR-04 | Operational | Operating-term monthly uptime | ≥99.0% | No monthly monitoring evidence. | Not Tested |

**Gate 5: Conditional / Blocked for full sign-off.** The four automated gaps remain separate from completed owner manual testing. Live worker outage/restart recovery, provider-outage cleanup and other browser engines remain unverified. Latest production-preview smoke passed, but the file-lock cause is unresolved and **the worker is stopped**: new reminders/escalations will not run until restarted.

Evidence/screenshots: linked reports; recovery `%TEMP%\hms-recovery-smoke-f2c5236c\recovery-results.json`; spot check `%TEMP%\hms-testing-doc-spotcheck.txt`. Do not share private credential ledgers. Run typecheck/build sequentially, outside an active dev cache.

## 6. Human review and acceptance status

| Person | Completed manual self-testing (team-confirmed) | Formal acceptance |
|---|---|---|
| **Khadija** | **S00, S01, S02** — foundation, authentication/RBAC, notifications | Independent review/acceptance Pending |
| **Ifadha** | **S03, S04, S05** — schedules, responsibilities/assistance, reminders/incomplete alerts | Independent review/acceptance Pending |
| **Reema** | **S06, S07** — complaint submission/tracking and Warden management | Independent review/acceptance Pending |
| **Abiha** | **S08, S09, S10, S11** — escalation/linked complaints, menus, reservations/notices, portion audits | Formal Coordinator/product acceptance Pending |
| **Ishmal** | **S12, S13, S14** — laundry, Lost & Found reports/images and claims/handover | Independent review/acceptance Pending |

Codex's additional automated verification does not replace member manual work or independent human approval. Reviewer requests/merged PRs do not establish acceptance. This update does not promote slices to Complete.
