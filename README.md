# Harsh Kumar Singh — Portfolio & Component Library

A personal developer portfolio with a content management backend, a published
React component library, and live GitHub and Spotify activity.

> **Status: Phase 1 of 10 complete.** The frontend and backend are initialized,
> configured, and verified. The designed homepage, database schema, admin
> dashboard, blog CMS, component registry and integrations land in later
> phases. See [Roadmap](#roadmap).

---

## Architecture

```
New Portfolio/
├── frontend/          Next.js 16 · App Router · TypeScript · Tailwind v4   → :3000
├── backend/           Express 5 · TypeScript · Prisma 7 · PostgreSQL       → :4000
├── docker-compose.yml Local PostgreSQL for development only
└── README.md
```

The two applications are **independent npm packages**. There is no workspace
root, no shared `node_modules`, and no cross-imports. Each installs, runs,
tests and deploys on its own — the frontend to a static/edge host such as
Vercel, the backend to any Node host. Their only coupling is HTTP over a URL
supplied by `NEXT_PUBLIC_API_URL`.

### Trust boundary

Every credential lives in `backend/.env` and is read only by the backend:

| Secret                        | Used for                                  |
| ----------------------------- | ----------------------------------------- |
| `DATABASE_URL`                | Prisma / PostgreSQL                       |
| `JWT_SECRET`                  | Signing admin session cookies             |
| `GITHUB_TOKEN`                | GitHub REST + GraphQL calls               |
| `SPOTIFY_CLIENT_SECRET`       | Spotify token exchange                    |
| Spotify refresh token         | Stored in the database, never in `.env`   |

The frontend holds no secrets. GitHub and Spotify are **proxied** through
backend services with server-side caching, so the browser only ever receives
sanitized JSON and the upstream rate limit is shared across all visitors rather
than consumed per-visitor.

### Data flow

Server Components fetch from the backend for first paint and SEO
(`src/lib/server-api.ts`, native `fetch` so Next.js caching applies). TanStack
Query owns interactive and live state — Spotify polling, admin mutations,
component search — through `src/lib/api-client.ts` (Axios, `withCredentials`
for the admin cookie). Both paths unwrap the same response envelope and throw
the same `ApiError`, so UI error states never branch on transport details.

### Component library safety

The database stores component **metadata only**: slug, category, description,
dependencies, a `registryRef` string and publication status. Implementations
live in version-controlled `frontend/src/registry/`. A resolver maps
`registryRef` to a component from a static allowlist — nothing from the
database is ever evaluated as code. Adding a component is a normal development
commit; publishing it is an admin toggle.

---

## Prerequisites

- **Node.js ≥ 20.9** (developed on 24.18)
- **PostgreSQL 14+** — or Docker, see below
- **npm 10+**

---

## Setup

### 1. Database

With Docker:

```bash
docker compose up -d
```

This starts PostgreSQL 18 on `localhost:5432` with database
`harsh_portfolio`, user/password `postgres`/`postgres`, persisted to a named
volume. `docker compose down` stops it and keeps the data; `docker compose
down -v` deletes it.

Using your own PostgreSQL instead: create a database and update
`DATABASE_URL` in `backend/.env`.

### 2. Backend

```bash
cd backend
cp .env.example .env        # then edit it — see the notes below
npm install
npm run db:generate         # generate the Prisma client
npm run db:migrate          # apply migrations
npm run db:seed             # create the first admin account
npm run dev                 # http://localhost:4000
```

`.env` values that need attention before first run:

- **`JWT_SECRET`** — must be at least 32 characters. Generate one with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  ```
- **`DATABASE_URL`** — must point at a reachable PostgreSQL instance. The
  server refuses to start otherwise, by design.
- **`ADMIN_EMAIL` / `ADMIN_PASSWORD`** — used once by `npm run db:seed` to
  create the dashboard login.
- **GitHub and Spotify credentials** — optional. Leave blank and the API stays
  up, reporting `NOT_CONFIGURED` for those endpoints while the homepage renders
  a fallback for those sections.

Check it came up:

```bash
curl http://localhost:4000/api/health
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev                 # http://localhost:3000
```

The only required value is `NEXT_PUBLIC_API_URL`, pointing at the backend.

---

## Scripts

Both applications expose the same verbs.

| Command             | Frontend                       | Backend                              |
| ------------------- | ------------------------------ | ------------------------------------ |
| `npm run dev`       | Next dev server on :3000        | `tsx watch` on :4000                 |
| `npm run build`     | `next build`                    | `tsc` → `dist/` + alias rewriting    |
| `npm start`         | `next start`                    | `node dist/server.js`                |
| `npm run typecheck` | `tsc --noEmit`                  | `tsc --noEmit`                       |
| `npm run lint`      | ESLint (next config)            | ESLint (type-aware)                  |
| `npm run format`    | Prettier                        | Prettier                             |

Backend database commands:

| Command               | Effect                                            |
| --------------------- | ------------------------------------------------- |
| `npm run db:generate` | Regenerate the Prisma client into `src/generated/` |
| `npm run db:migrate`  | Create and apply a migration (development)        |
| `npm run db:deploy`   | Apply pending migrations (production)             |
| `npm run db:seed`     | Create the initial admin account (idempotent)     |
| `npm run db:studio`   | Open Prisma Studio                                |
| `npm run db:reset`    | **Drops and recreates the database**              |

---

## Notable configuration decisions

**Prisma 7 driver adapters.** Prisma 7 removed `url` from `schema.prisma`. The
CLI reads the connection string from `prisma.config.ts`; the runtime client
connects through the `pg` driver adapter configured in `src/lib/prisma.ts`.
The client generates as TypeScript into `src/generated/prisma/` (gitignored —
run `npm run db:generate` after cloning).

**Prisma CLI and client are pinned to 7.10.1.** They must share a major
version. The npm `latest` tag currently serves `prisma@8` while
`@prisma/client` has not yet published an 8.x, so both are pinned to the
matched 7.10.1 pair rather than tracking `latest`.

**`cacheComponents` is off.** Next 16's `create-next-app` enables it (and
`partialPrefetching`, which depends on it) by default. It requires every
dynamic read — including the `cookies()` access the admin routes need — to sit
behind an explicit cache directive. We stream with ordinary Suspense
boundaries instead. Revisit as a Phase 10 optimization.

**Express 5 specifics.** `req.query` is a read-only getter, so the `validate()`
middleware writes parsed input to `req.validated` and controllers read it
through typed accessors — which also makes it impossible to accidentally read
the unvalidated value. Express 5 forwards rejected promises from async handlers
to the error middleware natively, so there is no `asyncHandler` wrapper
anywhere.

**Layout props are typed explicitly** rather than with Next's generated
`LayoutProps` global, so `npm run typecheck` succeeds on a fresh clone without
first running a build to populate `.next/types`.

**CORS has no wildcard.** `credentials: true` means the browser attaches the
admin session cookie, so reflecting arbitrary origins would let any site act as
the signed-in admin. Origins come from `CORS_ORIGINS`, and the config refuses
to boot with `localhost` in that list under `NODE_ENV=production`.

---

## API

All responses use one envelope:

```jsonc
// success
{ "success": true, "data": { /* ... */ }, "meta": { /* pagination, optional */ } }

// failure — including validation errors
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [ /* ... */ ] } }
```

Implemented so far:

| Method | Route             | Description                                    |
| ------ | ----------------- | ---------------------------------------------- |
| `GET`  | `/api/health`     | Liveness, database latency, integration status |

The remaining routes — auth, profile, projects, blogs, components, GitHub and
Spotify — are added in Phases 4–9.

---

## Roadmap

| Phase | Scope                                             | Status |
| ----- | ------------------------------------------------- | ------ |
| 1     | Project initialization and architecture           | ✅ Done |
| 2     | Design system and responsive homepage             | Next   |
| 3     | Database schema and API architecture              | —      |
| 4     | Admin authentication and dashboard                | —      |
| 5     | Project and profile management                    | —      |
| 6     | Blog CMS                                          | —      |
| 7     | Component registry and documentation              | —      |
| 8     | GitHub integration                                | —      |
| 9     | Spotify integration                               | —      |
| 10    | Testing, optimization and deployment preparation  | —      |
