# Editorial workspace — setup and test checklist

## Database (before deployment)
Apply **0024_editorial_workspace.sql** once in Supabase SQL Editor, then enable Supabase Cron and apply **0025_editorial_schedule_cron.sql**. The latter runs the publishing function every minute. Verify the Cron job reports successful runs. No Worker cron is required. Do not rerun the earlier schema scripts. The notification feed is administrator-only; unread state belongs to each administrator.

Scheduled publication is for unpublished drafts and uses India time. Saving as draft or manually publishing cancels the schedule. Revision history loads a prior content snapshot into the editor while preserving the current slug, status and publication date. Review before saving. History snapshots are created from this migration onward.

## Editor
Select words, click Link, enter or select a public internal/external destination, and insert. The content block picker supports tables, cricket templates, charts, FAQs, images with alternate text, captions and credits, and first-party game cards. Game cards use fixed public routes; if a writer does not insert one manually, a Quiz Arena suggestion appears after the article. Visual paragraph editing is available for basic text; advanced or fenced Markdown remains in the source editor. Full-screen, find/replace, undo/redo and Markdown are retained. Use Preview to check the results. Image upload uses the existing article-covers bucket and lists the signed-in author's own files.

The SEO calculator retains input keywords alongside the Markdown in the article record. They are omitted from the rendered article and meta keywords but are not confidential data. The dashboard recomputes the score rather than trusting a stored number. The freshness filter uses the update date and a 180-day threshold. Duplicate keyword checks are limited to the current 100-article audit window. Additional author credits are display attribution only, not additional permissions or shared analytics.

## Search Console
The Search performance tab supports read-only Google Search Console metrics, on demand, for a configured property. Enable the Search Console API in a Google Cloud project, create a service account and give its email access to the verified Search Console property. Set server-only secrets:
- GSC_PROPERTY: exact property URL including trailing slash or sc-domain:example.com.
- GSC_SERVICE_ACCOUNT_JSON: complete service account JSON, stored as a secret only (never NEXT_PUBLIC_ or committed).
If either setting is missing, the dashboard shows a configuration message. Do not paste the private key into chat or commit it. For Cloudflare, use the supported Worker secret management workflow and verify the runtime exposes them to server-only environment reads. The report shows 28 processed days, ending three days prior, the aggregate totals, and the top 30 pages; Google Search Console limits which rows may be returned.

## Acceptance checklist
- Admin and approved contributor: create an article with formatted text, linked words, inline image and each cricket block; submit a contributor article and approve it.
- Public reader: game links navigate to the appropriate module; valid embeds maintain placement; a manual game card replaces the default suggestion. Verify mobile layouts and dark/light themes.
- Two different admin accounts: contributor request and submitted article create alerts; autosaves and views do not; marking read is independent per admin.
- Schedule a draft a few minutes ahead, verify it is not publicly available early, then check the published page and admin notification after the Cron execution.
- Edit an existing article, load a prior revision, review changes before publishing; verify private preview cannot be opened by a regular user.
- Confirm homepage featured/breaking controls, related published links, SEO scores, duplicate/freshness filters, and Search Console metrics once credentials are configured.
