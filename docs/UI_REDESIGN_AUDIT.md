# UI Redesign Audit and Implementation Plan

> Historical Phase 00 record. Phases 00–10 were subsequently implemented and merged through PR #17 (`7868cd8`). Use [final verification](UI_REDESIGN_VERIFICATION.md) for later evidence. The user-approved historical design system has now been restored at [the canonical path](UI_DESIGN_SYSTEM.md); statements below about its absence describe the original audit checkpoint.

**Phase:** 00 — audit only
**Date:** 28 November 2026
**Branch / baseline:** `ui-design` / `48c36a4`
**Status:** Audit complete; proposed implementation scope awaits human approval. No later phase is authorized by this document.

## 1. Scope, evidence and change boundary

The worktree was clean at the start: `git status --short --branch` returned `## ui-design`, with no existing tracked diff. Inspected all 21 `page.tsx` routes, the root layout, global styling, all 21 TypeScript/TSX files in `src/components/`, their imports, middleware boundaries, relevant requirement text, existing check scripts and the four supplied screenshots. Findings about the current UI are based on source inspection, not live browser verification.

The only Phase 00 write allowlist is:

```text
docs/UI_REDESIGN_AUDIT.md
```

Read `AGENTS.md`, its UI redesign boundary, `AGENTS_UI_ADDENDUM.md`, and `docs/UI_REDESIGN_PROMPTS.md`. The addendum repeats the UI boundary. The requested `docs/UI_DESIGN_SYSTEM.md` is absent, and the former root `UI_DESIGN_SYSTEM.md` was deleted in the current baseline. During this audit, the user explicitly instructed: **“i accidently removed it just use the previous one you found”**. Accordingly, the complete historical `ff0f878:UI_DESIGN_SYSTEM.md` is the approved visual source for this audit. Its reference-location text is outdated: the actual four screenshots are directly in `docs/`, not `docs/ui-references/`.

The source's absence is resolved for audit purposes by that instruction; its visual rules are recorded below. This phase does not recreate or modify another document. Before Phase 01, make the approved source available at the canonical path as a separately declared documentation edit, or continue with the user's explicit historical-source instruction recorded here. Do not infer permission to implement Phase 01 from that source clarification.

No application source, tests, environment files, configurations, dependencies, database or storage settings were changed. No application server, worker, migrations or seed scripts were started. No credentials or private data were read for this audit. No commit, push or merge is part of Phase 00.

## 2. Visual references and approved direction

All four local images were opened and inspected individually.

| Reference | Observations | Appropriate use in this project |
|---|---|---|
| [Screenshot 2026-11-28 222204.png](<Screenshot 2026-11-28 222204.png>) | Zapier workspace: light sidebar, compact icon/text rows, selected row, separators, restrained bordered actions and generous central space. | Navigation density, hierarchy and subtle dividers. Do not copy orange branding, upgrade banners, Copilot or automation controls. |
| [Screenshot 2026-11-28 222213.png](<Screenshot 2026-11-28 222213.png>) | Wider view of the same workspace, including top bar, product identity and account controls. | Relationship between sidebar, compact header and content. No invented global search, help, billing or account-menu actions. |
| [Screenshot 2026-11-28 222356.png](<Screenshot 2026-11-28 222356.png>) | Very landing-page preview inside SaaSFrame: minimal brand treatment, large white space and a slim dark-green strip; gallery chrome surrounds the actual reference. | Restrained branding and deliberate spacing, especially login. Do not reproduce the gallery controls, palm verification, promotional strip or enormous empty hero area. |
| [Screenshot 2026-11-28 222440.png](<Screenshot 2026-11-28 222440.png>) | Dark Infisical-style organization screen: grouped navigation, compact toolbar, aligned panels and clear section hierarchy. | Panel geometry, alignment and grouped navigation only. Keep our light palette; no secrets-management modules, fake counts, dark mode or new settings. |

### Approved tokens from the recovered source

| Token | Value | Intended use |
|---|---|---|
| Brand | `#183F3A` | Product name and strong emphasis |
| Primary | `#367C72` | Primary actions and links where contrast permits |
| Canvas | `#F6F7F2` | Page background |
| Surface | `#FFFFFF` | Forms and content surfaces |
| Sidebar | `#F0F2EB` | Light navigation |
| Selected | `#E3EDE5` | Selected navigation/control background |
| Accent | `#D6A04C` | Small warm accents, not body text |
| Text | `#222C2A` | Main text |
| Muted | `#66756D` | Secondary text |
| Border | `#DDE4DE` | Dividers and surface boundaries |
| Success | `#27835B` | Positive state |
| Warning | `#B7791F` | Warning state |
| Error | `#C34C4C` | Error state |
| Info | `#4479B8` | Informational state |

Use darker foreground variants where required: target WCAG AA 4.5:1 for normal text, 3:1 for large text and relevant controls. Text labels must accompany status colors. Contrast compliance is a future measured acceptance check, not established by this table.

Use the existing/system sans-serif stack; no font installation or remote font fetch. The recovered source permits Inter only if already available; none is configured here. Titles: 28–32px/600; sections: 18–20px/600; body: 14–15px; labels: 13–14px/500; metadata: 12–13px. Spacing: 4/8/12/16/24/32/48px. Content padding: 24–32px desktop, 16px mobile. Sidebar: 220–240px; rows: 36–40px; header: 52–60px. Controls: 40–44px, aiming for 44px mobile touch targets. Control radii: 4–8px; panels: 6–10px. Thin borders and minimal elevation; motion, if used, 150–200ms with reduced-motion support.

No gradients, glassmorphism, decorative blobs, excessive rounded cards/pills, fake charts, marketing banners or module-specific rainbow palettes. No theme switcher, icon library or new UI dependency. There is no existing icon set to standardize; clear text navigation is a valid baseline.

## 3. Current frontend structure

- Next.js App Router, React 19, TypeScript and Tailwind 3. Styling is almost entirely inline utility classes plus `src/app/globals.css`.
- `src/app/layout.tsx` is the only layout. It reads the auth cookie, verifies the JWT and conditionally renders links. It is an async Server Component, not a styling-only wrapper.
- `globals.css` only includes Tailwind layers, light color scheme and body defaults (`#f8fafc` canvas / `#0f172a` text). No semantic token or shared component-style system exists. `tailwind.config.ts` has an empty theme extension and no plugins; configuration stays read-only during redesign.
- No `src/components/ui/` library, installed shadcn/Radix/icon package, shared button/field/table/status primitive, configured custom font or `public/` asset directory was found. The approved technology references to shadcn are not evidence that primitives are installed. Do not run a component generator or add packages.
- Most interactive `.tsx` components combine rendering with client-side orchestration. Four existing `.ts` view modules render through React `createElement` and are exercised directly by Node tests.
- No nested role layouts or custom `loading.tsx`, `error.tsx`, `not-found.tsx` or `template.tsx` files were found. Loading/error/empty states are implemented inside features.
- `/` currently displays only the product title. It has no role-specific data, summaries, metrics or dashboard links. There are no separate Student, Warden, Kitchen Staff or Manager dashboard routes.
- Details are inline sections/lists, not separate detail page routes or modal dialogs. There are no existing chart/table/dialog libraries or global search/settings/help features to redesign.

### Role-aware shell inventory

The product link `/` is common. Anonymous users see Sign in; authenticated users see Notifications and Sign out. Preserve these destinations and current sign-out behavior.

| Role | Existing main-navigation destinations |
|---|---|
| Student | `/schedule`, `/laundry`, `/lost-found`, `/complaints`, `/meals/arrangements`, `/meals/menu`, `/responsibilities`, `/notifications` |
| Warden | `/warden/complaints`, `/warden/meal-arrangements`, `/warden/portion-logs`, `/responsibilities`, `/warden/responsibility-assistance`, `/room-management`, `/notifications`; `/warden/lost-found` only for the designated Lost & Found Warden |
| Kitchen Staff | `/kitchen/menus`, `/kitchen/meal-arrangements`, `/kitchen/portion-logs`, `/notifications` |
| Manager | `/manager/complaints`, `/manager/meal-collection-windows`, `/responsibilities`, `/room-management`, `/notifications` |

The root shell's JWT-derived menu is a convenience, not the API authorization boundary. Middleware verifies active accounts for protected APIs; Lost & Found collection authentication has a deliberate upload-stream exception handled by its endpoint verifier. Do not modify either mechanism. A hidden sidebar link must never become a substitute for authorization, and redesign must not add page guards or redirects to compensate for existing differences.

## 4. Complete page inventory and redesign scope

Every existing page below needs presentation review. Role labels describe intended UI use; API and existing server guards remain authoritative. Phase numbers match `UI_REDESIGN_PROMPTS.md`.

| Route | Role / context | Page file and principal component | Redesign emphasis | Phase |
|---|---|---|---|---|
| `/` | Shared public/authenticated home | `src/app/page.tsx` | Restyle existing title/structure; no invented dashboard data or role-routing logic | 03 |
| `/login` | Sign-in | `src/app/login/page.tsx`; `auth/sign-in-form.tsx` | Restrained branding, readable form/error/busy states | 03 |
| `/schedule` | Student | `src/app/schedule/page.tsx`; `schedules/personal-schedule.tsx`, `personal-schedule-view.ts` | Date selector, chronological rows, create/edit form, retry states | 04 |
| `/notifications` | All authenticated roles | `src/app/notifications/page.tsx`; `notifications/notification-inbox.tsx`, `notification-inbox-view.ts` | Read/unread distinction, timestamp hierarchy, load more | 04 |
| `/responsibilities` | Student / Warden / Manager | `src/app/responsibilities/page.tsx`; `schedules/shared-responsibilities.tsx` | Dense duty hierarchy, role-specific forms/actions and review requests | 04 |
| `/warden/responsibility-assistance` | Warden | `src/app/warden/responsibility-assistance/page.tsx`; same component with `assistanceOnly` | Existing assistance queue and existing action conditions | 04 |
| `/complaints` | Student | `src/app/complaints/page.tsx`; `complaints/complaint-submission.tsx`, `complaint-view.ts` | Currently largely unstyled submission/tracking, follow-ups and escalation | 05 |
| `/warden/complaints` | Warden | `src/app/warden/complaints/page.tsx`; `complaints/warden-complaint-queue.tsx`, `warden-complaint-view.ts` | House/intake links, filters, queue/detail hierarchy and staff actions | 05 |
| `/manager/complaints` | Manager | `src/app/manager/complaints/page.tsx`; `complaints/manager-complaint-queue.tsx` | Assigned read-only queue, detail and escalation provenance | 05 |
| `/meals/menu` | Student | `src/app/meals/menu/page.tsx`; `meals/weekly-menu.tsx` (`StudentMealMenu`) | Published daily breakfast/lunch/dinner grouping | 06 |
| `/kitchen/menus` | Kitchen Staff | `src/app/kitchen/menus/page.tsx`; same file (`KitchenWeeklyMenu`) | Week controls, seven day groups, 21 inputs, save/publish hierarchy | 06 |
| `/meals/arrangements` | Student | `src/app/meals/arrangements/page.tsx`; `meals/meal-arrangements.tsx` | Meal/date controls, reservation, notice and historical ticket hierarchy | 06 |
| `/kitchen/meal-arrangements` | Kitchen Staff | `src/app/kitchen/meal-arrangements/page.tsx`; same component with `role="kitchen"` | Existing ticket/notice queues | 06 |
| `/warden/meal-arrangements` | Warden | `src/app/warden/meal-arrangements/page.tsx`; same component with `role="warden"` | Approval form and scoped audit copies | 06 |
| `/manager/meal-collection-windows` | Manager | `src/app/manager/meal-collection-windows/page.tsx`; `MealCollectionSettings` in the same file | Existing per-meal opening/closing forms | 06 |
| `/kitchen/portion-logs` | Kitchen Staff | `src/app/kitchen/portion-logs/page.tsx`; `meals/portion-audit.tsx` (`kitchen`) | Allocation form and immutable history | 06 |
| `/warden/portion-logs` | Warden | `src/app/warden/portion-logs/page.tsx`; same component (`kitchen={false}`) | Observed counts, final audits and discrepancy display | 06 |
| `/laundry` | Student | `src/app/laundry/page.tsx`; `laundry/laundry-reservations.tsx` | Machine/date controls, slot labels, private history and cancellation | 07 |
| `/lost-found` | Student; server-guarded | `src/app/lost-found/page.tsx`; `lost-found/lost-found.tsx`, `claim-form.tsx`, `claim-list.tsx` | Report/search/detail hierarchy, optional images, private own claims | 08 |
| `/warden/lost-found` | Designated Warden; server-guarded | `src/app/warden/lost-found/page.tsx`; `lost-found/claim-list.tsx` (`warden`) | Private evidence, status filter, approve/reject/handover | 08 |
| `/room-management` | Manager / Warden | `src/app/room-management/page.tsx`; `schedules/room-management.tsx` | House/room/assignment hierarchy, verification and long UUIDs | 09 |

Component paths in the table are relative to `src/components/`. `/warden/complaints?queue=intake` is a query variant of the same page, not an additional route. Existing report/complaint details and own-claim views are embedded, not missing pages to invent.

## 5. Visual inconsistencies and risks

| Finding | Source evidence | Presentation-only response |
|---|---|---|
| Approved palette is not implemented | `globals.css` uses cool slate defaults; features hardcode slate borders and backgrounds | Central semantic CSS tokens; migrate feature styles in their own phases |
| Different screens look at different completion stages | Complaint and notification `createElement` views have virtually no classes; schedules/meals use bordered panels | Shared field/button/list/feedback treatment without changing view props |
| No consistent page width or padding | Home uses centered `min-h-screen`; notifications `max-w-2xl p-8`; features range `max-w-3xl` to `max-w-5xl`, often `p-6` | Clear bounded form vs wider work-list widths; aligned shell gutters |
| Heading hierarchy varies | Notification/complaint headings are unstyled; others use `text-2xl`; Warden Lost & Found starts with ClaimList's `h2`; Student complaint screen contains two `h1`s | Preserve heading IDs and labels while establishing one page heading and readable sections |
| Navigation is an ungrouped wrapping row | `layout.tsx` uses `flex flex-wrap gap-4` and has no main-route active indicator or mobile navigation structure | One light shell with grouped authorized links and responsive presentation |
| Primary/secondary/destructive hierarchy varies | Solid slate buttons in auth/meal forms, outline-only buttons in laundry/responsibilities, underlined manager/logout actions, unstyled complaint actions | Consistent visual variants; preserve button types, busy and eligibility conditions |
| Field styling and sizing repeat locally | Separate `input`, `fieldClass`, `inputStyle`, `button` constants; some fields lack `w-full` | CSS-first common classes and consistent labels; do not change names/defaults/limits |
| Long operational content has uneven hierarchy | Duty cards contain forms/reviews/participants; UUIDs and ticket history can become dense | Structured rows/sections and explicit wrapping of long text; no hiding evidence/actions |
| Status and feedback vary | Plain text, `capitalize`, red-700/red-800 and unstyled alerts coexist | Semantic label-plus-color states and consistent alert/status spacing |
| Responsive treatment is partial | Some `sm:grid-cols-*` and wrapping controls exist, but no shell breakpoint model; long IDs/collection-hour strings may overflow | Validate 390/768/1280/1440px, contain overflow and retain every existing action |
| No shared focus/disabled/contrast policy | Focus relies largely on browser defaults; no global focus-visible or reduced-motion styles | Explicit keyboard focus and measured contrast, preserving native behavior |
| List/table/dialog styling has no reusable baseline | Current records use lists/articles and inline detail; no existing tables or dialogs found | Style current structures first; do not invent sortable tables or replace inline details with modal workflows |
| Images are intentionally loaded on demand | `ReportPhoto` fetches a signed URL only on View/Reload and uses a native image | Consistent detail-image sizing with missing/not-loaded text; no automatic thumbnails, new requests or image proxy |

Overflow, contrast, keyboard and touch-target concerns are source-derived risks, not measured rendered failures. Existing API errors, configuration gaps or security differences must be reported separately rather than fixed during visual work.

## 6. Components and patterns to standardize

Prefer semantic classes in the existing `globals.css` before introducing wrappers. Native fields and buttons preserve all current interfaces, browser validation and Node-rendered `.ts` views without new dependencies.

| Shared pattern | Existing consumers | Standardization boundary |
|---|---|---|
| Page header/content region | All pages | Title, section hierarchy and responsive gutters; preserve landmarks and IDs |
| Navigation/shell | Root layout and sign-out component | Grouped existing destinations, selected/focus states, light sidebar/header |
| Buttons | Auth and every feature | Primary, secondary, text and destructive appearance; never infer `type`, disable or submission behavior |
| Form fields/fieldset | Auth, schedule, complaints, duties, meals, laundry, Lost & Found, rooms | Persistent labels, input/select/textarea/checkbox spacing; unchanged value/name/default/required/min/max |
| Record rows/panels/detail | Complaint/inbox/duty/ticket/audit/claim/room lists | Consistent dividers, metadata and spacing; lists need not become cards/tables |
| Status labels | Complaints, duties, menus, slots, reservations, audits and claims | Shared semantic colors with exact existing status/eligibility meanings |
| Feedback | All feature states | Loading, empty, validation, unauthorized/network error and success presentation; preserve message meaning and existing retry controls |
| Filters/pagination | Warden complaints, inbox, reports and claims | Same visual language; preserve append-vs-replace, filters and cursor resets |
| Image display | Lost & Found detail only | Bounded image sizing, alt text, privacy/referrer behavior and explicit loading actions |

No existing modal should be assumed. Dialog styling can be prepared in CSS, but introducing dialogs, sorting, search, toast systems, dashboard summaries or new retries is outside the current approved behavior. New component files require inclusion in a phase's declared allowlist, even when presentational.

## 7. Safe files, mixed files and protected logic

“Safe” below means presentation edits can be scoped, not that the entire file can be rewritten. Line anchors refer to baseline `48c36a4`; preserve React keys, event bindings, props, controlled/uncontrolled fields, role conditions and functional imports even inside render sections.

### Presentation-first files

- `src/app/globals.css`: CSS tokens, typography, scoped primitive classes, responsive/focus styling only. Avoid unscoped form rules that accidentally alter existing controls.
- Thin route wrappers: `src/app/page.tsx`, `src/app/login/page.tsx`, and the wrappers identified in Section 4 except the three mixed server pages below. Layout markup/classes can change in their assigned phase; preserve imports and feature props (`role`, `kitchen`, `assistanceOnly`).
- `src/components/schedules/personal-schedule-view.ts`, `src/components/notifications/notification-inbox-view.ts`, `src/components/complaints/complaint-view.ts`, `src/components/complaints/warden-complaint-view.ts`: render-oriented, but not logic-free. Keep `.ts` / `createElement`, exported types, conditional branches, formatting and callback bindings. Do not convert to `.tsx` or introduce JSX-only imports that the existing native Node tests cannot load.

### Mixed server/presentation files

| File | Editable presentation section | Must remain unchanged |
|---|---|---|
| `src/app/layout.tsx` | Returned HTML/body/navigation classes and grouping, retaining current identity branches | `getMenuIdentity`, cookie/JWT imports and verification, async Server Component boundary, role predicates, `isLostFoundWarden`, metadata, link hrefs, children and SignOutButton |
| `src/app/lost-found/page.tsx` | Returned `LostFound` presentation/wrapper only | Cookie read, JWT verification, existing redirect/notFound behavior and Karachi-derived `today` prop |
| `src/app/warden/lost-found/page.tsx` | Returned main/ClaimList presentation only | `verifyActiveIdentity`, cookie handling, designated-Warden check, redirects/notFound and `warden` prop |
| `src/app/warden/complaints/page.tsx` | Returned main and queue-link styling only | Awaited `searchParams`, `queue === "intake"` interpretation, both hrefs, `aria-current`, `key={queue}` and queue prop |

### Client controllers with embedded presentation

| File | Presentation anchors | Protected behavior |
|---|---|---|
| `auth/sign-in-form.tsx` | Return at line 35 | `signIn`, email/password payload, POST, busy/error handling, autocomplete and redirect to `/` |
| `auth/sign-out-button.tsx` | Return at line 26 | Logout POST, failure display, busy handling and redirect to `/login` |
| `schedules/personal-schedule.tsx` | Return at line 134 | Day selection, timezone conversion, interval validation, POST/PATCH, reset/edit and refetch |
| `schedules/shared-responsibilities.tsx` | DutyForm return at 46; main return at 116 | Submit/command builder, role and assignment gates, reviewKinds, room lookup, date conversion, save/load; inline review/copy-edit handlers remain exact |
| `schedules/room-management.tsx` | `form` helper JSX at 85; houseSelect JSX; return at 111 and existing loading/error markup | Directory fetch, command/action names, capacity conversion, checkbox conversion, IDs, Manager-only creation/removal and Warden verification conditions |
| `notifications/notification-inbox.tsx` | View-prop wiring at 76; usually no edit necessary | Fetch, cursor append, ready/load-more gates, PATCH read state and error mapping |
| `complaints/complaint-submission.tsx` | Return at 158 | Required fields, categories, follow-up payload/reason, focus behavior, escalation POST, `canEscalate` and resolved-only actions |
| `complaints/warden-complaint-queue.tsx` | View-prop wiring at 220; usually no edit necessary | Query/filters, queue/detail states, selection/reset, start/resolve/urgency request bodies and refresh sequence |
| `complaints/manager-complaint-queue.tsx` | Return at 67 | Assigned-case loading, no-store fetches, detail selection and read-only scope |
| `meals/weekly-menu.tsx` | Student return at 51; Kitchen return at 175; local style constants | Week/date rules and schema imports, 21-slot construction, abort handling, PATCH then publish POST, submitter `value="publish"`, formVersion keys/defaults and archived disabled state |
| `meals/meal-arrangements.tsx` | Returns at 105 and 206; local style constants | Role endpoints, dates, approval checkbox, payloads, ticket/notice selection, request-ID retry ref and Manager PATCH/default values |
| `meals/portion-audit.tsx` | Return at 81; local style constants | Kitchen/Warden path selection, date fetch, numeric conversion/limits, allocation retry ID, final audit request and form reset |
| `laundry/laundry-reservations.tsx` | Return at 78; local style constants | Machine/date defaults, API-provided horizon, separate slot/history errors, direct reservation action, cancellation, refresh and `canCancel` |
| `lost-found/lost-found.tsx` | ReportForm 51, ReportPhoto 92, ReportSummary 107, LostFound 168 | Multipart FormData filtering, explicit signed-URL loading, referrer policy/native image, search/cursor, detail aborts, claimRevision and `canClaim` |
| `lost-found/claim-form.tsx` | Return at 25 | Private evidence payload, submit callback, required/maxLength and saving/error state |
| `lost-found/claim-list.tsx` | Return at 63; local button constant | Student/Warden endpoint choice, filter/cursor/revision effects, approve/reject/handover payloads and status-dependent controls |

Paths in this table are relative to `src/components/`. Return sections contain handlers and eligibility expressions; their location does not make those expressions editable. Keep all existing `use client` directives and server/client boundaries. Purely presentational imports may be introduced only in an approved phase; functional imports remain intact. Avoid moving components across form boundaries or changing keys because that can reset fields or change submission behavior.

### Read-only/excluded for every visual phase

`src/app/api/**`, `src/middleware.ts`, `src/business/**`, `src/data/**`, `src/shared/**`, `prisma/**`, `scripts/**`, `.env*`, dependency manifests/lockfiles, all configuration and generated files, `tests/**`, and approved requirements/ADRs are excluded. An important exception to directory-based assumptions is `src/components/lost-found/lost-found-request.ts`: it contains fetch/error/serialization logic and no UI, so it is also excluded.

Reading contract/time helpers to understand behavior does not authorize editing them. UI-only documentation is allowed only when explicitly named in the phase allowlist; no unrelated documentation or formatting sweep.

## 8. Functional invariants and regression checklist

| Area | Preserve exactly | Later verification focus |
|---|---|---|
| Authentication/shell | JWT/cookie/active-account boundaries, all four roles, current hrefs and logout; designated Warden link | Anonymous/sign-in/error/busy states; authorized menu for each role; keyboard/mobile destinations |
| Schedule | Own records, Karachi day filtering/conversion, create/update, interval checks, existing overlaps/recurrence policy and retry | Create/edit/cancel edit, date boundaries, empty/loading/validation/network states; no added delete/calendar/recurrence |
| Responsibilities | Verified residents, own assignment privacy, proposal/distribution, acceptance/decline/completion, assistance and all review/redistribution/copy-edit controls | Student/Warden/Manager variants, assistanceOnly, closed/read-only/transfer cases, every current conditional action |
| Notifications | Recipient privacy, current ordering/cursors, append behavior and mark-read PATCH | Read/unread labels/actions, pagination and all current failure states; no invented unread count |
| Complaints | Required category/room/description/urgency, tracking, filters, house/intake scope, existing state lifecycle and read-only Manager queue | Pending/In Progress/Resolved/Escalated; staff reasons/outcomes; follow-up reason/focus; server-provided `canEscalate` |
| Escalation | Approved 18-hour inactivity/reset/unlock, 24-hour submission clock, worker polling, linked originals and routing | No client countdown substitutes, automatic eligibility calculations or edits to historical records |
| Menus | Student read-only published view, Monday–Sunday Karachi week, all 21 slots to publish, stable slot IDs, draft/published/archived rules | Save and publish remain distinct, no unintended submitter/key/default-value changes |
| Meal arrangements | Per-slot Warden approval, previous-day 21:00 cutoff, one-hour notice boundary, immutable tickets, notices and scoped staff copies | All three component roles; Manager hour edits; no new fulfillment/cancel controls; unchanged retry IDs |
| Portion audit | Positive whole planned servings, zero allowed observed count, one final audit, permanent discrepancies and snapshots | Kitchen log vs Warden audit, pass/fail display, actor/time/counts and history remain visible |
| Laundry | API-provided availability, 60-minute slots, seven-day horizon, at-start booking/cancellation boundary, atomic booking and own history | Available/booked/unavailable labels, conflict feedback, cancel eligibility, refresh; no new selection/confirmation step |
| Lost & Found | Valid report fields/dates, optional three JPEG/PNG/WebP photos up to 5 MB each, multipart uploads and explicit 15-minute signed URLs | Missing/not-yet-loaded photo states, no auto-fetch thumbnails/proxy; preserve search, pagination and detail loading |
| Claims | Own evidence/privacy, `canClaim`, designated Warden, competing claims, approved-only handover and Returned state | Pending/Approved/Rejected and item Open/Claimed/Returned combinations; no contact fields exposed |
| Rooms | Manager-only house/room/Warden creation, membership placement/transfer, Warden verification and house scope | Verified/unverified, empty directories, capacity/UUID errors and primary-Warden removal controls |

NFR-01 privacy, NFR-02 response time, NFR-03 first-time complaint usability and NFR-04 availability remain requirements. A visual redesign or unit-test pass does not establish their measured acceptance. Where old `AGENTS.md` text still calls escalation interpretation unresolved, preserve the explicit current PRD S08 rule and existing implementation; no business-rule reconciliation is part of this audit.

## 9. Proposed phase allowlists and implementation sequence

These are proposals for approval, not permission to edit now. Before each phase, recheck the worktree/imports, declare the exact subset of listed paths that will change, preserve teammate work and stop after reporting that phase. No directories or unrestricted globs are write allowlists. Unneeded controller/page edits should be omitted.

### Phase 00 — Audit

Only `docs/UI_REDESIGN_AUDIT.md`. This document is the deliverable.

### Phase 01 — Tokens and shared primitives

```text
src/app/globals.css
```

Implement the approved tokens, typography, native control/list/table/status/dialog style vocabulary, focus and responsive utilities in the existing CSS system. No page/navigation redesign, Tailwind configuration edits or new dependencies. Do not globally override control behavior. Inspect representative existing views; feature adoption of classes belongs to its later phase. New React primitive files are not needed for this CSS-first plan; propose exact files separately if justified.

### Phase 02 — Application shell

```text
src/app/layout.tsx
src/components/auth/sign-out-button.tsx
src/components/layout/app-shell.tsx                 (optional new presentation component)
src/app/globals.css                                (shell-specific additions only)
```

Light sidebar/top bar, existing role links grouped compactly, accessible mobile navigation and existing account/logout/notification controls. Keep identity verification and role/designated-Warden predicates in the existing server layout. An optional shell component should receive rendered navigation/children, not import auth, storage or database logic. No route groups, new layouts, role redirects or search/settings/help functionality. Mobile layout must retain all destinations; any disclosure should be UI-only, with no changed fetches or domain state. Active-link treatment must not move JWT/server helpers into a client component; declare any additional navigation component before approval if necessary.

### Phase 03 — Login and existing home

```text
src/app/login/page.tsx
src/components/auth/sign-in-form.tsx
src/app/page.tsx
```

Restyle login and the existing home as the visual reference implementation. The phase prompt says Student dashboard, but no populated Student dashboard exists. Keep the home to its supported title/structure; no fake summaries, new data requests, role logic or role-dashboard routes. Stop for explicit visual approval before expanding to feature pages.

### Phase 04 — Schedules, responsibilities and inbox

```text
src/app/schedule/page.tsx
src/app/responsibilities/page.tsx
src/app/warden/responsibility-assistance/page.tsx
src/app/notifications/page.tsx
src/components/schedules/personal-schedule.tsx
src/components/schedules/personal-schedule-view.ts
src/components/schedules/shared-responsibilities.tsx
src/components/notifications/notification-inbox-view.ts
```

Use consistent rows, labeled forms, feedback and status treatment. Preserve controller/view props; no need to edit `notification-inbox.tsx`. Preserve all role/action gates in the shared duties component and keep native details/disclosure behavior.

### Phase 05 — Complaints

```text
src/app/complaints/page.tsx
src/app/warden/complaints/page.tsx
src/app/manager/complaints/page.tsx
src/components/complaints/complaint-submission.tsx
src/components/complaints/complaint-view.ts
src/components/complaints/warden-complaint-view.ts
src/components/complaints/manager-complaint-queue.tsx
```

Structure the existing form, tracking list, Warden filters/details and Manager queue. Keep the Warden controller read-only. Preserve existing history/outcome fields already displayed; do not add a full audit-history endpoint or timeline merely because the prompt mentions history. Student escalation remains gated by returned `canEscalate`.

### Phase 06 — Meals across roles

```text
src/app/meals/menu/page.tsx
src/app/kitchen/menus/page.tsx
src/app/meals/arrangements/page.tsx
src/app/kitchen/meal-arrangements/page.tsx
src/app/warden/meal-arrangements/page.tsx
src/app/manager/meal-collection-windows/page.tsx
src/app/kitchen/portion-logs/page.tsx
src/app/warden/portion-logs/page.tsx
src/components/meals/weekly-menu.tsx
src/components/meals/meal-arrangements.tsx
src/components/meals/portion-audit.tsx
```

Standardize date/meal controls, weekly grouping, reservations/notices, allocation/audit forms and historical lists. Validate every role exported from a shared file, including Manager settings, in this phase. No meal-service changes or new correction/fulfillment workflows.

### Phase 07 — Laundry

```text
src/app/laundry/page.tsx
src/components/laundry/laundry-reservations.tsx
```

Restyle existing machine/date selectors, slot cards and own-history rows. Reservation is currently a direct action per slot; do not introduce a selected-slot state, modal confirmation, availability polling or calendar as a visual convenience.

### Phase 08 — Lost & Found

```text
src/app/lost-found/page.tsx
src/app/warden/lost-found/page.tsx
src/components/lost-found/lost-found.tsx
src/components/lost-found/claim-form.tsx
src/components/lost-found/claim-list.tsx
```

Improve report/search/detail/claims hierarchy and image sizing. Preserve server-page authentication and `today`, native image loading, upload field behavior and Student/Warden branches. No edits to `lost-found-request.ts`, storage or claim services. The search response contains no listing photos: do not invent thumbnail data or fetch images for every result.

### Phase 09 — Remaining staff pages

```text
src/app/room-management/page.tsx
src/components/schedules/room-management.tsx
```

Redesign house/room/membership forms and existing Warden/Manager actions. Warden assistance is already Phase 04; complaints Phase 05; all meal screens/settings Phase 06; Warden claims Phase 08. There are no other staff dashboards to create or silently expand. Any missed existing surface should first be added explicitly to this plan and the phase declaration.

### Phase 10 — Final polish and regression

Proposed maximum write set: the exact existing file paths enumerated in Phases 01–09, plus `src/components/layout/app-shell.tsx` only if it was approved and actually introduced in Phase 02. No other files, tests, configurations or backend paths are included. At the start of Phase 10, name the concrete subset requiring presentation fixes; this maximum is not permission for a broad rewrite.

Compare the entire branch diff with these approved scopes; check all 21 pages and all four navigation variants at 1440/1280/768/390px, long labels/IDs, image sizing, keyboard/focus, contrast and every existing UI state/action. Existing automated checks remain unchanged. Browser workflows require approved demo data and no destructive shared-data testing. Stop after reporting, with no automatic commit/push/merge.

## 10. Baseline validation and evidence limitations

| Check | Actual Phase 00 result |
|---|---|
| Branch/worktree | `ui-design` at `48c36a4`; clean before audit write, including after baseline checks |
| Runtime | Node `v22.23.5`; npm `10.9.9` |
| `npm.cmd run lint` | Passed |
| `npm.cmd run typecheck -- --incremental false` | Passed; disabled incremental output for this invocation to avoid writing a build-info file; configuration unchanged |
| Initial `npm.cmd test -- --test-reporter=dot` | Sandbox blocked test child processes with `spawn EPERM`; this was an execution restriction, not evidence of feature assertion failures |
| `npm.cmd test` retry with process permission | Passed: 187 tests, 0 failures, 0 skipped |
| Production build | Not run for this source-only audit; would generate `.next` output and is not needed to establish the audit findings. Remains a later phase check |
| Browser/live role journeys | Not run; no live authentication, network/database calls, viewport renders, screenshot capture or data writes were performed |
| Reference screenshots | All four supplied local PNGs visually inspected; these are inspiration images, not screenshots of the current application |

The existing test suite uses synthetic credentials and mocked/injected dependencies for its checks; its passing result is not a live Supabase, browser, accessibility, concurrency or NFR certification. No tests were added or modified. There are existing rendered-view tests for complaints, Warden complaints, schedules and the notification inbox; preserve their imports, public props, meaningful text, conditional controls and callbacks instead of modifying tests to accommodate behavior changes.

## 11. Review gate

Phase 00 is complete when this audit is reviewed. The next proposed work is Phase 01 only, using the user-confirmed recovered design system. The remaining limitations are the unrendered browser baseline and the absence of populated role dashboards; neither authorizes feature work. Future visual implementation must preserve the behavior and allowlists above, declare precise edits first, report actual checks/limitations and stop after each phase.

**Await approval. Do not implement Phase 01, restore other files, commit, push or merge as part of this audit.**
