# Auction Chat and Quiz App download release

1. Back up the Supabase project. Run `supabase/migrations/0032_auction_chat.sql` once after previous migrations (including 0018 and 0020).
2. Verify **Authentication → Sign In / Providers → Allow anonymous sign-ins** on the exact project used by both website and mobile. This is required for guest Friendly Challenge rooms. The migration does not enable the Auth provider. Keep anti-abuse safeguards; CAPTCHA-required authentication needs compatible client integration.
3. Pull the updated website branch and redeploy using the existing Vinext Cloudflare configuration.
4. Test private manual auction: host plus approved team member; test staff moderation, 5/15/60-minute or 24-hour mute and block, indefinite restrictions, changing duration, restoration, and spectator/outsider denial.
5. Test an automatic multiplayer auction: the human lobby host manages messages; solo mode has no chat. Manual team chat remains separate.
6. Open Menu → Download Quiz App. Android and iOS controls are intentionally disabled until real distribution links exist. The APK is Android-only; use a signed iOS distribution route later.
7. Test website and app Friendly Challenge guest join, Copy Code (six characters only), mobile keyboard and share link.

Chat polls every 2.5 seconds while expanded and visible, returns the most recent 60 messages, limits messages to 250 characters and five per ten seconds per sender, and does not change game state. Only approved active room members have chat access. Mute permits reading but prevents sending; block prevents both. Auctioneer and auction-side co-auctioneers/staff can moderate participants; only the host may restrict fellow moderators. Nobody may restrict the host. All restrictions are room-specific; indefinite restrictions can be restored by an authorized moderator. Each moderation action is recorded in a protected database audit table. Chat records are removed on room deletion; configure a retention policy before mass distribution.

No new mobile database migration is required for the clipboard/keyboard change; 0032 adds website auction chat only.
