# CricketIQ Quiz v2.0 — database and client upgrade

The website and Android app use the same Supabase project. Do not create a second database or expose the service-role key. Keep the original Android package ID and EAS project/signing credentials.

## Database (one-time, in ascending order)

Back up your project first. In Supabase SQL Editor, check:
```sql
select to_regprocedure('public.mobile_quiz_round(jsonb,integer)') as mobile_v1,
       to_regprocedure('public.mobile_friend_short_create()') as short_codes,
       to_regprocedure('public.friend_lobby_create(jsonb)') as lobby,
       to_regprocedure('public.friend_chat_send(text,text,text)') as chat_v2;
```
Apply missing migrations in order: 0027_quiz_country_tags.sql, 0028_mobile_launch.sql, 0029_friend_codes.sql, 0030_friend_lobby.sql, 0031_quiz_v2.sql. Do not rerun applied migrations. If you previously applied 0029 and patched gen_random_bytes, leave it alone; 0031 repairs the short-code function again without destroying data. A failed SQL transaction must be fixed before retrying.

Enable anonymous sign-ins in Supabase Authentication settings (providers / anonymous sign-ins). Registered accounts can still use email/password. Guests gain a private server identity only when creating/joining an online room; offline players need no registration. If public launch uses CAPTCHA or authentication abuse controls, configure and test them before enabling guest rooms, because the current clients do not implement a CAPTCHA challenge.

Room members must have active profiles. Guest display names are not email addresses; daily/standard ranked attempts do not accept anonymous identities as registered players. Room snapshots are server-scored, membership-gated, and contain a three-second start delay. Chat is limited to 250 characters, latest 50 messages per response and five messages per ten seconds per member; private rooms have a maximum of 12 members and seven-day expiry. Chat reports appear at /admin/mobile-support, where administrators can mark them reviewed. Set a retention/cleanup policy for old rooms, messages and anonymous accounts before public launch.

## Website

Pull feature/calculators-footer. Both website branches should have the same commit. Deploy via your established Vinext Cloudflare workflow from the existing local project after backing up uncommitted Cloudflare configuration. This change does not alter deployment bindings. Visit /games/friends to create or join a room. The same six-character code works in the app and website.

## Android

The mobile source is a separate project. Preserve your existing .env and EAS project ID/credentials. Use the same public Supabase URL and publishable key. The package is com.cricketiq.quiz and versionCode is 4. If your already uploaded Android build has a higher code, increment it before building.

For dev:
```powershell
npm ci
npm run typecheck
npm test
npx expo start --clear
```
For a signed test APK, use the existing Expo account and EAS project:
```powershell
npx eas-cli@latest env:list --environment preview
npx eas-cli@latest build --platform android --profile preview
```
The preview EAS environment must contain EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and EXPO_PUBLIC_SITE_URL. Never put service-role credentials into the mobile app.

## Test checklist (before distributing)
1. On phone A, start as guest, edit nickname, create a room with five random questions. Verify room code and waiting state. Phone B or a web browser joins with the same six characters.
2. Check chat/reactions, host mute/unmute/remove, and report message. Confirm the administrator sees the report. Host starts; both clients see the same questions after countdown. Finish both, check standings, offer rematch and join it.
3. Test a registered account, standard quiz score sync, daily leaderboard and sign out. Guest private scores do not enter public rankings.
4. In Games, choose Guess the Player and the supplied country/era/difficulty; verify four distinct options, clues, daily round and explanation. Published website hints are the source, not a second question bank.
5. Download each supported solo mode, switch the phone into airplane mode, play through the set, review results and restart the app. Verify XP/missions/history are stored locally and offline results are not uploaded. Refresh and remove a pack online.
6. Check light/dark themes, small screens, large fonts, profile tabs, edited nickname, vibration and reduced motion. Test account editing/security via website and production privacy disclosures.

## Verification and remaining work
Local TypeScript checks, 14 mobile unit tests, the PGlite v2 integration test and Android JS/Hermes export passed. The v2 integration test covers shared snapshots, guest names and rank exclusion, guessing, room start/finish, messages, moderation, reports and rematch. The Android export is not a signed APK. No live Supabase or physical device QA was performed.

Friend rooms are casual untimed competitions, with polling approximately every 1.5–2.5 seconds rather than broadcast WebSockets; questions are not synchronized one-by-one. No voice chat, timed multiplayer enforcement, push notifications, sound effects, cloud XP, guest-to-account progress merge, automated chat moderation or image-based score sharing is included. Scores can be shared as text. Offline answer keys are deliberately available on-device and offline/assisted progression is local; do not use these modes for prize/competitive rankings. Guest name filters and full live moderation should be strengthened before public release.

## Friendly Challenge guest troubleshooting (UI update)

The public name is Friendly Challenge; existing six-character room codes and /games/friends links continue to work. Both clients create an anonymous Supabase session only when a signed-out visitor joins or creates a private room. In the production Supabase dashboard, enable anonymous sign-ins under Authentication → Sign In / Providers, then retry from an incognito browser. The updated clients distinguish disabled anonymous auth, verification failure, rate limiting, and network errors. If guest creation still fails, inspect Authentication logs. Do not bypass RLS, use service-role credentials on clients, or disable anti-abuse safeguards. No new SQL is required if migration 0031 is applied; verification-required guest flows need a compatible CAPTCHA implementation.
