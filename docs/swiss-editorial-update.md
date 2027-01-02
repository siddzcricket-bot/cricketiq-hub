# Swiss Editorial website refresh

The website keeps its prior routes, game engines, existing login and authorization logic. It now uses a charcoal editorial shell, solid navigation surfaces, Barlow Condensed display type (SIL OFL license included), and electric-lime active tabs. Body text remains a system sans-serif. Light/AMOLED preferences remain supported.

## Homepage
- One lead article (a true 16:9 cover when supplied, otherwise intentional text-only design), latest published headlines with India-local timestamps, category tabs from the actual article catalog, trending filter, and a responsive story grid.
- Score ticker and sidebar use the existing anonymous Supabase public tournament policy and explicitly select public tournament rooms only. They expose only recorded results, scheduled fixtures and standings computed by the existing engine. There is no official professional live-score feed, in-progress match status, or fabricated data. The snapshot refreshes on navigation/reload, not polling.
- No esports or reviews tabs are invented; category tabs reflect actual publishing categories. No public article analytics are sent to the new client grid.
- Game links, personalization, history and popular contributors remain available.
- Global search offers local section suggestions and submitted-search history, then uses the existing published article search; there is no new per-keystroke database request. Clear searches from the dialog or the local-activity profile control.
- Article controls offer reading progress, text size, reading mode and a table of contents for articles with at least three rendered headings where the author has not inserted their own contents block.

The new public tournament query uses existing columns, RLS and the existing standings engine; no SQL migration or environment variable is needed. No new dependency, mobile-app change or production deployment.
