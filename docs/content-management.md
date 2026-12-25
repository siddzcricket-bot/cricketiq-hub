# Content management rollout and QA

## Deployment
1. Back up the production Supabase database and ensure migrations 0001–0020 already used by this application are applied.
2. Run `supabase/migrations/0021_content_management.sql` as one complete SQL Editor query.
3. Run `supabase/migrations/0022_daily_and_game_analytics.sql` as a second complete query.
4. Pull the feature branch and restart Next.js. No package changes or seed script is required.
5. As an administrator, open /admin/guess and /admin/history; confirm 100 original Guess players and 495 clues and the existing history events. Legacy history timestamps are retained; legacy creator/import batch data cannot be reconstructed.

## Import
Download the module-specific CSV template. Guess CSV uses one row per hint, with player_name, country, era, role, difficulty, hint, optional explanation and source_url. History CSV uses event_date, title, description, category, optional image_url and source_url. Publication is chosen in the import UI, not copied from the CSV field. Up to 500 rows and 1 MB per CSV; split larger sets.
- Guess identity: normalized player name + country + hint text. Same person with two different hints is valid, even at different difficulties; the same text with a different difficulty is still duplicate. Normalize case and whitespace; punctuation-only candidates appear in duplicate review.
- History identity: historical date + normalized title. Multiple distinct events on one date are valid.
- Trash still reserves the duplicate identity; restore or permanently delete the old record rather than accidentally reimporting.
- A completed import records one durable receipt per row. Pause/resume works in the current page session; interrupted sessions remain in batch history. Import errors are downloadable.
- Add and edit individual clues from the list or select a player to see all of their hints. A published player needs three distinct published clues in the same era to be playable.

## Smoke tests
- Admin: upload duplicate and invalid rows; confirm preview, issue download and batch receipts. Filter by exact added date/times in IST, choose all matching rows, unpublish and restore, verify wrong expected counts are rejected. Trash/purge a disposable test record and check public routes.
- Guest: public history archive and same-day event; Guest Guess filters by country or era, mixed/selected hint level, four distinct answers, different clue combinations. No admin routes or private import data should be accessible.
- Daily: schedule future automatic or manual set, start same-day challenge on two accounts, verify question order is stable and answers hidden until submission. The first play locks the snapshot. Signed-in scores are server calculated, one completion per date, and contribute to leaderboard/streak; guests can play without ranking.
- Analytics: filter IST date ranges, verify existing saved quiz attempts and new Daily/Guess data. Guess statistics are unverified browser telemetry for signed-in participants and begin only after rollout.
- Run `node --experimental-strip-types --test tests/*.test.ts`, `npm run lint`, `npx tsc --noEmit`, `npm run build`. Optional in-memory DB test: install PGlite with `npm install --no-save --package-lock=false @electric-sql/pglite`, then run `node tests/content-management.integration.mjs`.
