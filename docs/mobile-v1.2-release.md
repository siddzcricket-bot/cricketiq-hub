# CricketIQ Quiz v1.2 — deployment and launch
Mobile source is distributed separately; the website stays in its existing repository.

## 1. Shared backend and website
- Confirm the staging database has the previous quiz, daily, guess and country-tag migrations (through 0027).
- Back up the database. Apply **0028_mobile_launch.sql** once in staging, then in production after verification. Do not run the entire migration history again. The transaction adds new tables and RPCs without replacing existing quiz rows.
- In staging: publish representative questions for every pack, confirm country tags, create two normal test accounts and one admin, verify same friend challenge and comparison, and test account deletion with disposable accounts including authored articles, room membership and hosted rooms. Review database/storage and user-generated content retention as part of processing requests. Account deletion requests are manual, not automatic.
- Deploy the website with the existing Cloudflare/Vinext configuration; keep local deployment configuration and credentials private. Verify /account-deletion (public URL), /admin/mobile-support (admin only), /privacy-policy and the article/quiz regression checks.
- Check admin support queue regularly, resolve reports after reviewing the original questions, and complete account deletion requests promptly. Do not use production admin accounts as deletion test subjects.
- The new app reads newly published questions from Supabase on each new online round; friend and daily snapshots deliberately stay fixed. Offline packs are snapshots until downloaded again. Pack classification uses question/category keywords and era metadata; review coverage and correctness in the admin question bank before launch.

## 2. Android testing and production
Use the separate mobile ZIP. Copy .env.example to .env and enter the existing website Supabase URL and publishable key only. Run npm ci, npm run typecheck, npm test, npx expo start --clear. Test Android with a compatible Expo Go version or EAS preview APK. No secrets may be in the mobile bundle.
Create an Expo account, link the Expo project, set public build environment values, build preview APK and test on multiple phones. For Play Store, build a signed production Android App Bundle (AAB), not an APK. See the mobile release checklist.

## 3. Verification and boundaries
The friend mode is asynchronous and casual; it has server-calculated scores, not matchmaking, verified timing or strong anti-cheat. Only the existing daily challenge is on the public leaderboard. Offline downloads intentionally contain answer keys; do not introduce real-money or prize competitions using this architecture. XP, bookmarks, quiz accuracy and puzzle progress are device-local. Live content depends on the existing question and hint bank; themed packs are filtered, not a newly authored question bank. The sample puzzle is for demo only. The mobile app is not yet a signed APK/AAB and has not been submitted to a store.

Database integration test: install PGlite locally without changing project dependencies if necessary (npm install --no-save --package-lock=false @electric-sql/pglite), then node tests/mobile-launch.integration.mjs. The test uses a temporary embedded database with selected schema migrations, not live Supabase; verify full production schema, external storage, authentication and real phones before store publication.
