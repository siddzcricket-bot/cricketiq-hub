# CricketIQ Context

## Product
CricketIQ — "THE SMARTER SIDE OF CRICKET". Stories. Quizzes. Analytics. Cricket Tools.
Repo/project slug: `cricketiq-hub`

## Decisions
- Build and test locally first; hosting is deferred until the site works.
- Framework: Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide React.
- Database and auth: Supabase (PostgreSQL, Auth, Storage). Local vs cloud Supabase decided in Phase 3.
- Articles stored as Markdown in the database. Quiz questions stored in the database.
- DLS engine kept separate from the UI. Results labelled "Educational estimate — not an official DLS calculation" unless an authorised source is used.
- Admin access checked on the server, plus database Row Level Security.

## Versions (local machine)
- Windows 11 (assumed), Node.js v26.15.0, npm 11.21.3, Git 2.56.1
- create-next-app@16.5.1

## Folder structure
app/ (routes), components/ (UI), features/ (articles, quiz, dls, admin logic),
lib/ (supabase, auth, validation), types/, tests/, docs/, supabase/migrations/

## Completed features
- Branded homepage, articles archive/detail, authentication and Quiz Arena implemented.
- DLS calculator implemented on feature/dls-calculator (draft PR #1); validation pending.

## Pending
- Phase 7 admin dashboard; Phase 6 verification; launch checks.

## Auth and security (Phase 3)
- Keys: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` (never commit). Never use the service_role key in the project.
- Server Supabase client: `lib/supabase/server.ts`. Session refresh: `proxy.ts`.
- Auth actions: `features/auth/actions.ts` (signUp, signIn, signOut run on the server).
- Roles: `profiles.role` ('user' or 'admin'). Helper `public.is_admin()` is used by all admin RLS policies. Normal users cannot change their own role (trigger `protect_profile_fields_trigger`).
- New accounts get a profile automatically (trigger `on_auth_user_created`).
- Quiz answers are stored in `quiz_answer_keys` (not readable by players). Check answers through the `check_answer(question_id, option_id)` function.

## Database tables
profiles, article_categories, articles, tags, article_tags,
quiz_categories, quiz_questions, quiz_options, quiz_answer_keys,
quiz_attempts, quiz_answers, user_achievements.
Demo rows have `is_demo = true` so they can be removed before launch.

- Every new table needs explicit `grant` statements (anon for public read, authenticated for signed-in access). RLS alone is not enough. See migration 0004.

## Articles (Phase 4)
- Queries: `features/articles/queries.ts`, `detail-queries.ts`. Filters and URL logic: `features/articles/filters.ts`.
- Public reads use `lib/supabase/public.ts` (no cookies). Pages that read the database must wrap the data part in <Suspense>.
- Still to do: sitemap, robots.txt, article images (Phase 7 uploads), public author names.

## DLS (Phase 6)
- Route app/dls/page.tsx; UI components/dls/dls-calculator.tsx; pure engine features/dls/engine.ts.
- Historical Standard Edition estimate, ball interpolation, configurable G50 245, multiple interruptions, target/par/run rate. No database or dependencies added.
- Nine regression tests in tests/dls-engine.test.ts; run node --test tests/dls-engine.test.ts. TypeScript explicit extension imports enabled.
- Resource table verification, lint, build and browser tests pending. Do not claim official DLS accuracy. Draft PR #1 remains unmerged.

## Admin (Phase 7)
- Start with protected /admin overview, then article management, quiz management and validated bulk import. Use authenticated server client and existing RLS; never expose answer keys to ordinary users.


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


## Quiz Admin (Phase 7.3)
- Quiz list follows the Article Admin pattern. URL/filter helpers: features/admin/quiz-list-params.ts; paginated queries and counts: features/admin/quiz-list.ts; protected saves and publication: features/admin/quiz-actions.ts.
- Bulk publication uses a single filtered database UPDATE (not a client-side loop or the current page only); selected and all-matching scopes are explicit, and the server verifies admin access and request inputs.
- Migration 0016_admin_quiz_lists.sql adds admin_quiz_category_counts and admin_update_quiz using caller permissions and existing admin RLS. Apply it before deployment; no service-role key required. The existing 0010 creation RPC and CSV import are retained.
- Unpublishing preserves questions and saved answers. Permanent deletion is deliberately not exposed in this workflow because deleting a question cascades to its saved quiz answers.

## Bulk import (Phase 7.4)
- /admin/quiz/import reads live category IDs after requireAdmin. UI components: quiz-import-reference.tsx, quiz-import-preview.tsx and the route's import-form.tsx.
- Shared CSV normalization/validation and request batching are in features/admin/quiz-import-validation.ts. Uploads allow 20,000 rows / 25 MB per CSV, with bounded per-request size and per-row validation messages. CSV UTF-8 only; blank optional fields retain their existing defaults.
- Protected features/admin/import-quiz.ts still uses the existing admin_create_quiz RPC. Duplicate questions already in Supabase are checked during insertion, not claimed to be prevalidated by the browser. The server receives only small batches, and publication mode is selected explicitly.
- Imports can pause/resume within the current browser session; completed rows remain saved. Unconfirmed network-interrupted batches can be retried with existing duplicate checks. Do not assume a full file is a single database transaction.

## Quiz management (Phase 7.5)
- Before deploying the new quiz admin, apply the entire migration `0017_quiz_management.sql` after 0016. It extends the existing Supabase question table; it does not reset or seed the question bank. The existing `created_at` is retained and immutable, while added date/time are presented separately in IST.
- `features/admin/quiz-list-params.ts` is the shared list/filter contract, `quiz-dates.ts` handles date ranges, and `quiz-actions.ts` calls a single admin-only transactional management RPC with explicit selection scope and expected count. Trash is reversible and forces unpublished status; restoring produces drafts. Permanent deletion requires Trash and protects any question referenced by saved quiz answers (including at the foreign-key level).
- `quiz_import_batches` and `quiz_import_rows` store the import source, admin, progress, issue report and idempotent per-line receipts. The database performs bounded chunks using the existing atomic question creation RPC. Resume is supported within the same browser session; an interrupted session can be stopped from Import History. Older imports have no batch identity and remain filterable by existing creation dates.
- New protected admin routes: /admin/quiz/history, /admin/quiz/duplicates, /admin/quiz/activity; /admin/quiz?view=trash is the Trash view, /admin/quiz/export is the CSV response route, and /admin/quiz/history/issues exports stored row issues.
- Duplicate review is advisory: scans at most 30,000 active questions per run and returns up to 300 exact, normalised and token-similar pairs. No auto-delete. Export includes the existing import columns and answers, only for admins. Activity tracks successful application management operations from migration onwards; it is not retroactive or a general database audit.
- No new application dependency or API key. All admin mutation RPCs verify the admin role; tracking tables use read-only admin RLS. Existing quiz attempt rows remain intact; an in-progress public attempt may be affected if an admin removes/unpublishes one of its questions before submission.

## Delegated multiplayer auction platform (Phase 8)
- Apply migration `0018_auction_platform.sql` after 0017. The same server-side permission system and bidding desk are used by IPL 2027 and Custom Mock Auction. IPL retains its checked-in player pool, remaining franchise purses, minimum squad 18, maximum squad 25, overseas cap 8 and lakh-based price rules. Existing custom rooms retain their previous limits; new custom rooms can disable overseas classification completely, allow unlimited overseas players, enforce a cap or require local-only players.
- Room routes under `app/rooms/` are split into the room connection/lobby, auction desk and tournament desk. Auction presentation and setup are separated in `components/auction/`; shared validation, permission types, CSV parsing and formatting live in `features/rooms/auction.ts`; protected server RPC actions in `features/rooms/actions.ts`.
- Explicit room-scoped permissions cover the auctioneer's team and franchise staff. Grant shares a right, transfer removes it from the sender, revoke removes it from the recipient, and reclaim returns a previously transferred right from its original recipient. A recipient must not already have a transferred right. Owners and head coaches can delegate only their team's rights; auctioneer staff can delegate only auction-side rights they hold. The original host retains emergency recovery. The database enforces authorization, invariants and optimistic version checking on every mutation.
- Invitations support public/private access, expiration, approval and role assignment. Public viewers can see auction results and team squads but not team strategy. Private team workspaces have independent versions and team-only RLS for watchlists, target prices, suggestions, chat, allocations and lineups. Activity tracks room mutations; templates belong to their creator.
- Realtime subscriptions refresh snapshots; 2.5-second polling remains a fallback. Deadlines are server timestamps, default 120 seconds with reset after a bid and 30/15/5-second alerts. If every client disconnects, expired lots settle on the next authorized room read (no background timer worker). A schedule is informational; the host starts the room. Optional warning sounds are generated locally. CSV examples open in Excel; imports are UTF-8 CSV, not native XLSX.
- Shared hover/focus/pressed/disabled styling, reduced-motion support and in-page admin confirmations preserve existing routes and action names. No new production dependencies, AI or paid API. Authentication accepts only safe local room return paths.
- Testing: `node --experimental-strip-types --test tests/*.test.ts`. Optional isolated SQL integration: install PGlite locally with `npm install --no-save --package-lock=false @electric-sql/pglite`, then `node tests/auction-platform.integration.mjs`. This creates a temporary in-memory database with stub Auth; it does not connect to production. Live Supabase and multi-device browser verification still required.

## Phase 9: Editorial platform and automatic IPL game
- Apply `0019_editorial_platform.sql` and `0020_automatic_ipl_game.sql` in order, after 0018. No production credentials or new package dependencies are needed. The automatic game preset is a checked-in SQL snapshot of the same JSON pool and retentions used by the live IPL 2027 mode; if that preset changes, update both through a migration.
- Contributor entitlement lives in `contributor_access`, independently of `profiles.role` and auction room permissions. Users request access and administrators approve, reject or suspend it. Admin role assignment cannot approve a user with no application. Public identity is separately opt-in via `author_profiles`; emails and the private account profile are never used as an author byline. Approved users and Admin may create article revisions. `article_submissions` holds a private versioned document; SQL review RPC atomically publishes to `articles` and tags and preserves an existing live revision until a new version is approved. Notifications and revision snapshots are stored in protected tables. Direct Admin changes also generate audit entries.
- `/contributor`, `/contributor/editor`, `/contributor/analytics`, `/admin/contributors`, `/admin/analytics`, `/admin/users`, `/admin/tags`, `/admin/history`, `/authors/[id]` and `/bookmarks` separate responsibilities. Drafts are locally recoverable before initial save; saved drafts autosave with optimistic version checks. Cover image upload works through the Supabase `article-covers` bucket when Storage is present; only approved contributors can upload JPEG/PNG/WebP up to 5 MB to their own directory. Cover URLs are public media, even before an article is approved.
- Article views are recorded from visible article pages after a short delay, with a random reader cookie or pseudonymous signed-in identifier and one count per article per 30-minute bucket. Known bot user agents and same-page refreshes are filtered; this is approximate analytics, not fraud-proof tracking. Private raw events never appear in public queries. Trending uses recent seven-day counts and falls back to the latest published articles; analytics use IST date ranges, approximate distinct reader keys, category/period totals and CSV export. Historic views before this migration cannot be recovered.
- The homepage retains its left hero panel; only the right panel rotates across four cards (latest, history, trending, game). Below it are expanded trending/latest, same-day history, category and contributor sections. The archive uses 24-row pagination, author, category, format, dates, search and views sorting. Canonical URLs, article JSON-LD, Open Graph/Twitter media and share controls use `NEXT_PUBLIC_SITE_URL`.
- The history CMS preserves six original events and adds eight sourced entries with links to ICC reports. The public page shows all published entries for a selected month/day; the bank is curated, not an exhaustive cricket history feed. Admin can edit, filter, publish, unpublish, delete and bulk import up to 500 CSV rows as drafts.
- `/games/auction/automatic` is independent of the human-led room. One signed-in human per franchise; multiple humans can join a code before game start, remaining franchises are bots. Solo/multiplayer share the server-authoritative simulation; per-game random strategies, per-lot caps, randomized player order within sets, 20-second default with 8-second accelerated mode, passing, end-only recall, private watchlist, team squads and heuristic rankings. The database row lock serializes bids and settlements, and clients poll snapshots with version-based unchanged responses. A save/resume game advances on active room reads; when all clients disconnect, it does not continue in the background. An expired lot settles on reconnect.
- Optional integration tests: `node tests/editorial-automatic.integration.mjs` using PGlite (see Phase 8 install command). Tests use an isolated in-memory database, not the live Supabase project.
