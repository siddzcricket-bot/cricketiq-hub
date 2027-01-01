# Quiz Arena and mobile country quizzes — release 1.1

## Database deployment order

1. Back up the existing Supabase database if appropriate. In the Supabase SQL editor, execute only the new migration, `supabase/migrations/0027_quiz_country_tags.sql`, after migrations through 0026 have been applied. The migration is transactional; it does not delete questions, options, attempts, accounts, or histories.
2. Confirm generated country tags are populated by running:
   ```sql
   select code, count(*) from public.quiz_questions
   cross join lateral unnest(country_codes) as c(code)
   where is_published = true and deleted_at is null
   group by code order by code;
   ```
   This is an admin-only diagnostic, not part of the public UI.
3. Pull the updated website branch and run `npm run dev`. Verify country selection, available teams and admin question edits. Deploy once satisfied.
4. Update the separate mobile project to 1.1, preserving its private `.env` and app package ID. Run `npm ci`, `npm run typecheck`, `npm test`, and `npx expo start --clear`.

## Country classification

The migration adds a stored generated array of country codes. Existing and newly imported questions with explicit country/team aliases in their question text or explanation are tagged automatically. Distractor options are not inspected. A question can belong to multiple countries. Automatic tagging is approximate: a historical player-only question might lack a country name, or an explanation might mention multiple countries. Edit a question in the admin dashboard to choose automatic tags, manual tags, or no country tags. A country with no tagged published questions is shown as unavailable.

## Scope

Website: country picker, untimed Practice, timed Speed, three-life Survival, score streaks, skipping, answer review, and shareable challenge links. Existing compact article layout, hidden public article views and private analytics are preserved.

Mobile: Country Quiz, unified Practice, animated intro, vector tab icons, offline revision of already-reviewed questions, streaks, new local achievements, score sharing, existing modes and account features. Demo and offline revision results are not submitted to the live backend. Challenge links are asynchronous invitations, not synchronized multiplayer; daily challenge uses the existing shared daily round. Secure real-time multiplayer, push notifications, global competitive XP and unrestricted offline bank downloads are not included in this release.

## Verification

The local SQL integration test `tests/quiz-country.integration.mjs` uses PGlite (same optional setup as the quiz-management integration harness). It checks country word-boundary matching, multiple tags, admin override and reset, invalid country validation and non-admin rejection. Existing published content still uses the existing RLS policies. Production Supabase and device testing must happen before deployment.
