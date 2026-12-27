# CricketIQ SEO and editorial release

## Deployment

Keep the existing Vinext/Cloudflare configuration and existing KV namespace. Do not overwrite local deployment files. Before building, configure the public variables in your ignored `.env.local`:

- NEXT_PUBLIC_SITE_URL=https://cricketiq-hub.crickethub.workers.dev (replace with the actual canonical domain after migration)
- NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=Google's verification meta content (optional)
- NEXT_PUBLIC_GA_MEASUREMENT_ID=G-... (optional; use the real measurement ID)
- NEXT_PUBLIC_ADSENSE_PUBLISHER_ID=ca-pub-... (optional; use only your real publisher ID)
- NEXT_PUBLIC_SUPPORT_EMAIL=your official published contact email (optional)

Do not commit .env.local. No new Supabase migrations are required. Build and deploy using the existing `npm run deploy:vinext` command. Confirm the deployed domain and public variables. The optional Google publisher ID enables publisher verification metadata and the Google ads.txt record only; it does not load advertising.

## Search Console

Add a URL-prefix property for the canonical site. Complete HTML-tag verification using the variable above. Submit /sitemap.xml and inspect representative articles, category pages and calculator pages. Check indexing and search performance in Search Console; no OAuth integration or live external performance import is configured. Search rankings and AdSense approval are not guaranteed. The admin SEO tab provides catalog-based suggestions, not an external web crawler.

Google Analytics is disabled until a visitor explicitly enables it in Privacy Policy. Configure GA4 to disable enhanced-measurement automatic history/page-view events and review collection settings before enabling the measurement ID. The application sends explicit public-path page views (no query parameters or account IDs). Review privacy and terms before publishing; update the support address.

## Editorial

Both editors allow formatting selected text and inserting social posts at the cursor. Paste a public X, Facebook or Instagram post/reel URL or provider-generated HTML snippet. The general Embed control also accepts supported YouTube, Vimeo, Flourish, Datawrapper and publicly published Google document iframe sources. Only the validated post URL is stored as a standalone [[embed:URL]] marker. Arbitrary scripts, iframe attributes, unknown providers and private/local URLs are not executed or rendered. The source is validated again when displaying an article. Visitors choose whether to load the external widget and can open the original if unavailable. Private, deleted, restricted or non-embeddable posts may not display. Existing articles are unchanged. Both editors offer an SEO score calculator with a focus keyword and an optional exact phrase. The score uses weighted editorial checks, not Google ranking data; the keywords are transient and are not saved in Supabase or published as meta tags.

## Verification

Run TypeScript, lint, the targeted tests and production build. Check /robots.txt, /sitemap.xml, /calculators/net-run-rate, /admin/seo, and draft/preview a post in both editor roles. Test on desktop and mobile. Monitor Cloudflare Worker CPU and memory in production; anonymous sessions skip unnecessary proxy refresh, but this is not a measured guarantee against error 1102.
