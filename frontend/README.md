# Frontend

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · TanStack Query.

```bash
cp .env.example .env.local
npm install
npm run dev          # http://localhost:3000
```

Requires the backend running on the URL set in `NEXT_PUBLIC_API_URL`.

See the [root README](../README.md) for architecture, the trust boundary, setup
of the database and backend, and the phase roadmap.

## Layout

```
src/
├── app/            Routes, layouts, global styles and design tokens
├── lib/            env, api-client (Axios/browser), server-api (fetch/SSR),
│                   query-client, query-keys, fonts, site-config, utils
├── providers/      Theme + TanStack Query composition
├── types/          Shared API envelope types
└── registry/       Component library implementations (Phase 7)
```

Design tokens live in `src/app/globals.css` under `@theme`. Dark is the
default; `.light` overrides the same variable names, so components never branch
on theme.
