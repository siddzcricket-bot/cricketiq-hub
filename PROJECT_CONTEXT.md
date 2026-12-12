# CricketIQ Context

## Product
CricketIQ — "THE SMARTER SIDE OF CRICKET". Stories. Quizzes. Analytics. Cricket Tools.
Repo/project slug: `cricketiq-hub`

## Decisions
- Build and test locally first; hosting is deferred until the site works.
- Framework: Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide React.
- Database and auth: Supabase (PostgreSQL, Auth, Storage). Local vs cloud Supabase decided in Phase 3.
- Articles stored as Markdown in the database. Quiz questions stored in the database.
- DLS engine kept separate from the UI. Results labelled "Educational estimate — not an official DLS calculation" unless an authorised source is used.
- Admin access checked on the server, plus database Row Level Security.

## Versions (local machine)
- Windows 11 (assumed), Node.js v26.15.0, npm 11.21.3, Git 2.56.1
- create-next-app@16.5.1

## Folder structure
app/ (routes), components/ (UI), features/ (articles, quiz, dls, admin logic),
lib/ (supabase, auth, validation), types/, tests/, docs/, supabase/migrations/

## Completed features
- Default Next.js page only (branding not yet applied)

## Pending
- Phase 2 onward (see PROJECT_PROGRESS.md)