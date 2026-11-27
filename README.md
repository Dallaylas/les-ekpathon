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

## Mobile web app

The app is built phone-first and installs to the home screen as a PWA (full screen, its own icon, no browser bar).

- **Name, colors, icon letter:** [`lib/app-config.ts`](lib/app-config.ts). The manifest, icons and browser theme all read from it.
- **Bottom tabs:** [`components/bottom-nav.tsx`](components/bottom-nav.tsx). Keep it to 3–5 tabs.
- **Real logo:** drop PNGs in `public/` and point the `icons` in [`app/manifest.ts`](app/manifest.ts) at them, replacing the generated placeholder in [`lib/app-icon.tsx`](lib/app-icon.tsx).
- **Offline:** [`public/sw.js`](public/sw.js) shows `/offline` when there's no network. It does not cache pages or data. The service worker only registers in production builds.

**Testing on a phone:** installing requires HTTPS. Run `npm run build && npm start` and deploy (e.g. Vercel), or use `next dev --experimental-https`. In Chrome DevTools, *Application → Manifest* shows whether the app is installable.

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
