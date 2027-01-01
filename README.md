# Harsh Kumar Singh — Portfolio & Component Library

A personal developer portfolio with a content management backend, a published
React component library, and live GitHub and Spotify activity.

> **Status: all 10 phases complete.** The design system and homepage, the
> database and API, admin authentication and dashboard, editable projects and
> profile, the blog CMS, the component registry, GitHub and Spotify — all
> built, tested and ready to deploy. See [Roadmap](#roadmap).

---

## Architecture

```
New Portfolio/
├── frontend/          Next.js 16 · App Router · TypeScript · Tailwind v4   → :3000
├── backend/           Express 5 · TypeScript · Prisma 7 · PostgreSQL       → :4000
├── .github/workflows/ CI: typecheck, lint, format, test, build — both apps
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
commit; publishing it is an admin toggle. See
[Component registry](#component-registry).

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
  a fallback for those sections. The contribution calendar additionally needs a
  classic `GITHUB_TOKEN` with `read:user`; see
  [GitHub integration](#github-integration).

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
| `npm test`          | Vitest, once                    | Vitest, once                         |
| `npm run test:watch`| Vitest, watching                | Vitest, watching                     |
| `npm run test:coverage` | Vitest with V8 coverage     | Vitest with V8 coverage              |

Backend database commands:

| Command               | Effect                                            |
| --------------------- | ------------------------------------------------- |
| `npm run db:format`   | Format `schema.prisma` (Prettier has no parser for it) |
| `npm run db:generate` | Regenerate the Prisma client into `src/generated/` |
| `npm run db:migrate`  | Create and apply a migration (development)        |
| `npm run db:deploy`   | Apply pending migrations (production)             |
| `npm run db:seed`     | Create the initial admin account (idempotent)     |
| `npm run db:studio`   | Open Prisma Studio                                |
| `npm run db:reset`    | **Drops and recreates the database**              |

---

## Design system

Dark is the designed default; light is a supported alternate. Tokens live in
`frontend/src/app/globals.css` under `@theme`, and `.light` overrides the same
variable names — so no component ever branches on theme.

- **One narrow column.** `--container-page` is `46rem`. Everything sits inside
  it. Most portfolios run 1200px wide; this one deliberately does not.
- **Hairlines, not shadows.** Surfaces are near-black and separated by 1px
  borders rather than elevation.
- **Two typefaces with distinct jobs.** Instrument Sans for prose; JetBrains
  Mono for every technical detail — section labels, metadata, stack names,
  code. If it is data, it is mono.
- **Accents are rationed.** Purple marks interaction, red marks live state,
  green marks availability. Nothing else is coloured.
- **The section motif** — index number, mono label, hairline to the column
  edge, optional action — is the only section chrome on the page.

### Motion

Ten micro-interactions, all of which degrade safely:

| Interaction | Implementation |
| --- | --- |
| Nav underline | Framer Motion `layoutId`, slides between items |
| Project card hover | CSS border + 2px lift |
| Cover image scale | CSS transform on `group-hover` |
| Button hover/press | CSS, `active:scale-[0.97]` |
| Page transition | CSS animation restarted by `app/template.tsx` |
| Availability pulse | CSS keyframes on a duplicated dot |
| Scroll reveal | `animation-timeline: view()` |
| Component previews | Real interactive React components |
| Theme switch | Class added to `<html>` for the duration only |
| Copy feedback | Icon crossfade, fixed width |

Only the nav underline and mobile menu use JavaScript for animation;
everything else is CSS. `prefers-reduced-motion` is honoured globally, and the
components that do use Framer Motion check it explicitly so they skip
animating rather than animating quickly.

**Scroll reveal is deliberately not `whileInView`.** Framer Motion
server-renders `opacity: 0` for that pattern, which means content stays
invisible until hydration — or permanently, if JavaScript fails. The CSS
scroll-driven version is visible by default and animates only where supported,
so the failure mode is "no animation" rather than "no page".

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

**`cacheComponents` stays off.** Next 16's `create-next-app` enables it (and
`partialPrefetching`, which depends on it) by default. It requires every
dynamic read — including the `cookies()` access the admin routes need — to sit
behind an explicit cache directive. We stream with ordinary Suspense
boundaries instead.

Left off for now, but the reasoning has changed. It was previously pointless
because every public read used `no-store` on purpose; those reads are now
cached and tagged — see
[How the public pages are cached](#how-the-public-pages-are-cached) — so
caching component output would compose with the data layer rather than fight
it. What still has to be worked through is the `cookies()` access the admin
routes need, which the flag requires to sit behind an explicit directive.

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

Implemented so far — all public, read-only, and cacheable:

| Method | Route                          | Notes                                              |
| ------ | ------------------------------ | -------------------------------------------------- |
| `GET`  | `/api/health`                  | Liveness, database latency, integration status      |
| `GET`  | `/api/profile`                 | Profile + visible social links                      |
| `GET`  | `/api/projects`                | `?featured` `?search` `?page` `?pageSize`           |
| `GET`  | `/api/projects/:slug`          |                                                     |
| `GET`  | `/api/blogs`                   | `?tag` `?featured` `?search` `?page` `?pageSize`     |
| `GET`  | `/api/blogs/tags`              | Tags with at least one published post, with counts  |
| `GET`  | `/api/blogs/:slug`             |                                                     |
| `GET`  | `/api/blogs/:slug/related`     | By shared tags, falling back to recent              |
| `GET`  | `/api/components`              | `?category` `?featured` `?search` `?page`            |
| `GET`  | `/api/components/categories`   | Non-empty categories with counts                    |
| `GET`  | `/api/components/:slug`        |                                                     |
| `GET`  | `/api/components/:slug/related`| Same category                                       |

Component metadata (Phase 7), all authenticated:

| Method   | Route                       | Notes                             |
| -------- | --------------------------- | --------------------------------- |
| `GET`    | `/api/admin/components`     | Includes drafts                   |
| `POST`   | `/api/admin/components`     | `registryRef` must be unique      |
| `GET`    | `/api/admin/components/:id` |                                   |
| `PATCH`  | `/api/admin/components/:id` | Partial; omitted fields untouched |
| `DELETE` | `/api/admin/components/:id` |                                   |

Blog CMS (Phase 6), all authenticated:

| Method  | Route                     | Notes                                |
| ------- | ------------------------- | ------------------------------------ |
| `GET`   | `/api/admin/blogs`        | Includes drafts and scheduled posts  |
| `POST`  | `/api/admin/blogs`        | Author taken from the session        |
| `GET`   | `/api/admin/blogs/tags`   | All tags, with usage counts          |
| `GET`   | `/api/admin/blogs/:id`    |                                      |
| `PATCH` | `/api/admin/blogs/:id`    | Partial; omitted fields untouched    |
| `DELETE`| `/api/admin/blogs/:id`    | Prunes any now-orphaned tags         |

Content management (Phase 5), all authenticated:

| Method  | Route                           | Notes                                  |
| ------- | ------------------------------- | -------------------------------------- |
| `GET`   | `/api/admin/projects`           | Includes drafts and archived           |
| `POST`  | `/api/admin/projects`           | Slug derived from the name             |
| `PATCH` | `/api/admin/projects/reorder`   | Bulk, in one transaction               |
| `GET`   | `/api/admin/projects/:id`       |                                        |
| `PATCH` | `/api/admin/projects/:id`       | Partial; omitted fields untouched      |
| `DELETE`| `/api/admin/projects/:id`       |                                        |
| `GET`   | `/api/admin/profile`            | Full record                            |
| `PATCH` | `/api/admin/profile`            | Partial                                |
| `GET`   | `/api/admin/social-links`       |                                        |
| `PUT`   | `/api/admin/social-links`       | Saves the whole set atomically         |
| `PATCH` | `/api/admin/social-links/:platform` | Single link                        |
| `POST`  | `/api/admin/uploads`            | Multipart; images and PDF              |

Authentication (Phase 4):

| Method  | Route                  | Notes                                           |
| ------- | ---------------------- | ----------------------------------------------- |
| `POST`  | `/api/auth/login`      | Sets an httpOnly session cookie. Rate limited    |
| `POST`  | `/api/auth/logout`     | Clears the cookie in this browser                |
| `GET`   | `/api/auth/me`         | Current admin identity                           |
| `POST`  | `/api/auth/logout-all` | Revokes every issued token                       |
| `PATCH` | `/api/auth/password`   | Changes password and revokes all sessions        |
| `GET`   | `/api/admin/overview`  | Dashboard counts, including unpublished          |
| `GET`   | `/api/admin/integrations` | Connection status — never credentials         |

Spotify (Phase 9):

| Method | Route                                        | Notes                                    |
| ------ | -------------------------------------------- | ---------------------------------------- |
| `GET`  | `/api/integrations/spotify/now-playing`      | Live track, else most recent             |
| `GET`  | `/api/integrations/spotify/recently-played`  | `?limit` (1–20, clamped)                 |
| `GET`  | `/api/integrations/spotify/status`           | Connection state — never credentials     |
| `GET`  | `/api/integrations/spotify/auth`             | Starts OAuth. Gated, see below           |
| `GET`  | `/api/integrations/spotify/callback`         | OAuth return, CSRF-checked               |
| `POST` | `/api/integrations/spotify/disconnect`       | Clears stored tokens. Gated              |

GitHub (Phase 8):

| Method | Route                                      | Notes                                  |
| ------ | ------------------------------------------ | -------------------------------------- |
| `GET`  | `/api/integrations/github/summary`         | Profile, calendar and top repositories |
| `GET`  | `/api/integrations/github/profile`         | Login, avatar, repo count, total stars |
| `GET`  | `/api/integrations/github/repositories`    | `?limit` (1–50, clamped), forks hidden |
| `GET`  | `/api/integrations/github/contributions`   | The contribution calendar              |

Authenticated routes (`/api/auth`, `/api/admin/*`) are mounted behind their
own middleware.

### Request flow

```
route  →  validate(zod)  →  controller  →  service  →  mapper  →  envelope
                │                             │          │
                │                             │          └─ DTO: explicit field
                │                             │             list, so a new column
                │                             │             is never auto-published
                │                             └─ owns the Prisma query and the
                │                                PUBLISHED constraint
                └─ parsed values land on `req.validated`, never `req.query`
```

Controllers contain no business logic and no Prisma calls; services contain no
knowledge of HTTP. Every error path — Zod, Prisma `P####`, `ApiError`, and
genuine bugs — converges on one handler that emits the envelope above.

### Visibility rule

Draft, archived and future-dated content is unreachable from every public
endpoint. The constraint is expressed once per feature, in a `publishedWhere()`
helper that all queries build on, rather than being restated per route. A
missing slug and an unpublished slug return an identical 404, so the API does
not reveal that an unpublished resource exists.

## Database

Eight models, normalized, with enums for every finite set
(`PublishStatus`, `AvailabilityStatus`, `ComponentCategory`,
`SocialPlatform`, `IntegrationProvider`, `IntegrationStatus`, `AdminRole`).

| Model         | Purpose                                                     |
| ------------- | ----------------------------------------------------------- |
| `Admin`       | Dashboard operators; authors blog posts                     |
| `Profile`     | Site owner's public details — exactly one row                |
| `SocialLink`  | One row per platform, ordered and toggleable                 |
| `Project`     | Portfolio work                                               |
| `BlogPost`    | Articles, markdown source, SEO overrides                     |
| `BlogTag`     | Many-to-many with `BlogPost`                                 |
| `Component`   | Library **metadata only** — never implementations            |
| `Integration` | Per-provider OAuth state and encrypted tokens                |

Two decisions worth calling out:

**`Profile` is a database-enforced singleton.** It carries a `singleton`
boolean that is always `true` and marked `@unique`, so "at most one profile"
is a constraint PostgreSQL enforces rather than a rule the service layer has
to remember.

**Indexes are built around the actual queries**, not around individual
columns — e.g. `@@index([status, featured, position])` on `Project` covers the
homepage's "published + featured, ordered by position" lookup in one index.

### Token encryption

`Integration.accessToken` and `refreshToken` are encrypted with AES-256-GCM
(`src/lib/crypto.ts`) before they are stored. A database dump — a backup, a
leaked snapshot, a misconfigured replica — therefore does not hand over live
access to Harsh's Spotify account. GCM is used rather than CBC so tampering is
detected on decrypt instead of silently producing garbage.

The key comes from `ENCRYPTION_KEY`; when that is unset it is derived from
`JWT_SECRET` via HKDF so the project runs without extra setup. Set it
explicitly in production, otherwise rotating the session secret makes every
stored token undecryptable.

## Admin authentication

The dashboard lives at `/admin`. There is one account in practice, which makes
it a single high-value target.

### Session model

A JWT in an **httpOnly cookie** — never returned in a response body and never
readable by JavaScript. That removes the whole class of XSS-steals-the-token
attacks: injected script can act as the admin while the page is open, but
cannot exfiltrate the credential for later use. The frontend learns who it is
from `GET /api/auth/me` rather than decoding anything.

Every request verifies the token **and** loads the admin row, comparing a
`sessionVersion` claim. That makes "sign out everywhere" and password-change
revocation actually work — a stateless JWT otherwise cannot be withdrawn
before it expires — and means a deleted account stops working immediately. For
an admin panel, one indexed lookup per request is a trade clearly worth making.

### Defence in depth

| Layer | Purpose |
| --- | --- |
| `src/proxy.ts` | Cheap cookie-presence check; redirects before rendering |
| `(dashboard)/layout.tsx` | Verifies the session against the API |
| `requireAuth` on `/api/admin/*` | **The security boundary** |

The first two are convenience. Only the third protects data — a guard that
merely hid the UI would leave the API wide open.

The proxy exists for a specific reason: App Router renders a layout and its
page **in parallel**, so a `redirect()` in the layout does not stop the page
from executing, and its markup still ends up serialized into the redirect
response. Redirecting before rendering starts is what actually prevents that.

### Other decisions

- **Sign-in failures are indistinguishable.** Wrong password and unknown
  address return the same message, and a dummy bcrypt comparison runs when no
  account matches so response timing cannot be used to enumerate addresses.
- **CSRF is defended twice.** `SameSite=lax` blocks cross-site cookie sending,
  and every state-changing request additionally requires an `Origin` in the
  CORS allowlist. The second exists because the first is one config change away
  from being switched off — a deployment with the API on a different site needs
  `SameSite=none`, and defence that evaporates on a config change is not
  defence.
- **A password change signs you out everywhere, including the current tab.**
  No replacement cookie is quietly issued: if the password was changed because
  it may have been compromised, keeping a session alive is the wrong behaviour.
- **`/admin` is `noindex`** in addition to being behind auth.

### Dashboard sections

Every dashboard section is functional: Overview, Projects, Blogs, Components,
Profile, Social Links, Integrations and Settings.

## Component registry

`/components` lists the library with search and category filters;
`/components/[slug]` documents one component with a live preview, preview
controls, installation, dependencies, usage and its real source.

### The allowlist is the security boundary

The database holds a `registryRef` string. It is **never** used to import,
evaluate or construct anything — it is only ever looked up in a literal map
in `frontend/src/registry/index.ts` whose every value is a statically
imported component in this repository.

```
database row ──registryRef──▶ Map lookup ──▶ statically imported component
                                  │
                                  └─ miss ──▶ "implementation not found"
```

This is deliberately **not** a dynamic `import(ref)`. That would turn a
stored string into a module path, which is the entire class of problem the
design exists to avoid. A compromised database row cannot introduce
executable code: the worst it achieves is naming a key that does not exist.

The schema additionally constrains `registryRef` to `category/name` segments,
so a stored value cannot even look like a path or a URL. Traversal attempts
(`../../etc/passwd`, `/etc/passwd`, `http://…`) are refused with a 422.

### Preview controls are data

`previewConfig` describes props: a control names a prop and offers values for
it. The vocabulary is `select`, `boolean` and `text`, and prop values are
primitives only — there is no field that could carry an expression, a handler
or markup. It is validated by zod on write **and** again on read, so a
malformed or hostile row degrades to "no controls" rather than throwing
mid-render.

A `ReactNode` cannot be expressed this way at all, which is the point. The
components whose main slot needs real elements — the modal's trigger, the
layout components' children — get them from `demoElements()` in code, applied
*after* the stored props so a `children` entry in the database cannot replace
a slot that has to be JSX.

### What ships

Nine components across eight categories:

| Category   | Components          |
| ---------- | ------------------- |
| Buttons    | Button              |
| Cards      | Card                |
| Inputs     | Input               |
| Navigation | Tabs                |
| Dialogs    | Modal               |
| Tables     | Table               |
| Layout     | Stack, AutoGrid     |
| Animations | Reveal              |

`Other` exists in the schema as a catch-all and is listed only once something
uses it — the public filter shows categories that actually have content.

### Source comes from disk

The code shown and copied is read from the actual registry file at render
time, with the path taken from the registry map rather than the request. A
copy stored in the database would drift from the implementation the preview
renders, and nobody would notice until someone pasted code that no longer
matched the demo above it.

### Other decisions

**The admin picks a ref from a dropdown**, populated from the registry itself.
Metadata can still be published for a ref with no implementation — the API
cannot know what the frontend ships — so both the dashboard list and the
public page say so explicitly rather than rendering a broken preview.

**`registryRef` is unique.** Two entries cannot claim the same
implementation.

**Previews are wrapped in an error boundary** — a class component, because
that is the one thing hooks cannot do. A prop combination a component
mishandles spoils one panel instead of blanking the page.

## Blog CMS

Articles are written in the dashboard and published without a redeploy.
`/blog` lists them with tag filtering; `/blog/[slug]` renders the article with
a table of contents, syntax highlighting, related posts and sharing.

### Markdown is stored, HTML is not

Posts are kept as markdown and converted at read time. Storing rendered HTML
would mean one bad sanitizer release — or a single article written before a
rule was tightened — leaves permanently unsafe markup in the database.

The pipeline order is deliberate:

```
parse -> gfm -> rehype -> SANITIZE -> slug -> shiki -> stringify
```

Sanitization runs on the author's content **before** our own transformations.
Running it last would force the schema to permit the inline styles and classes
Shiki emits, which is a far wider hole than it sounds; and Shiki's output is
generated by us from already-sanitized text, so it needs no scrubbing.

Raw HTML in the markdown is dropped by `remark-rehype` outright rather than
merely scrubbed, so `<script>`, `<iframe>`, `<svg onload>`, `onerror` and
`javascript:` URLs never reach the page. External links get
`rel="noreferrer noopener"` — without `noopener` the opened page can reach
back through `window.opener`.

### Other decisions

**The preview uses the server renderer.** The editor's preview pane calls a
Server Action that runs the exact same pipeline, sanitizer included. A
separate client-side renderer would eventually disagree with the real one,
which is the worst property a preview can have — and it keeps Shiki out of the
browser bundle entirely.

**Scheduling is a date, not a flag.** A published post with a future
`publishedAt` is withheld by the same query that hides drafts. The dashboard
labels those as *scheduled*, because a post that is PUBLISHED in the database
and invisible on the site is otherwise a mystery.

**Reading time excludes code blocks.** Counting a long configuration file as
prose inflates the estimate badly for exactly the technical articles this blog
is for.

**Tags are matched by slug.** "Web Dev", "web dev" and "Web-Dev" collapse to
one tag rather than three near-duplicates, and tags left attached to nothing
are pruned automatically.

**The table of contents comes from the AST.** A `#` inside a fenced code block
is not a heading, and a regex over the source cannot tell.

## GitHub integration

The homepage renders a live contribution calendar, profile counts and top
repositories. The token stays on the backend; the browser receives mapped
DTOs and never a credential.

### Connecting it

1. Create a token at <https://github.com/settings/tokens>.
2. Set `GITHUB_USERNAME` and `GITHUB_TOKEN` in `backend/.env`.

**The calendar needs a classic token with `read:user`.** Contribution data is
only exposed through GitHub's GraphQL API, which does not accept fine-grained
tokens; the REST calls behind the profile and repository lists accept either.
This is why the two can fail independently — see below.

### Nothing in the grid is invented

Every square comes from `contributions.weeks` in the API response. When the
calendar is unavailable the component renders a visibly inert, dimmed frame
and says why, rather than a plausible-looking grid of fabricated activity.
The distinction matters: a hardcoded 53×7 placeholder would render exactly
371 squares, and `scratchpad/github-test.mjs` asserts the rendered count
equals the day count the API actually returned.

Repository stars and forks are the live values. `totalStars` is summed across
public repositories because GitHub has no endpoint that reports it. Forks are
excluded from the list — they are not Harsh's work.

### Failure behaviour

As with Spotify, each failure is a state the UI renders:

| Situation                       | Result                                         |
| ------------------------------- | ---------------------------------------------- |
| No username or token configured | Inert grid plus a setup note                   |
| Calendar scope missing          | Profile and repositories still render          |
| Rate limit exhausted            | Last known data from cache                     |
| GitHub down                     | "Temporarily unavailable", homepage unaffected |

The summary endpoint reports `ready` if *any* part succeeded, so a missing
GraphQL scope costs the calendar and nothing else.

**Conditional requests.** Responses are cached in process and revalidated with
`ETag`s. A `304 Not Modified` does not count against the hourly rate limit, so
a busy site refreshes far more often than a naive 5,000-requests-per-hour
budget would allow. Concurrent misses share one in-flight request, and a
failed refresh serves stale data rather than an error.

## Spotify integration

The homepage carries a working mini player under the hero: live playback state,
a seekable progress bar, and play/pause/next/previous. It falls back to the most
recently played track when nothing is playing. No Spotify credential ever
reaches the browser — the backend proxies everything, and a transport command is
a POST naming an action, never a token.

### Connecting it

1. Create an app at <https://developer.spotify.com/dashboard> and add
   `http://localhost:4000/api/integrations/spotify/callback` to its redirect
   URIs. It must match `SPOTIFY_REDIRECT_URI` exactly.
2. Put the client id and secret in `backend/.env`.
3. Set `SPOTIFY_SETUP_TOKEN` to a random value (see `.env.example`).
4. Visit `/api/integrations/spotify/auth?token=<SPOTIFY_SETUP_TOKEN>` and
   approve. The refresh token is encrypted and stored in the database.

Four scopes are requested: `user-read-currently-playing`,
`user-read-playback-state`, `user-read-recently-played` and
`user-modify-playback-state`. Nothing can be read or changed beyond that.

`streaming` is deliberately *not* requested. It exists for the Web Playback
SDK, which would turn each visitor's browser into a playback device streaming
from the connected account — wrong for a portfolio, where the point is to show
and steer the music already playing on Harsh's own device. That needs only the
Web API.

> **Reconnecting is required after upgrading.** Spotify never widens an
> existing grant when a refresh token is exchanged, so a connection made before
> the player gained controls keeps working for reads and refuses every
> command. The dashboard reports this as **Limited scope** on the Spotify card;
> press **Reconnect** to grant the missing scope.

### Who can control playback

Reads are public. Writes are not, and that default matters: only one Spotify
account is ever connected, so an open transport would not let visitors play
their own music — it would let anyone pause and skip *Harsh's*, on whatever
device he is actually listening on, from anywhere.

So `POST /api/integrations/spotify/player/:action` requires a signed-in admin
session. Visitors still get the live player with a moving progress bar and a
link into Spotify; the transport buttons render disabled, with the reason in
their tooltip. Set `SPOTIFY_PUBLIC_CONTROLS=true` in `backend/.env` to open the
controls to everyone — a deliberate choice about a toy strangers can poke, not
a default.

Commands are additionally rate limited to 30/minute and require a trusted
`Origin`, and playback control needs Spotify Premium on an unrestricted device;
a refusal on any of those is reported in the player rather than swallowed.

### Why the authorize endpoint is gated

`SPOTIFY_SETUP_TOKEN` is mandatory before authorization can start. An open
authorize endpoint is not a minor issue: anyone could visit it, sign in with
*their* Spotify account, and the callback would store their refresh token as
the site's — silently replacing whose listening activity the homepage shows.
Phase 4 adds a signed-in admin session as an alternative to the token.

The callback is separately protected against CSRF: the `state` parameter is
compared, in constant time, against an httpOnly cookie scoped to this route.
A callback that did not originate from our own redirect is refused before any
token exchange happens.

### Failure behaviour

This widget can never break the homepage. Each failure is a state the UI
renders, not an exception:

| Situation                      | Result                                        |
| ------------------------------ | --------------------------------------------- |
| Never authorized               | "Not connected yet" card                      |
| Nothing playing                | Most recently played track                    |
| Nothing ever played            | "No recent listening activity"                |
| Podcast or ad playing          | Falls back to recent — the widget is for music |
| Spotify down / rate limited    | Last known track, from cache                  |
| Refresh token revoked          | Credentials cleared, card reverts, 200 still  |

**Caching and single-flight.** Responses are cached in process — 20s for
now-playing, 300s for history. The cache also de-duplicates concurrent misses,
so N simultaneous visitors on a cold cache produce exactly one upstream call
rather than N. That thundering herd is precisely what burns a rate limit.

**One refresh at a time.** Spotify may rotate the refresh token when one is
used, so two concurrent refreshes could race and persist the loser's value,
leaving the stored token invalid. Refreshes share a single in-flight promise.

**Polling.** The browser polls every 30s, only while the tab is visible, and
stops entirely when the integration reports itself unconfigured. The server
render supplies `initialData`, so the card paints with real content instead of
flashing a skeleton.

## Content management

Projects, the profile and social links are edited from the dashboard. The
public site reads them live.

### How the public pages are cached

Server reads of profile, project, blog and component data are cached and
tagged (`src/lib/cache-tags.ts`), and the dashboard purges the relevant tag on
every save via `POST /api/revalidate`, so an edit is live on the next request.

This reverses an earlier `no-store` policy, and it is worth recording why that
policy existed and what changed.

Caching was originally built, then removed, because it made correctness depend
on an invalidation path firing after every mutation — and the failure mode is
the worst one a CMS has: you save a change, the dashboard shows it, and the
live site does not. The replacement reasoning was that not caching costs only
"one indexed Postgres query per page view", and that the caching which matters
at real traffic is the `s-maxage` the API sets, "which a CDN honours in front
of both apps."

**That last premise was not true of the deployed topology.** The frontend runs
on Vercel, the API on Render, and server-side rendering calls the API over the
public internet — there is no CDN on that hop, so nothing honoured `s-maxage`.
`API_INTERNAL_URL` exists for a private hop but cannot help either, because
Vercel and Render share no private network. The database is Supabase in
`ap-northeast-1` (Tokyo) while the app region is US-default. So the real cost
per page view was not one local query; it was several uncached
Vercel → Render → Tokyo round trips, some of them serialized.

Two things make caching safe now where it was not before:

- **Invalidation is structural, not remembered.** Every content mutation routes
  through one of three shared wrappers (`useContentMutation`, `useBlogMutation`,
  `useComponentMutation`). The purge lives in the wrapper, and `tags` is a
  required option — so a new mutation cannot be added without one, and
  forgetting it is a type error rather than a silent staleness bug.
- **There is a backstop.** `PUBLIC_REVALIDATE_SECONDS` bounds the stale window
  if a purge ever fails to fire, instead of the old behaviour of staying stale
  until the next deploy.

Tags are deliberately coarse — one per content type, not one per slug. Editing
a post purges every blog page rather than just that post's. The regeneration is
free at this size, and per-slug tags invite the exact bug this is meant to
prevent: a detail page keyed by a slug that changed, or a listing nobody
remembered to purge alongside the item it lists.

`/blog` and `/components` remain dynamic because they filter on `searchParams`,
which cannot be prerendered across an unbounded set of query combinations.
Their *reads* are still cached, so they no longer cross the network per view.

### Known infrastructure costs

Application-level caching removes most per-view latency, but these remain and
are hosting decisions rather than code:

- **The database is in a different region from the app.** Supabase
  `aws-0-ap-northeast-1.pooler.supabase.com` (Tokyo) with the app in the Vercel
  default region (US East). Every *uncached* read — a cache miss, a
  revalidation, any admin dashboard page — pays a trans-Pacific round trip.
  There is no `vercel.json` anywhere, so the region is whatever the dashboard
  says and is not visible in version control. Fixes, in rough order of effort:
  pin the Vercel region nearer the database; move the Render service nearer it;
  or recreate the Supabase project in the app's region and migrate the data.
- **The API appears to be on an ephemeral/free Render tier.** Uploads are
  documented as not surviving redeploys, which implies the tier that also spins
  down after ~15 minutes idle. A cold instance takes tens of seconds to wake,
  against a 10s `connectionTimeoutMillis` and a 15s client timeout — so the
  first request after an idle period can fail outright rather than merely being
  slow. Caching hides this from most visitors but not from the revalidation
  that refills the cache.
- **Prerendered pages are only as good as the API at build time.** The public
  readers resolve to `null`/`[]` rather than throwing, so if the API is asleep
  during a Vercel build, prerendered pages bake in placeholder content and
  serve it until the first revalidation. Worth considering whether
  `generateStaticParams`/prerendering should instead fail the build.
- **Markdown is rendered on every read.** Blog and component pages run the
  unified/remark/rehype pipeline plus Shiki highlighting per render rather than
  storing rendered HTML. The data cache now absorbs most of this, but it is CPU
  on the critical path of an uncached render.

### Other decisions

**Renaming a project does not change its slug.** The slug is only re-derived
when explicitly edited, so a rename cannot silently break inbound links.

**`publishedAt` survives unpublishing.** It is set on the first transition to
PUBLISHED and preserved after that, so toggling visibility does not reorder a
list sorted by publication date.

**Empty means "not published yet".** Optional profile fields accept an empty
string and the public site renders a visible placeholder for them. An earlier
design used a `TODO - ...` sentinel; once the fields became editable that
actively broke things, because `TODO - add your email` failed the email
validation the form itself applied, which blocked *every* profile save.

**Page metadata follows the live profile.** `generateMetadata` reads the same
data as the hero, so an edited role cannot show in one and not the other.

**Every URL field is restricted to http and https.** A bare `z.url()` delegates
to the URL parser, which accepts `javascript:`, `data:` and `vbscript:` — and
these fields (avatar, resume, booking, social links, project repository and
demo links, cover images) are rendered straight into an `href` or `src`. A
stored `javascript:alert(1)` would therefore have been executable markup. Only
the dashboard can write them, so this is defence in depth rather than a hole
open to the internet; the point is that an admin session compromised for one
request should not be able to leave persistent script behind. The restriction
lives in the one `patchUrl` helper every URL field is built from, so it covers
creates and updates together.

**Listings that have no pagination UI read every page.** The public list
endpoints default to 12 items per page and cap at 50. The projects, blog and
components indexes each render one flat list with no "next page" control, so a
single request would have quietly hidden everything past the first page — a
portfolio with a thirteenth project would simply not have shown it, and nothing
on the page would have said so. `fetchAllPages` walks until a page comes back
short. Asking for `pageSize=50` instead would only have moved the silent
cut-off, not removed it.

### Uploads

`POST /api/admin/uploads` accepts PNG, JPEG, GIF, WebP, AVIF and PDF, capped
by `UPLOAD_MAX_BYTES` (5 MB default). Three things matter:

- **The declared content type is never trusted.** Each format is identified by
  its magic bytes, so HTML renamed to `.png` is rejected rather than stored and
  later served back as script.
- **SVG is refused outright.** It is XML that can carry `<script>`, and serving
  one from the API origin would be a stored-XSS vector.
- **The client filename is discarded.** Files are stored under a random name
  with a server-chosen extension, which removes path traversal and
  content-type confusion in one move. They are served with `nosniff` and an
  explicit `Content-Disposition`.

Storage is local disk behind a `FileStorage` interface. That is right for a
single instance but **does not survive an ephemeral filesystem** — Vercel,
Heroku and the free Render/Railway tiers discard writes on redeploy. Swapping
in S3 or Cloudinary means implementing that one interface. Every image field
also accepts a plain URL, which is the reliable option on such a host.

## Placeholder content

The public pages read live data from the API. When a read fails — the backend
is down, the database is unreachable — they fall back to
`frontend/src/data/placeholder-content.ts` rather than rendering an error page.

Nothing in that file is invented biography: where real information has not been
supplied — project descriptions, repository and demo URLs, location, email,
resume, booking link — the value is `null` or a `TODO` marker that renders as a
visibly unfinished placeholder (faint, dotted underline) rather than as
plausible filler. The hero surfaces a notice listing what is still unset.

The GitHub and Spotify cards read `/api/health` to report whether each
integration is actually configured, so those sections tell the truth rather
than assuming. No contribution squares or track data are ever fabricated.

---

## Testing

Both applications use Vitest, configured independently — there is no shared
test runner, for the same reason there is no workspace root.

```bash
cd backend  && npm test     # 114 tests
cd frontend && npm test     # 83 tests
```

Tests sit beside the code they cover (`src/**/*.test.ts`) rather than in a
parallel `test/` tree, so a module and its tests move together and an untested
module is visible in the directory listing. `tsconfig.build.json` excludes
them, so nothing reaches `dist/`.

### What is covered, and why that

The suite targets the logic where a silent failure is expensive, not a
coverage percentage:

| Area | What the test protects |
| --- | --- |
| Markdown pipeline | Script, iframe, svg, event handlers and `javascript:`/`data:` URLs never survive; our slugs, link hardening and Shiki output do |
| Registry allowlist | Traversal and URL-shaped refs resolve to `null`; every shipped ref points at a file that exists |
| `previewConfig` | A malformed or hostile row degrades to "no controls" instead of throwing mid-render |
| Token encryption | Round-trip, tamper detection, and that the HKDF-derived key differs from an explicit one |
| PATCH field helpers | The absent / clear / set distinction, which silently destroys data when wrong |
| TTL cache | Expiry, single-flight de-duplication, and stale-on-error |
| Reading time | Code blocks excluded from the word count |
| Slugs | Accent folding, truncation, and that output always matches `SLUG_PATTERN` |
| Pagination | The page walk that stops a listing being silently truncated |

The common thread: each of these fails *quietly*. A broken sanitizer still
renders a perfectly normal-looking article; a reversed PATCH contract still
returns 200; a truncated listing still looks like a complete one. Those are the
failures worth pinning.

Three things are deliberately **not** covered, because a test would assert
little:

- **Controllers and routes.** They contain no logic — they validate, call a
  service, and send an envelope. The parts with decisions are tested directly.
- **Component rendering.** No DOM environment or testing-library dependency is
  installed; the components are presentational and verified in the browser.
- **Database queries.** A live Postgres would be required, and what matters
  there — the `publishedWhere()` visibility rule — is one helper every query
  composes, best verified against a real database rather than a mock.

### Continuous integration

`.github/workflows/ci.yml` runs both applications in parallel on every push
and pull request: typecheck, lint, format check, tests, and a production build.
The backend job generates the Prisma client first, since it is gitignored.
Neither job needs a database — no test connects to one.

---

## Deployment

The two applications deploy separately. Their only coupling is
`NEXT_PUBLIC_API_URL`.

### Build and run

```bash
# Backend
cd backend
npm ci
npm run db:generate
npm run db:deploy          # apply migrations — not `db:migrate`, which creates them
npm run build
npm start                  # node dist/server.js

# Frontend
cd frontend
npm ci
npm run build
npm start
```

### Production environment

The backend refuses to boot on a bad configuration rather than failing on the
first request that needs it. In `NODE_ENV=production` specifically:

| Variable | Requirement in production |
| --- | --- |
| `DATABASE_URL` | Required. Must be a reachable PostgreSQL instance |
| `JWT_SECRET` | Required, ≥ 32 characters |
| `ENCRYPTION_KEY` | Set it explicitly. Otherwise it derives from `JWT_SECRET`, and rotating that makes every stored OAuth token undecryptable |
| `CORS_ORIGINS` | Required. **Must not contain `localhost`** — the config refuses to boot if it does |
| `PUBLIC_API_URL` | Required, so upload URLs stored in the database are reachable |
| `SESSION_COOKIE_DOMAIN` | Set to the apex domain |
| `SESSION_COOKIE_SAMESITE` | Leave at `lax` when the site and API share a registrable domain. Only use `none` when they genuinely differ — it requires HTTPS and leans entirely on the Origin check for CSRF |
| `TRUST_PROXY` | `true` behind a load balancer, so rate limiting sees real client IPs |

The frontend needs `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SITE_URL`, both
validated at build time. Set `API_INTERNAL_URL` when server-side rendering
should reach the API over a private network rather than the public URL.

### Before going live

- **Uploads do not survive an ephemeral filesystem.** Vercel, Heroku and the
  free Render/Railway tiers discard writes on redeploy. Either implement the
  `FileStorage` interface against S3 or Cloudinary, or use the plain-URL option
  every image field accepts. See [Uploads](#uploads).
- **Run `npm run db:deploy`, not `db:migrate`.** The latter creates migrations
  and is a development command.
- **Seed the admin account once** (`npm run db:seed`) and then remove
  `ADMIN_PASSWORD` from the environment.
- **`npm audit` reports findings in the Prisma CLI's dependencies**
  (`effect`, and `mysql2` — which this project does not use; it is Postgres).
  They are development-only and the advised fix is `prisma@8`, which has no
  matching `@prisma/client` release yet. Tracked, not ignored: see the pinning
  note under [Notable configuration decisions](#notable-configuration-decisions).

### SEO

`sitemap.xml` and `robots.txt` are generated from the live API, so publishing
from the dashboard puts content in the sitemap without a redeploy. Both are
built from `NEXT_PUBLIC_SITE_URL`.

The sitemap lists the static routes plus every published post and component.
It does **not** list individual projects: there is no `/projects/[slug]` route,
and a sitemap entry that 404s is worse than an omission. When the API is
unreachable the sitemap degrades to the static routes and still returns 200
rather than handing a crawler a 500.

`/admin` is disallowed in `robots.txt` and carries `noindex` — neither of which
is what actually protects it. That is `requireAuth` on the API.

### Content Security Policy

Still not set, and deliberately. A useful policy here needs nonces threaded
through Next's inline bootstrap scripts and `next-themes`, plus
`style-src 'unsafe-inline'` for the inline styles Shiki, Tailwind and Framer
Motion emit. That is worth doing against a real browser, where a mistake shows
up as a broken page rather than as a passing build. The headers that *are* set
— `nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` — are
in `next.config.ts`, and `X-Powered-By` is switched off.

---

## Roadmap

| Phase | Scope                                             | Status |
| ----- | ------------------------------------------------- | ------ |
| 1     | Project initialization and architecture           | ✅ Done |
| 2     | Design system and responsive homepage             | ✅ Done |
| 3     | Database schema and API architecture              | ✅ Done |
| 4     | Admin authentication and dashboard                | ✅ Done |
| 5     | Project and profile management                    | ✅ Done |
| 6     | Blog CMS                                          | ✅ Done |
| 7     | Component registry and documentation              | ✅ Done |
| 8     | GitHub integration                                | ✅ Done |
| 9     | Spotify integration                               | ✅ Done |
| 10    | Testing, optimization and deployment preparation  | ✅ Done |
