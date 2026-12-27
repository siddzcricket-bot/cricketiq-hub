# Advertising rollout

The initial Adsterra integration uses the four publisher-provided unit IDs in
`features/ads/config.ts`. Each public placement renders at most one unit, based
on its available width. Home: desktop/mobile display; article archive and
history: native horizontal/mobile display; individual article: rectangle below
the article and sharing controls. No ads on sign-in, profile, admin, contributor,
quiz/game, auction, or tournament screens.

Advertising is **off by default**. After your website/ad units are approved,
confirm with Adsterra that isolated iframe embedding retains valid impressions
and is supported. To preview or enable the reviewed integration, add this line
to the build environment (locally `.env.local`) and rebuild:

```dotenv
NEXT_PUBLIC_ADS_ENABLED=true
```

Remove it or set it to `false` and rebuild to disable all advertising. This is a
build-time setting, not an admin dashboard toggle. Do not commit .env.local.

An explicit visitor choice is required before any ad scripts load. Visitors can
withdraw consent from Privacy Policy / Advertising preferences in the footer.
The third-party scripts run in an opaque-origin sandboxed iframe, without
same-origin or parent-navigation permissions; display clicks may open a
sandboxed popup. There are no browser-to-server impression or click counts
implemented by CricketIQ. Monitor delivery in the Adsterra publisher dashboard.
Do not click your own ads or generate artificial impressions.

Before enabling on production, approve the website and all units, review
available ad-category controls (disable sensitive or unsuitable categories),
confirm the iframe approach with the provider, and manually check desktop,
mobile, consent accept/decline, navigation, ad-blocked browsers, privacy settings
and ad rendering. The provider's native ad may require a larger frame or a
different approved integration; do not remove isolation without a security
review. Reassess consent and privacy requirements before expanding to new
markets or networks. An admin-controlled placement system and audit history
would be a separate phase with a reviewed database migration.
