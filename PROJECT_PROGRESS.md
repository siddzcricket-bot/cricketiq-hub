# CricketIQ Progress

## Completed
- [x] Phase 0: Architecture and planning
- [x] Phase 1: Tools installed (Node 26, npm 11, Git 2.56), Next.js 16.5.1 project, Git on `main`
- [x] Phase 2.1: Theme tokens, navbar, footer
- [x] Phase 2.2: Homepage with sample articles (placeholder data in code)
- [x] Phase 3.1: Supabase project (cloud, region Mumbai), `.env.local`, `.env.example`
- [x] Phase 3.2: Database schema and RLS (`0001_core_schema.sql`, `0002_quiz_schema.sql`), 12 tables
- [x] Phase 3.3: Sign up, sign in, sign out (Supabase Auth, server actions, `proxy.ts`)
- [x] Phase 3.4: Admin role set on owner account; sign-in verified
- [x] GitHub: private repo `siddzcricket-bot/cricketiq-hub` connected and pushed

## Known notes
- Article and quiz routes implemented; DLS route implemented on feature branch.
- Next.js 16: `cookies()` must be inside `<Suspense>`. Use `proxy.ts`, not `middleware.ts`.
- Next.js 16: `new Date()` cannot run during server rendering. Use fixed values or client components.
- Footer year is fixed to 2026.
- Supabase "Confirm email" is OFF for development. Turn it back on before public launch (Phase 9).

- [x] Phase 4.1: Demo categories and 8 demo articles seeded (migration 0003)
- [x] Phase 4.2: Homepage reads from the database (public client, Suspense streaming)
- [x] Phase 4.3: Article archive with category/format filters, search, sort, pagination
- [x] Phase 4.4: Article detail page (Markdown, related articles, share links, SEO metadata, JSON-LD)

## Next
- [x] Phase 5: Quiz Arena implementation (categories, timed play, answer submission and attempt history; migrations 0005–0009)
- [x] Phase 6: DLS engine and UI implementation (draft PR #1, feature/dls-calculator)
- [ ] Phase 6 validation: verify resource table, run nine regression tests, lint, build and browser checks; merge only after review
- [ ] Phase 7: Admin dashboard (next: protected overview, article management, quiz management, bulk import)
- [ ] Phase 8: Sample content, SEO, tests, polish
- [ ] Phase 9: Vercel deployment and launch checks

## Phase 7.1 implementation
- Protected /admin overview implemented: features/admin/auth.ts checks authenticated user and is_admin RPC; app/admin/page.tsx shows database counts; auth-button.tsx exposes Admin link only to active admins.
- No schema changes. Local build, role/access testing and count verification pending. Article/quiz CRUD, image upload and bulk import not implemented yet.


## Admin and theme update
- Added persistent light/dark toggle, CSS theme tokens and cricket-ball navbar branding.
- Admin routes: /admin/articles (create/edit/publish), /admin/quiz (create/publish), /admin/categories (create categories/tags), /admin/users (profile status only). All use requireAdmin.
- Apply migration 0010_admin_quiz.sql before creating questions; atomic invoker RPC checks admin and inserts options and answer key together.
- Pending: bulk import, full edit/delete workflows, image storage, article tag assignment, analytics, pagination, access enforcement for inactive regular users, full build and browser/security testing. Do not mark Phase 7 complete.

- Bulk quiz CSV import added at /admin/quiz/import: template, preview, validation, draft default, batches of 50, row results; uses migration 0010 RPC. Native XLSX and runtime testing pending. Originally limited to 5000 rows / 5 MB; superseded by the Phase 7.4 import upgrade below. Existing duplicates checked during import.

## Cricket tools and games expansion
- Added /tools, /tournaments, /games/daily, /games/guess, /games/auction, /history; navigation and homepage cards, import visual refresh.
- Tournament MVP: local storage, round robin fixtures, manual date/venue, innings totals, points and aggregate NRR, JSON export. Not cloud shared; no player scorecards, ball-by-ball, DLS-adjusted NRR, automatic time scheduling or restore from export yet.
- Games use small curated static banks and local daily progress; auction is fictional rule-based demo. History has six curated events. No AI or paid API.
- Full CMS, XLSX, expanded datasets, public tournament sharing and tests remain pending. Do not mark complete.

## Multiplayer room prototype
- Migration 0011 and /rooms frontend committed. Host creates rooms; join by UUID; owners/co-owners assigned by user UUID; custom pool, nominations, bids, sold/unsold and all squads visible. Role-based SVG avatars. Tournament host saves fixtures and innings results; viewers read only.
- Polling every 2.5 seconds, not Realtime subscriptions. Official IPL dataset, scorer delegation, full scorecards, scheduling independently of results, security and runtime tests pending. Migration must be applied manually after review. Existing local modes retained.


## Phase 7.3: Quiz Admin list and bulk publication
- Article-style question bank at /admin/quiz: global totals, filter-aware category tabs, search, status/category/era/format/difficulty filters, sorting and 20-question server-side pagination.
- New /admin/quiz/new and /admin/quiz/[id]/edit pages, with validated options and correct answer, draft and published save actions. Editing preserves existing option IDs and does not rewrite stored attempt scores.
- Individual and bulk publication support selected rows, the current page, or all questions matching the filters. Bulk operations require confirmation, update only publication and modification timestamps, and never delete questions or quiz history.
- Existing CSV import retained; imports and publication refresh admin/public quiz routes. Public overview and question selection paginate the bank so published rows beyond Supabase's response limit remain eligible.
- Apply 0016_admin_quiz_lists.sql in Supabase before using the refreshed quiz dashboard and editor. Migration adds admin-only category counts and atomic question editing; existing quiz rows and RLS policies are unchanged.
- Validation: production build, TypeScript and ESLint passed in local workspace; 15 regression tests (6 quiz list/publication tests plus 9 DLS tests) and isolated PostgreSQL migration/RLS checks passed. Live Supabase and browser verification still pending.

## Phase 7.4: Bulk quiz import workspace
- Redesigned the CSV import route with theme-aware red errors, drag-and-drop upload, example template, supported fields and live category ID reference.
- Raised the client limit to 20,000 questions and 25 MB per CSV. Shared parsing/validation handles quoted fields, UTF-8, duplicate questions, valid category IDs, per-row reasons and bounded request payloads.
- Added searchable/filterable, paginated question preview, answer details, draft/publish settings, batch progress, pause/resume within the current session and downloadable issue report. Successful database writes remain saved if the import is interrupted.
- Existing admin_create_quiz RPC remains the atomic database insertion path; batches are limited to 50 records/256 KB and four concurrent writes within a batch. No database migration or new dependency.
- 24 regression tests passed, including a 10,000-row CSV and the 20,000-row upload boundary. TypeScript, lint and production build passed; live Supabase import and visual browser verification remain pending.

## Phase 7.5: Question bank lifecycle and import history
- Single, selected and all-filtered delete-to-Trash, restore-as-draft and protected permanent delete; bulk publish/unpublish and classification edits retained or added. Active and Trash totals, separate added date/time (IST), date/time ranges, quick date filters, batch filters, and confirmation with server-side count checks.
- Import history saves source filename, timestamps, admin, status and row-level outcomes in Supabase. Batches have a unique ID; manage, publish, unpublish or move a batch to Trash, download errors or export questions. Retry receipts prevent reinsertion within a session.
- Admin-only CSV export of selected or all filtered questions, duplicate review, and read-only activity log. Older questions keep their creation timestamps; tracking is not retroactive.
- Migration 0017 must run after 0016. No production data or deployment was changed by development. The migration protects saved quiz answers from cascading deletion.
- Validation: 28 regression tests passed; isolated PostgreSQL-compatible PGlite migration and workflow tests passed (including 1,205 matching questions, retries, access checks, and historical answer protection). Live Supabase and visual browser verification are still pending.

## Phase 8: Multiplayer auction control centre and delegation
- Both IPL 2027 and Custom Mock Auction share an auctioneer command centre, searchable set/player pool, team summaries, dedicated squads, activity/export, projector and a participant lobby with invitations, roles, approvals and team readiness. Custom setup includes configurable squad sizes, budgets, increments, currency/points, timer, optional overseas rules, CSV import/manual editing, retained players, team colours and reusable setup templates.
- Owners/head coaches and auctioneer staff can grant, transfer, revoke and reclaim specific powers within their own authority. The original host retains recovery rights. Team owners, coaches and authorised staff have private planning workspaces; spectators and other teams cannot access them. Database validation covers budget reserves, squad caps, overseas limits, bid increments, stale actions and correction permissions.
- Pause/resume, extra time, skip/defer sets, end-only unsold recall, undo bid, reverse latest sale/refund, cancel lot, announcements and finalisation are audited. Real-time refresh with polling fallback, default 2-minute bid timer and 30/15/5-second warnings.
- Updated site-wide interaction states and admin confirmation dialogs while retaining typed permanent-delete confirmation and the newer article admin dialog behavior.
- Migration 0018 is required; no existing room data or live Supabase deployment was changed. Existing custom auctions keep their configured rules; create a new custom auction to use disabled overseas classification. Tournament management and the solo practice auction remain available.
- Validation: 35 regression tests and isolated PostgreSQL-compatible PGlite integration tests for both modes, permission transfer/reclaim, private RLS, stale bid protection, corrections, reserves, recall and expiry on reconnect. Live Supabase and visual multi-device testing remain pending.

## Phase 9: Contributor Studio, article reach, homepage editorial refresh and automatic IPL game
- New automatic single-player and multiplayer modes with computer Auctioneer and vacant franchise bots, configurable difficulty/speed, randomized strategies and nominations, save/resume, watchlists, team views, transaction export and heuristic final squad ranking. Existing IPL and custom human-led rooms and solo practice remain intact.
- Contributor application + admin review, independent contributor permissions, private Markdown drafts, autosave, cover uploads, author profile, review feedback, publication approval, revision snapshots and notifications. Existing live content is preserved until revisions are approved. Admin account roles, tags, history CMS and moderation/analytics dashboards expanded.
- Per-article view tracking and book­marks, own-author analytics with date range, filters, sorting, category chart and export, all-author Admin analytics, public author profiles and popular contributors, WhatsApp/X/Facebook/copy sharing, canonical/OG/Twitter and structured article metadata.
- Right-side-only four-window carousel auto-rotates; original left header/buttons retained. Homepage expanded with 12 latest and 6 trending articles, published same-day events, categories and contributor profiles. Archive now 24 per page, improved filters and related articles. History CMS seeds six original + eight source-linked events; bulk CSV imports drafts for moderation.
- Migrations 0019 then 0020 required. No live Supabase changes were applied and no production dependencies added. View counts start from deployment; bot simulation progresses while at least one game participant is connected (offline games resume on read). Analytics and score assessment are estimates.
- Validation: 38 unit/regression tests, isolated PGlite integration tests for both editorial access and automatic IPL simulation; production build, TypeScript, lint verified locally. Live Supabase/Storage deployment and visual multi-device browser testing remain pending.

## Header navigation hotfix
- Restored one-line desktop branding/navigation with compact spacing, including signed-in Saved, Contributor and Admin actions. Narrow screens now have an accessible Menu disclosure rather than wrapping the navigation under the logo.
- Header hover, keyboard-focus and icon foregrounds use theme-aware tokens; sign-in keeps a contrasting white label on a darker blue background. Auth authorization remains server-side. No database migration.

## Link styling hotfix
- Removed site-wide link text decoration on hover and replaced individual text-decoration utilities in the public pages, games, calculators and admin controls with a consistent theme-aware text-action treatment. Existing keyboard focus outlines and hover feedback remain; no data/schema changes.

## History route prerendering hotfix
- The History content now awaits `connection()` inside its existing Suspense boundary before calculating today's date in IST. The heading remains prerenderable; selected-date filters and the archive retain their existing behavior. Homepage and authenticated date-based dashboards already have a request-time boundary. No migration or dependency change.
- Verified all three History views in Next.js 16.5.1 development mode against a mock Supabase API (HTTP 200, expected dates and event data, no current-time prerender error). Production build, TypeScript, lint and all 38 regression tests passed. Live Supabase and visual browser verification remain pending.

## Phase 10: Unified Guess the Player and On This Day CMS
- Both modules share the same list/filter/sort, IST added-date/time controls, selection scopes, draft/publication, classification, Trash/restore/purge, export, import preview, batch receipts, duplicate review and append-only admin activity patterns as Quiz. Admin authorization is enforced again by transactional RPCs. CSV limits remain 500 rows / 1 MB; bounded chunks and retry receipts preserve committed rows.
- Migration 0021 seeds the existing 100-player / 495-hint bank as individually manageable published Supabase clues. Duplicate identity is normalized player name + country + hint (including Trash), not player name or difficulty alone. Distinct clues for the same player and different hint levels are valid. The public game groups published clues, supports clue-level difficulty, requires three clues and four distinct choices, avoids repeated clue combinations in a round, and retains Country/Era modes and scoring. Existing JSON remains as seed provenance only.
- Historical event dates are distinct from existing added timestamps. Existing events are retained, annual 366-day published coverage and missing-date exports are available, and the old permanent-delete/import paths are removed. New metadata is prospective; legacy creator/batch IDs are unknown.
- Migration 0022 schedules daily quiz snapshots from published Quiz questions, immutable once started, category/difficulty overrides or ten manual IDs, recent-question avoidance, server-scored completion, signed-in leaderboard/streak and activity analytics. If fewer than ten automatic eligible questions exist, the challenge uses the available questions; an incomplete manual set remains unlocked. Scores/leaderboards support casual play, not anti-cheat certification. Guess analytics are signed-in client-reported aggregate telemetry, not verified competitive scores; guests can still play.
- Reorganized Admin overview with module links, quality checks and game analytics. Shared CSV tokenizer preserves Quiz CSV behavior. Apply 0021 then 0022 in Supabase after the prior migrations. No dependency or production-data changes were made in development.
- Validation: 43 unit/regression tests passed; full ordered migration chain applied in an isolated PGlite database, including CMS creation/editing, player+hint duplicate checks, publication, selection-count guards, Trash/restore/permanent deletion, batch receipt retry, calendar and access checks, scheduled daily snapshot, hidden keys, server scoring, idempotency, streak and leaderboard. TypeScript, lint and Next.js production build passed. Real Supabase rollout and visual browser testing remain pending.

## Password recovery
- Added a Forgot password link on sign-in, a public email request page, one-time Supabase PKCE recovery callback and a verified-session reset form with confirmation, password visibility and theme-aware validation. The account-existence-neutral request response and safe fixed callback origin prevent revealing registered addresses or accepting untrusted redirects.
- Reset requires a matching verified Supabase session and a 15-minute HttpOnly browser recovery marker. Successful password updates clear the recovery marker, request global Supabase sign-out and return to login. Existing login, sign-up and role enforcement remain unchanged.
- No SQL migration or new dependency. Configure the exact `/auth/recovery` redirect URL for the local/deployed origin and SMTP in Supabase; see `docs/password-recovery.md`. The default PKCE email must be opened in the browser that requested it. Real mailbox delivery and visual browser verification remain pending.
- Validation: 48 unit/regression tests, TypeScript, ESLint, production build, and real Next.js HTTP/SDK integration with a disposable mock Auth provider.

### Password recovery redirect fix
- Handle Supabase Site URL fallback codes at the homepage before rendering or session refresh. Only the verified recovery exchange can unlock the reset form; successful ordinary email confirmation returns to the homepage without a recovery marker. Invalid or consumed codes go to the reset-link error screen, and arbitrary query-string redirects are discarded.
- Validation: 49 unit/regression tests, TypeScript, ESLint, production build and real Next.js HTTP integration using the mock Supabase Auth provider, including the reported homepage fallback, direct callback, replay rejection and ordinary signup confirmation. A fresh live email in the original browser is still needed to verify the deployed Supabase configuration.
