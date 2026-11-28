# Codex — phased UI redesign prompts

Use a dedicated branch (e.g. `feature/ui-redesign`) from the agreed integrated baseline. Check `git status` first; do not switch with overlapping uncommitted work. Send one prompt at a time, review actual pages and diff, then explicitly approve the next phase. Use existing demo accounts privately. Keep screenshots free of credentials. Commit reviewed phases yourself with the required sign-off.

## Phase 00 — Audit only

```text
Read AGENTS.md, docs/UI_DESIGN_SYSTEM.md and docs/UI_REDESIGN_AUDIT.md if present. Follow UI redesign mode. Inspect git status and relevant files; state the exact file allowlist and intended edits before changing code. Preserve all existing behavior and do not edit backend, database, environment, dependencies or tests. Use supplied references only for visual direction. Run available safe checks, review diff, report changed files, screenshots where possible, failures and blockers. Stop after this phase; do not commit or proceed automatically.

Current task: Inspect all existing routes for Student, Warden, Kitchen Staff and Manager, shared components and mixed server/client files. Record baseline git status, existing checks, page inventory, reference screenshots and a proposed file allowlist per phase. Write docs/UI_REDESIGN_AUDIT.md only. Do not change application code.
```

## Phase 01 — Tokens and shared primitives

```text
Read AGENTS.md, docs/UI_DESIGN_SYSTEM.md and docs/UI_REDESIGN_AUDIT.md if present. Follow UI redesign mode. Inspect git status and relevant files; state the exact file allowlist and intended edits before changing code. Preserve all existing behavior and do not edit backend, database, environment, dependencies or tests. Use supplied references only for visual direction. Run available safe checks, review diff, report changed files, screenshots where possible, failures and blockers. Stop after this phase; do not commit or proceed automatically.

Current task: Implement the approved palette, typography, spacing and existing button/input/table/status/dialog styles in the existing shared styling system. Do not redesign pages or navigation yet. Verify representative existing components.
```

## Phase 02 — Application shell

```text
Read AGENTS.md, docs/UI_DESIGN_SYSTEM.md and docs/UI_REDESIGN_AUDIT.md if present. Follow UI redesign mode. Inspect git status and relevant files; state the exact file allowlist and intended edits before changing code. Preserve all existing behavior and do not edit backend, database, environment, dependencies or tests. Use supplied references only for visual direction. Run available safe checks, review diff, report changed files, screenshots where possible, failures and blockers. Stop after this phase; do not commit or proceed automatically.

Current task: Redesign only shared authenticated shell, sidebar and top bar using light navigation and compact grouped links. Preserve existing route destinations, role guards, notifications and logout. Check desktop and mobile navigation for all roles.
```

## Phase 03 — Login and Student dashboard

```text
Read AGENTS.md, docs/UI_DESIGN_SYSTEM.md and docs/UI_REDESIGN_AUDIT.md if present. Follow UI redesign mode. Inspect git status and relevant files; state the exact file allowlist and intended edits before changing code. Preserve all existing behavior and do not edit backend, database, environment, dependencies or tests. Use supplied references only for visual direction. Run available safe checks, review diff, report changed files, screenshots where possible, failures and blockers. Stop after this phase; do not commit or proceed automatically.

Current task: Redesign only existing login and Student overview pages as visual reference implementations. Preserve login handlers and actual dashboard data. Do not add metrics or links unsupported by current code. Stop for explicit visual approval before proceeding.
```

## Phase 04 — Schedules, responsibilities and inbox

```text
Read AGENTS.md, docs/UI_DESIGN_SYSTEM.md and docs/UI_REDESIGN_AUDIT.md if present. Follow UI redesign mode. Inspect git status and relevant files; state the exact file allowlist and intended edits before changing code. Preserve all existing behavior and do not edit backend, database, environment, dependencies or tests. Use supplied references only for visual direction. Run available safe checks, review diff, report changed files, screenshots where possible, failures and blockers. Stop after this phase; do not commit or proceed automatically.

Current task: Apply approved styles to existing schedule, responsibility and notification pages. Preserve dates, completion, membership privacy, Warden assistance, read/unread and all existing actions. Do not touch worker or notification services.
```

## Phase 05 — Complaints

```text
Read AGENTS.md, docs/UI_DESIGN_SYSTEM.md and docs/UI_REDESIGN_AUDIT.md if present. Follow UI redesign mode. Inspect git status and relevant files; state the exact file allowlist and intended edits before changing code. Preserve all existing behavior and do not edit backend, database, environment, dependencies or tests. Use supplied references only for visual direction. Run available safe checks, review diff, report changed files, screenshots where possible, failures and blockers. Stop after this phase; do not commit or proceed automatically.

Current task: Redesign existing Student, Warden and Manager complaint pages, including details and existing history/actions. Preserve status, urgency, eligibility and role scope. Do not change escalation logic.
```

## Phase 06 — Meals

```text
Read AGENTS.md, docs/UI_DESIGN_SYSTEM.md and docs/UI_REDESIGN_AUDIT.md if present. Follow UI redesign mode. Inspect git status and relevant files; state the exact file allowlist and intended edits before changing code. Preserve all existing behavior and do not edit backend, database, environment, dependencies or tests. Use supplied references only for visual direction. Run available safe checks, review diff, report changed files, screenshots where possible, failures and blockers. Stop after this phase; do not commit or proceed automatically.

Current task: Redesign existing menu, reservation, collection notice, portion logging and audit screens for relevant roles. Preserve payloads, allocation snapshots and audit actions. Do not modify meal services.
```

## Phase 07 — Laundry

```text
Read AGENTS.md, docs/UI_DESIGN_SYSTEM.md and docs/UI_REDESIGN_AUDIT.md if present. Follow UI redesign mode. Inspect git status and relevant files; state the exact file allowlist and intended edits before changing code. Preserve all existing behavior and do not edit backend, database, environment, dependencies or tests. Use supplied references only for visual direction. Run available safe checks, review diff, report changed files, screenshots where possible, failures and blockers. Stop after this phase; do not commit or proceed automatically.

Current task: Redesign existing machine/date/slot selection and reservation/cancellation screens. Preserve availability, selection logic and all booking actions. Do not touch transaction or locking code.
```

## Phase 08 — Lost & Found

```text
Read AGENTS.md, docs/UI_DESIGN_SYSTEM.md and docs/UI_REDESIGN_AUDIT.md if present. Follow UI redesign mode. Inspect git status and relevant files; state the exact file allowlist and intended edits before changing code. Preserve all existing behavior and do not edit backend, database, environment, dependencies or tests. Use supplied references only for visual direction. Run available safe checks, review diff, report changed files, screenshots where possible, failures and blockers. Stop after this phase; do not commit or proceed automatically.

Current task: Redesign existing report, listing, detail, claim and Warden verification screens. Preserve upload behavior, signed URLs, privacy and claim eligibility. Do not change storage or backend.
```

## Phase 09 — Remaining staff pages

```text
Read AGENTS.md, docs/UI_DESIGN_SYSTEM.md and docs/UI_REDESIGN_AUDIT.md if present. Follow UI redesign mode. Inspect git status and relevant files; state the exact file allowlist and intended edits before changing code. Preserve all existing behavior and do not edit backend, database, environment, dependencies or tests. Use supplied references only for visual direction. Run available safe checks, review diff, report changed files, screenshots where possible, failures and blockers. Stop after this phase; do not commit or proceed automatically.

Current task: Redesign existing room management, memberships and remaining Warden, Kitchen Staff and Manager dashboards/pages not covered earlier. Preserve house scoping, verification and role restrictions. Do not create missing functionality.
```

## Phase 10 — Final polish and regression

```text
Read AGENTS.md, docs/UI_DESIGN_SYSTEM.md and docs/UI_REDESIGN_AUDIT.md if present. Follow UI redesign mode. Inspect git status and relevant files; state the exact file allowlist and intended edits before changing code. Preserve all existing behavior and do not edit backend, database, environment, dependencies or tests. Use supplied references only for visual direction. Run available safe checks, review diff, report changed files, screenshots where possible, failures and blockers. Stop after this phase; do not commit or proceed automatically.

Current task: Review all existing pages for visual consistency, contrast, focus, responsive overflow and all UI states. Run existing safe lint/typecheck/test/build commands and verify role workflows with approved demo data. Fix presentation-only issues; report backend issues separately. Compare full branch diff against approved allowlists.
```

## Correction prompt (use between phases)

```text
Review my attached screenshot and feedback. Fix only the identified visual issues within the current approved file allowlist. Preserve the design tokens and all functional behavior. Do not restart the design or touch other modules. Report the diff and stop.
```
