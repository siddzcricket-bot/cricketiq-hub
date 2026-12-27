# CricketIQ code structure

## Responsibilities

| Location | Responsibility |
| --- | --- |
| `app/` | Next.js routes and page-level composition |
| `components/` | Shared UI and interactive components |
| `features/` | Domain calculations, validation and server actions |
| `lib/supabase/` | Database client setup |
| `supabase/migrations/` | Database schema, permissions and RPCs |
| `tests/` | Regression tests |

## Domain modules

- DLS: `features/dls/engine.ts` calculates educational resource estimates; `components/dls/dls-calculator.tsx` collects inputs.
- Tournaments: `features/tournaments/engine.ts` handles fixtures and standings. Local tournaments use browser storage; shared rooms use Supabase.
- Auctions: `app/rooms/auction-desk.tsx` renders the desk; `features/rooms/actions.ts` calls the database RPC. The IPL snapshot lives in `features/rooms/ipl-2027.json`. Monetary values in shared auction state are INR lakhs.
- Admin: `features/admin/auth.ts` centralizes access checks. Mutations live in admin server actions; bulk quiz creation uses the database RPC.
- Games: standalone game views retain local state and are separate from shared rooms.

## Maintenance conventions

Use descriptive names, consistent indentation and small focused functions. Explain business rules, units, security boundaries and non-obvious decisions rather than restating individual statements. Preserve server/client boundaries and existing route contracts. Keep UI changes separate from calculation or permission changes. Treat the database as authoritative for shared room mutations and use version checks to avoid stale writes.

## Safe readability changes

Keep formatting-only changes separate from behavioral changes. Review diffs for altered strings, JSX whitespace, expressions and SQL. Do not rewrite applied migrations for formatting alone. Run `npm run lint`, `npm run build` and relevant regression tests before merging structural changes. Test shared auctions with multiple accounts and a development Supabase instance.

## Formatting

The repository includes a Prettier configuration (two spaces, single quotes, no
semicolons, 100-character wrapping). To check the application source without
installing another project dependency, run:

```sh
npx --yes prettier@3.6.2 --check "app/**/*.{ts,tsx,css}" "components/**/*.{ts,tsx}" "features/**/*.ts" "lib/**/*.ts" "types/**/*.ts" "tests/**/*.{ts,mjs}" proxy.ts next.config.ts eslint.config.mjs
```

Replace `--check` with `--write` to format the same files. Keep generated output,
large data snapshots and historical migrations out of formatting passes.

## Performance conventions

- Share home-page article queries within the same React server render, not across
  users. Never cache authenticated or administrative data in a public cache.
- Aggregate quiz counts by category, era and difficulty before passing them to
  the client. The public count is still derived from published questions.
- Keep auction clock updates lightweight. Derive player-pool and team ranking
  views only from their relevant state; the clock does not change these views.
- Index teams by ID before calculating standings. Keep cricket rules and the
  treatment of all-out innings in the calculation engine, not presentation code.
- Do not replace server-side role checks or data validation with client checks.
  Phone formatting is a convenience; the server validates the selected country
  and number independently.
