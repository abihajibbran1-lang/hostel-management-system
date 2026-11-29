# UI redesign verification

**Review date:** 29 November 2026 (Asia/Karachi). **Branch:** `ui-design`.

Phases 00–10 have been implemented and reviewed within the presentation boundary. This records agent verification, not human visual acceptance or live deployment acceptance. Abiha directed the redesign; Codex implemented the changes and executed the checks. Original S00–S14 ownership and self-testing remain as recorded in the [contribution log](GROUP_CONTRIBUTION_LOG.md).

## Change boundary

The approved historical `ff0f878:UI_DESIGN_SYSTEM.md` supplied the visual rules. The canonical [design system](UI_DESIGN_SYSTEM.md) was restored on 29 November during the subsequent bug-fix/testing-preparation task, with the reference directory corrected. The redesign branch diff was checked against the phase allowlists and baseline `48c36a4`. No requirements, backend, database, storage, environment, dependencies, configuration or tests were edited for the presentation redesign. The later functional fix adds a regression test separately.

Room changes retain all six commands (`createHouse`, `createRoom`, `assignWarden`, `placeStudent`, `removeWarden`, `verifyMembership`), original payload construction, required fields, role predicates, house/room choices, verification eligibility, busy state and request handling. The two room files normalize identically to HEAD after ignoring only CSS classes and style constants. Across the redesign branch, original request/hook expressions and existing form/action attributes were also compared against the baseline and retained.

## Automated checks

| Check | Final result |
|---|---|
| `npm.cmd run lint` | Passed |
| `npm.cmd run typecheck -- --incremental false` | Passed |
| `npm.cmd test` | Passed: 187 tests, 0 failures, 0 skipped |
| `npm.cmd run build` | Passed: production compilation and 52 generated static pages |
| `git diff --check` | Passed |
| Protected paths compared with `48c36a4` | Unchanged: business/data/API/shared tiers, middleware, Prisma, scripts, tests, environment, dependencies and build configuration |

Existing tests use mocks/injected dependencies. Child-process permission was needed for the test runner and production build. No test files were changed and no migrations, seeds or shared-data writes were run.

## Browser review method

Temporary previews used the actual 21 page JSX presentations, component implementations, production CSS and shell/navigation markup. Synthetic role identities and an anchor/pathname adapter replaced Next.js routing/session integration; server-page authentication preambles were excluded from the preview. All application fetches returned in-memory fixtures. This checks rendered presentation and component commands, not live route guards, real sessions, API authorization, database transactions or Supabase Storage.

The review rendered 31 route/role/queue variants at **1440, 1280, 768 and 390px**: 124 ready-state renders with one main page heading, no horizontal overflow, no uncaught browser errors and no unexpected error feedback. Additional variants include Warden room management, Warden/Manager responsibilities, Warden intake, and all four roles on home and inbox.

| Existing route | Primary review role |
|---|---|
| `/` | Student, Warden, Kitchen Staff, Manager |
| `/login` | Anonymous |
| `/schedule` | Student |
| `/responsibilities` | Student, Warden, Manager |
| `/notifications` | All four roles |
| `/complaints` | Student |
| `/warden/complaints` | Warden: house and intake |
| `/manager/complaints` | Manager |
| `/meals/menu` | Student |
| `/kitchen/menus` | Kitchen Staff |
| `/meals/arrangements` | Student |
| `/kitchen/meal-arrangements` | Kitchen Staff |
| `/warden/meal-arrangements` | Warden |
| `/manager/meal-collection-windows` | Manager |
| `/kitchen/portion-logs` | Kitchen Staff |
| `/warden/portion-logs` | Warden |
| `/laundry` | Student |
| `/lost-found` | Student |
| `/warden/lost-found` | Designated Warden |
| `/warden/responsibility-assistance` | Warden |
| `/room-management` | Manager, Warden |

Before/after room screenshots and after screenshots for the full matrix were captured under `%TEMP%\hms-ui-phase09-10`. Prior phase previews remain under `%TEMP%\hms-ui-phase04-05` and `%TEMP%\hms-ui-phase06-08`. These are local, disposable artifacts, not portable repository attachments. The temporary scripts did not modify application code or tests.

## Final browser action and accessibility samples

- All six room commands reached the original endpoint with the expected action/payload. Numeric capacity and primary-Warden boolean conversion were checked. Manager-only forms/removal remained absent for the Warden; verification disappeared after success. Room loading, empty and error states passed at 390px for both roles.
- Main-navigation destination sets matched the existing four roles. The designated-Warden claim link stayed absent for the non-designated fixture. Mobile open/close, Escape and focus restoration passed. Existing notification/logout controls remained available; logout POST and its failure message were exercised.
- The route/role variants with data loading also passed empty/error/loading overflow and uncaught-error checks at 390px. Login POST/error feedback, keyboard access to the skip link and visible focus on a room control passed.
- Nine sampled token contrast pairs passed: body/canvas 13.34:1; muted/canvas 4.50:1 (unrounded 4.5043); primary button 4.90:1; muted navigation 4.90:1; control border 3.61:1; success 6.75:1; warning 6.08:1; error 6.46:1; info 6.31:1. Text samples used a 4.5:1 threshold and the control boundary used 3:1. This is a token/sample check, not an audit of every rendered state.

Two preview-harness issues were corrected during this review: anonymous fixtures initially retained a role instead of matching the layout's absent role, and a scripted click initially omitted real-click focus before Escape. Neither required an application change. The full rerun passed. No additional Phase 10 application changes were needed beyond the Phase 09 room styling.

## Earlier phase action evidence

Phase 04–05 checks exercised schedule edit/save with unchanged dates, inbox read state/pagination, duty commands, staff read-only views, eligible Student escalation/linked complaints, and Warden urgency/start/resolve/filter/intake controls. Phase 06–08 checks exercised menu draft/delta-save/publish/completeness validation; meal reservation/notices/approval/collection hours; allocation logging/final audit; laundry reserve/cancel/machine selection; and report search/pagination/multipart upload, on-demand photo URLs, claims, Warden review/handover. All used isolated synthetic data. Their local commits identify the implementation checkpoints; these do not establish independent human testing.

## Known issue and acceptance limits

- **Schedule issue resolved in the subsequent functional follow-up:** the original and redesigned form both crashed when deferred state updaters read `event.currentTarget.value`. On 29 November, the user authorized the functional fix. All four handlers now capture their string values synchronously. The new regression test first reproduced the exact original exception and then passed with the fix. Full live Student acceptance remains separate from this regression result.
- Human visual approval, complete live end-to-end acceptance, real session/route-guard integration, provider URL expiry, concurrent database transactions, deployed timings and other NFRs remain unverified here. Passing token contrast samples or keyboard samples is not a full accessibility certification.
- Phase 09–10 edits were committed as `1c7f014`, published in PR #17 and merged to main as `7868cd8` after the user's publication request. The subsequent schedule fix and documentation reconciliation are a separate follow-up.
- The user deferred Node/Next.js/dependency upgrades for local coursework testing. The recorded production dependency audit (1 critical, 5 high and 1 moderate finding) remains unresolved; this decision does not claim that those findings were fixed.

## Subsequent schedule fix verification — 29 November 2026

All 188 tests passed after adding the deferred-event regression; lint and typecheck passed. Isolated Chrome checks verified native text entry, all four fields, create/edit payloads and Karachi/UTC conversion, reset/cancel, invalid intervals and desktop/mobile input. The application component's endpoint, request and date-conversion logic is unchanged. Screenshots and the fixture result are local artifacts under `%TEMP%\hms-schedule-fix`. Follow the [manual guide](MANUAL_TESTING.md) for live account/database/worker acceptance.

The production build passed after a fresh generated cache. The earlier `/_not-found` build-entry error and successful clean snapshot/workspace rebuilds are recorded in [test evidence](test.md). No runtime, dependency or build-configuration upgrade was applied.
