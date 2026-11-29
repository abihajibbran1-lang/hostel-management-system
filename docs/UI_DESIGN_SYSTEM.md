# Hostel Management System — UI Design System

## 1. Purpose and authority
This is a presentation-only redesign of the existing Next.js, TypeScript and Tailwind application. Preserve the approved PRD, architecture, ADRs, slice specifications and working behavior. This document governs visual decisions only. If a visual proposal needs new data, permissions or business logic, omit it and report the blocker. No new features.

Restored on 29 November 2026 from the user-approved historical `ff0f878:UI_DESIGN_SYSTEM.md`. Its approved palette and visual rules are retained. The current implementation uses native React controls and shared CSS in `src/app/globals.css`; shadcn/ui remains a planning-stack reference, not an installed component library. The screenshot location below reflects the actual checkout.

## 2. Art direction
A warm, professional university residential workspace: compact, approachable, calm and purposeful. Use the supplied Zapier screenshots for light navigation, compact rows, subtle dividers and restrained primary actions; the Very screenshot for minimal branding and deliberate whitespace; and the dark Infisical-style dashboard reference for grouped navigation, consistent geometry and structured panels, not its dark palette. Do not copy logos, text, commercial features or exact layouts. Use a light theme; retain any existing theme functionality without adding a theme switcher. Reference screenshots are in `docs/`.

## 3. Design tokens
Centralize in existing global CSS/Tailwind/shadcn tokens; map existing semantic variables rather than creating competing systems.

| Token | Value | Use |
|---|---|---|
| Brand | #183F3A | Wordmark, strong emphasis |
| Primary | #367C72 | Main actions, links where contrast permits |
| Canvas | #F6F7F2 | Main background |
| Surface | #FFFFFF | Content panels and forms |
| Sidebar | #F0F2EB | Light navigation |
| Selected | #E3EDE5 | Active navigation, selected controls |
| Accent | #D6A04C | Small warm accents, not body text |
| Text | #222C2A | Main text |
| Muted | #66756D | Secondary text |
| Border | #DDE4DE | Dividers and surfaces |
| Success | #27835B | Positive feedback |
| Warning | #B7791F | Warning feedback |
| Error | #C34C4C | Error feedback |
| Info | #4479B8 | Informational feedback |

Use darker foreground variants where required for WCAG AA contrast (4.5:1 normal text, 3:1 large text and relevant controls). Do not use color alone to indicate status. Use neutral surfaces predominantly; no module-specific rainbow themes.

## 4. Typography and geometry
Use Inter if already available, otherwise existing sans-serif or system stack; no dependency installation or external font fetch without approval. Page titles 28–32px/600; section titles 18–20px/600; body 14–15px; labels 13–14px/500; metadata 12–13px. Use sentence case and concise factual copy. Use tabular numerals for time/count columns where useful. Spacing scale 4, 8, 12, 16, 24, 32, 48px. Desktop content padding 24–32px; mobile 16px. Sidebar 220–240px, navigation rows 36–40px; header 52–60px. Controls 40–44px; mobile touch targets aim for 44px. Radius 4–8px for controls and 6–10px for panels. Thin borders, shadows only for overlays or subtle elevation. Use consistent existing outline icons (16–20px); no emoji icons. Motion 150–200ms, respect reduced motion.

## 5. Application shell
Light sidebar with existing product name, role-appropriate grouped navigation and compact active sage row with forest text. Use subtle separators, not boxed navigation cards. Keep existing account/logout and notification controls accessible; do not invent global search, settings or help links. Top bar only for useful existing context/actions. Main content left aligned with a clear title and primary action; use fluid width for tables and bounded width for forms. Mobile navigation must retain every authorized destination and keyboard accessibility. All four roles share one shell and token system; preserve role/house scoping and route guards.

## 6. Component standards
- Buttons: one dominant action per region; secondary outlined or text actions; destructive actions distinct, preserve existing confirmations and disabled states.
- Forms: persistent labels, consistent spacing, required indicators, inline errors, existing field types, defaults and validation. No placeholder-only labels. Preserve submit handlers and payloads.
- Tables: compact rows, aligned columns, readable headers, subtle dividers, existing actions and filters only. On narrow screens use contained scrolling or equivalent accessible layout; never hide required actions.
- Cards: use only for meaningful grouping; no nested cards by default. Prefer lists and dividers for repeated information.
- Status: consistent text labels and subtle semantic color; preserve exact status values and action eligibility.
- Dialogs: clear title, focused content, existing confirmation semantics, keyboard focus and escape behavior where appropriate.
- Loading, empty, error, success: preserve all existing states and messages' meaning; no fake data, fake counts or invented retry actions.

## 7. Page-by-page direction
| Area | Layout and visual priority |
|---|---|
| Login | Simple centered or balanced split composition, restrained branding, existing login form, no fake testimonials or registration links |
| Role dashboards | Clear title, actual available summaries and useful links; asymmetrical sections only when content supports them; no invented metrics |
| Schedules | Chronological rows or existing calendar structure; time, title and actions easy to scan |
| Responsibilities | Compact task rows, deadlines, completion and existing assistance actions; preserve membership privacy |
| Notifications | Readable chronological inbox, existing read/unread behavior and actions |
| Complaints | Structured list/table, status and urgency, existing detail/history and escalation controls; preserve visibility and eligibility |
| Meals | Weekly day/meal grouping; clear reservation and notice actions; staff logging and audits in structured forms/tables |
| Laundry | Machine/date controls and existing slot availability grid; distinguish selected, reserved and unavailable with labels |
| Lost & Found | Consistent image aspect ratio, graceful missing image, existing search/report/claim actions and verification views |
| Room management | House/room/membership hierarchy, compact tables/forms, clear existing Warden and Manager actions |

Inspect actual routes first; do not create missing routes, features, filters, calendars or metrics to satisfy this table. Keep existing UI capabilities available.

## 8. Anti-template rules
No gradients, glassmorphism, decorative blobs, giant welcome banners, excessive pills, oversized corners, heavy shadows, random pastel icon tiles, generic marketing copy, repeated identical card grids, unnecessary badges, fake charts, invented data, decorative animations or excessive whitespace. Use color and typography rather than ornament. Avoid turning every page into a dashboard. Do not copy reference branding.

## 9. Visual and functional acceptance
Review actual rendered pages at 1440, 1280, 768 and 390px where browser tooling exists. Check alignment, readable contrast, keyboard focus, responsive navigation, overflow, long labels, empty/loading/error states, and all existing actions. Compare before/after using demo data only; never expose secrets or private records. Run existing lint/typecheck/test/build scripts as available, using safe local/disposable test configuration. Do not run tests that mutate shared data without approval. Report unavailable checks and pre-existing failures separately. Review diff against the approved UI-only file allowlist after every phase. Do not mark a workflow verified without evidence.
