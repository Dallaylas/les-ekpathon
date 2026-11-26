# Les (Ekpathon)

> _Project description placeholder: one paragraph on what we're building, who it's for, and the problem it solves._

## Stack

- **Next.js** (TypeScript, App Router)
- **Supabase** (Postgres, auth, storage)

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   Then fill in the values in `.env` (see comments in `.env.example` for where to find each one). Never commit `.env`.
3. **Run the dev server**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000.

## Project structure

The Next.js app lives at the repo root so the framework works without extra config. Each area of work has a folder with notes and docs; code goes where Next.js expects it.

| Area | Docs folder | Where the code lives |
| --- | --- | --- |
| Frontend | [`frontend/`](frontend/) | `app/` (pages, layouts), `components/`, styles |
| Backend | [`backend/`](backend/) | `app/api/` (route handlers), `lib/` (server logic, integrations) |
| Database | [`database/`](database/) | `supabase/` (migrations, schema, RLS policies) |
| Design | [`design/`](design/) | Docs only: Figma links, copy, user flows |

## Team

| Area | Owner | Responsibilities |
| --- | --- | --- |
| Frontend | _TBD_ | Pages, components, styling |
| Backend | _TBD_ | Server logic, API routes, integrations |
| Database | _TBD_ | Supabase schema, migrations, access rules |
| Design | _TBD_ | Figma links, copy, user flows |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch and pull request workflow.
