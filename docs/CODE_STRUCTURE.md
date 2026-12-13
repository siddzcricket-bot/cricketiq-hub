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
