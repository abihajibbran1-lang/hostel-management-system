# S13 — Lost & Found Reporting and Searching

**Status:** Testing | **Owner:** Ishmal | **Reviewer:** abihajibbran1-lang | **Priority:** P1 | **Estimate:** team to confirm

## Goal and traceability
FR-14 (reporting/search), BR-11, NFR-01; approved Lost & Found storage architecture.

Students report lost/found items and search listings with optional photos. Claims and handover belong to S14. No public anonymous access or direct contact exchange.

## Dependencies and boundaries
- S00, S01; private storage for photo acceptance. Verify merged contracts before implementation; use mocks only for isolated tests.
- Reuse centralized JWT/RBAC, Zod validation, standard API errors, one Prisma schema and owning module repository/service.
- Use local disposable PostgreSQL for integration testing until shared Supabase is approved. Do not apply or reset shared migrations without authorization.

## Workflows
1. Student selects Lost or Found and enters item name, description, location and event date; optional photos.
2. Validate fields and file count, size and actual image format server-side; derive reporter identity from session.
3. Store photos in private Supabase bucket using server-controlled paths; persist only stable paths and metadata in PostgreSQL.
4. Create Open report; list/search authorized reports by item text with proposed type/date/location filters.
5. Generate signed image URLs on demand after authorization (15-minute expiry); omit reporter contact data and avoid exposing internal storage paths. Handle failed upload/DB write with cleanup or recorded retry.

## Data / proposed endpoints
`lost_found_items` (reported_by, item_type Lost/Found, title, description, location, event_date, status Open/Claimed/Returned/Closed); `lost_found_images` (item_id, storage_path, uploaded_by, created_at). JPEG/PNG/WebP only, max 5 MB each, max 3 images per item. Proposed routes: POST /api/lost-found/items; GET /api/lost-found/items?search=; GET /api/lost-found/items/:id; authorized image URL endpoint if needed. Services: createReport, searchReports, getReport; storage adapter with local test double until Supabase is available.

All route/service names are proposals; reconcile with existing repository contracts before coding. Do not create parallel models or regenerate the migration baseline.

## Implementation checklist
- [x] Review PRD, architecture, ADRs, AGENTS.md and dependencies; record decisions for blocked criteria.
- [x] Review existing Prisma schema and migrations; propose additive changes in PR if needed.
- [x] Student selects Lost or Found and enters item name, description, location and event date; optional photos.
- [x] Validate fields and file count, size and actual image format server-side; derive reporter identity from session.
- [x] Implement the private Supabase Storage adapter and persist only stable paths and metadata in PostgreSQL.
- [ ] Verify the workflow with a live private bucket.
- [x] Create Open report; list/search authorized reports by item text with proposed type/date/location filters.
- [x] Generate signed image URLs on demand after authorization (15-minute expiry); omit reporter contact data and avoid exposing internal storage paths. Handle failed upload/DB write with cleanup or recorded retry.
- [x] Implement role-specific UI, loading/empty/error states and server-side authorization.
- [x] Run unit, local PostgreSQL integration and Chrome checks; document results.

## Acceptance criteria
- **AC13-01:** Student can submit valid Lost and Found reports without photos; missing required fields are rejected.
- **AC13-02:** Search returns matching authorized reports with useful item details and no contact information or private user profile fields.
- **AC13-03:** Valid photos within limits are accepted; unsupported format, spoofed content, oversize or fourth photo rejected.
- **AC13-04:** Bucket is private; signed URLs expire after 15 minutes and are never persisted; database contains no image binaries.
- **AC13-05:** Failed upload or database write does not expose incomplete reports or leave unmanaged objects; cleanup is verified.
- **AC13-06:** Unauthenticated access is denied; S14 can consume stable item IDs and status without bypassing privacy.

## Approved decisions

The user approved the HTL plan on 28 November 2026. Accept calendar dates through today in Asia/Karachi. Search item names and descriptions case-insensitively. Offer type, exact event date and case-insensitive location filters. List newest reports first using pagination. Signed-in Students can view Open, Claimed and Returned items. Closed reports stay out of Student search and detail. Reporter editing and deletion are deferred. The form asks Students to leave private contact information out of text and photos.

S13 uses an authorized GET image endpoint at `/api/lost-found/items/:id/images/:imageId` and saves UUID-based object paths. A temporary PostgreSQL upload batch tracks paths before uploading. Successful report and image creation clear the batch in the same transaction. Failed uploads and writes trigger cleanup. A failed cleanup or an upload with no provider response leaves its batch for a later operator retry. The image decoder verifies content and strips embedded metadata. The collection route invokes the centralized JWT and active-account verifier before it reads multipart bodies. This avoids the Next.js middleware body-clone failure on large valid uploads. Report detail and image endpoints continue through the existing middleware.

## Remaining verification

Live Supabase Storage is pending. Local fixtures can verify adapter calls and workflow behavior. Live access, URL expiry and cleanup still require a configured private bucket.

## Manual verification

1. Apply the committed migrations to disposable local PostgreSQL, provision two active Students, and start the app with `npm.cmd run dev`.
2. In the first Student session, open **Lost & Found** and submit Lost and Found reports without photos. In another Student session, find them by name or description, apply type/date/location filters, and open details. Compare the returned fields with `docs/test.md`.
3. For live-photo acceptance, configure the server-only example environment settings for a private bucket that allows JPEG, PNG and WebP up to 5 MB each. Add up to three synthetic photos and view them from report details. Check that anonymous object access fails and a signed link fails after its 15-minute lifetime.
4. If a Storage outage prevented cleanup, restore service and run `node --env-file=.env scripts/retry-lost-found-cleanup.mjs` after 10 minutes against the same application database and bucket. Repeat as needed when the command reports failures.

## Test plan
Unit: required fields, file signatures/limits and response projection. PostgreSQL: search and ownership. Storage adapter tests: upload failure and cleanup. Real Supabase Storage integration: private access and URL expiry. E2E: report and search.

Use synthetic accounts and data; test direct API access as well as UI. Run existing regression suite and record exact commands/results. Mock-only tests do not satisfy PostgreSQL or storage integration criteria.

## Evidence and definition of done
- Record slice ID, owner, reviewer, branch, commit/PR, AI prompts and outputs, human review and revisions/rejections in workflow evidence log.
- Attach acceptance criterion results, screenshots or test logs, migration review and unresolved failures; redact credentials and personal data. Update group contribution log and slice register.
- Use signed-off commits and reviewed PR; merge only after required checks pass. No completion claim while mandatory acceptance criteria are blocked.
- Verify integration against shared Supabase when available; report NFR measurements and limitations rather than claiming compliance without evidence.
