# Testing Summary - S00-S14

**Updated:** 28 November 2026. Each member tested their own slices, as confirmed by the team. These are previously recorded results; this documentation cleanup is not a new application test run. Historical suite totals are cumulative checkpoints, not per-slice test counts.

| Slice | Tester | Testing performed and recorded result | Remaining verification |
|---|---|---|---|
| S00 | Khadija | Lint, typecheck, build, validation tests (2/2 after the foundation update), Prisma validation/generation and clean-clone app/worker startup passed; HTTP 200 confirmed. | Shared database, dependency-security follow-up and independent acceptance. |
| S01 | Khadija | Credential, JWT, cookie, Origin, RBAC, active-account, malformed-input and header-spoofing tests passed (38-test checkpoint); lint/typecheck passed. Later production-browser journeys exercised sign-in across roles. | Shared-environment verification and independent acceptance. |
| S02 | Khadija | Notification service/repository/route/inbox tests passed. Later database smoke checks verified transaction-bound dispatch, reminder delivery and deduplication through consuming slices. | Shared-environment inbox/browser acceptance and independent review. |
| S03 | Ifadha | Validation, service, mocked repository, route privacy/role, Karachi boundaries and rendered views passed (86-test checkpoint); lint/typecheck/build and Prisma validation passed. Later activity-reminder integration passed automated checks. | Live reminder timing, shared database/browser acceptance and response-time measurement. |
| S04 | Ifadha | 159-test checkpoint, build and Prisma validation passed. Local PostgreSQL smoke checks covered agreement, participant privacy, reminder delivery, duplicate incomplete alerts, assistance deduplication, completion, reopening and transfer. | Live initial records, multi-connection races, browser acceptance and response-time measurement. |
| S05 | Ifadha | 160-test checkpoint passed. Local PostgreSQL checks covered 24-hour/1-hour reminders, timeout boundary, stale jobs, missing reminders, completed parts and shared alert deduplication. | Live worker timing, shared database, multi-connection races and browser acceptance. |
| S06 | Reema | Complaint validation, transactional Pending creation/history, owner-only tracking, pagination and view tests passed (109-test checkpoint); lint/typecheck/build passed. Later database checks covered submission-house scope and Student-visible outcomes. | Shared database/browser acceptance and performance/usability measurement. |
| S07 | Reema | Contract 5/5, repository 16/16, service 11/11, routes 7/7 and views 7/7 passed; full suite 149/149 with lint/typecheck/build. Later database checks covered house isolation, transfers, intake and outcomes. | Shared-environment browser acceptance, independent concurrency and NFR measurement. |
| S08 | Abiha | 164-test checkpoint passed; nine migrations applied. Local PostgreSQL checks covered 18/24-hour boundaries, Warden reset/revocation, routing failure/retry, Student/Manager isolation, linked complaints, original immutability and deduplication. | Browser demonstration, independent database sessions, worker restart and reviewer acceptance. |
| S09 | Abiha | 168-test checkpoint and lint/typecheck/build/Prisma validation passed. Database/browser checks covered 21-slot publication, draft privacy, validation, competing creates, batch rollback and stable IDs. Later S10/S11 regression preserved tickets/logs/discrepancies after menu edits. | Shared-environment acceptance and independent review. |
| S10 | Abiha | 171-test checkpoint and lint/typecheck/build/Prisma validation passed; twelve migrations applied. Database/browser checks covered approval, previous-day 21:00 cutoff, one-hour notice boundary, Manager hour changes, role/house scope, retries, rollback, routing and immutable tickets. | Shared-environment acceptance and independent multi-session verification. |
| S11 | Abiha | 174-test checkpoint and lint/typecheck/build/Prisma validation passed; thirteen migrations applied. Database/browser checks covered whole servings, invalid/unpublished input, denied writes, matching/zero-observed audits, discrepancy rollback, exact retries/conflicts and S09/S10/S11 history. | Independent concurrent sessions and reviewer acceptance. |
| S12 | Ishmal | 177-test suite, lint/typecheck/build/Prisma validation passed; fourteen migrations applied. Standalone PostgreSQL with independent connections proved one booking/one conflict, constraints, cancellation/rebooking, private history, start/end boundaries and rollback. Two Chrome sessions passed. | Shared Supabase, deployed response-time measurement and independent acceptance. |
| S13 | Ishmal | 183-test suite, lint/typecheck/build/Prisma validation passed; fifteen migrations applied. Local PostgreSQL/Chrome and a Storage double verified report/search/pagination, privacy, date boundaries, image decoding/limits, three near-5-MB uploads, 900-second signing requests, rollback and cleanup retry. | Live bucket privacy, actual signed-link expiry, provider cleanup and independent acceptance. |
| S14 | Ishmal | 187-test suite, lint/typecheck/build/Prisma validation passed; sixteen migrations applied. Standalone PostgreSQL/Chrome verified eligibility, private evidence, designated Warden access, competing approvals, uniqueness, handover retries, Returned status and rollback. | Shared deployment, real Warden provisioning and independent acceptance. |

Detailed commands, corrections and historical limitations are in the [workflow evidence log](WORKFLOW_EVIDENCE_LOG.md); acceptance criteria and test cases are in the [slice specifications](slices/README.md). The [contribution log](GROUP_CONTRIBUTION_LOG.md) records implementation and self-testing ownership.

## Repeatable local checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
npx prisma validate
```

Run typecheck and build sequentially: build regenerates `.next/types`. Historical database/browser smoke harnesses were temporary; the tracked `tests/` suite does not reproduce those sessions.

## Acceptance gaps

Local passes do not establish shared Supabase acceptance or independent reviewer/Coordinator sign-off. Database/browser coverage for S00-S08 varies as recorded above. S08-S11 smoke checks used one connection or a multiplexed local engine and do not prove independent-session concurrency. S13 used a Storage double; real provider privacy, expiry and cleanup remain unverified. Project-wide evidence does not establish the PRD's 2-second response time, 90% first-time complaint usability within three minutes, or 99% monthly availability.
