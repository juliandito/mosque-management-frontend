# Astro portal → React SPA: migration plan

> **Status: finished, kept as history.** The React app is now developed on its own and **no
> longer has to match the Astro app**. Every "1:1", "must match", "preserve" and parity
> requirement below applied only to the migration; the parity suite and the CSS port tool have
> been removed. Do not record new differences here. Current rules are in `AGENTS.md`, which wins
> over this document.

> **Goal:** rebuild `mosque-management-client` (Astro 7 + vanilla TS) as
> `mosque-management-frontend` (React 19 + Vite + Zustand + React Router + `fetch`). Use the
> folder layout, layering and naming from `reference/`. The **UI and behaviour must match
> the Astro app 1:1.**
>
> **Ground rules**
>
> 1. **Behaviour:** every flow, validation rule, error message (Indonesian), number format,
>    date rule and permission check stays as it is in the Astro app. Copy it; do not
>    redesign it.
> 2. **Look:** port the Astro markup and CSS. **Do not use** the scaffold's Tailwind/DaisyUI
>    setup, the `bphmigas` theme or the BPH Migas palette.
> 3. **Structure:** follow the scaffold's architecture (`Page → hook → service/store →
>    api-client → api.ts`), its naming rules and its folder map. Where the Astro behaviour and
>    the scaffold disagree, the Astro behaviour wins. Each such case is listed in §3.
>
> **Sources**
>
> - Astro app: `../mosque-management-client/src/**` and `AI_CONTEXT.md`. Treat
>   `tests/**` as the behaviour specification.
> - Scaffold: `reference/SKILL.md`, `reference/01…05-*.md`.
> - **Backend: the Go API in `../mosque-management-backend`** (Gin + GORM + PostgreSQL +
>   Redis). The React app calls only this API. Directus is no longer a target. The full
>   endpoint contract is in §1.2 and comes from `internal/routes/routes.go`,
>   `internal/handler/*`, `internal/dto/*`, `internal/constants/*` and
>   `docs/directus-to-go-migration.md`.
> - **Excel _import_ is backend-owned.** The Go endpoint `POST /items/transactions/import`
>   parses the workbook on the server; the client-side parser is not ported. See §8 (P12).
>   Excel _export_ stays client-side (P6).
> - `reference/BRD.pdf` belongs to another project (Setia Rasa Consignment Ops). It is **not**
>   an input to this migration.

---

## 1. What the Astro app is

The Astro app is one static page (`src/pages/index.astro`) with four views. The URL hash
selects the view (`#dashboard`, `#keuangan`, `#khotib`, `#infaq`), and a bottom nav switches
between them. All data loads in the browser.

- **Anonymous visitors** have read-only access.
- **Signed-in DKM managers** see inline CRUD controls. Which controls appear depends on the
  server's effective permissions.

### 1.1 Source map

| Astro file | Lines | Responsibility |
| --- | --- | --- |
| `pages/index.astro` | 90 | Shell: header (brand, data-status chip, theme toggle, login/logout), toast host, 4 sections, footer, bottom nav, login dialog, inline theme bootstrap |
| `styles/global.css` | 720 | Theme tokens (light/dark/system), layout, buttons, chips, dialogs, toasts, settings/import dialog styling |
| `components/DashboardSection.astro` | 406 | Hero clock/dates/total balance + mosque SVG scene, prayer card, KPI cards, weekly verse, YouTube card, kajian list, next khotib, spending by category (scoped CSS) |
| `components/KeuanganSection.astro` | 286 | Finance header actions (split button, settings), trend chart, filters, category breakdown, transactions table + pagination, Excel export dialog |
| `components/KhotibSection.astro` | 114 | Year select, month tabs, Friday list, "Susun Maklumat" dialog |
| `components/InfaqSection.astro` | 133 | Static QRIS card (inline SVG QR), save QR as PNG, BRI account copy |
| `components/ManagementSection.astro` | 71 | Shared management `<dialog>` (editor / settings / import hosts), management status bar |
| `scripts/app.ts` | 157 | Hash routing, auth controls, management-control visibility (`syncManagementControls` + MutationObserver), theme toggle with view transition, login/logout, data status chip |
| `scripts/dashboard.ts` | 259 | Clock tick, prayer timeline/countdown/ring, verse rotation, kajian/khotib/category rendering |
| `scripts/finance.ts` | 402 | Filters, SVG trend, category bars, server-paged table, split menu, Excel export |
| `scripts/khotib.ts` | 326 | Friday grid, announcement (maklumat) builder, copy text, jsPDF export |
| `scripts/management.ts` | 1563 | Resource configs, field rendering and validation, create/edit/delete, settings dialog, Excel import, reconcile-after-uncertain-write |
| `lib/auth.ts` | 374 | Fetch wrapper, error mapping, JSON-mode tokens (memory + `sessionStorage`), refresh single-flight, session generation, login/restore/logout, permission endpoints |
| `lib/management-permissions.ts` | 86 | Permission cache per session generation, `requirePermission` (fields + partial item checks), `hasManagementAccess` |
| `lib/api.ts` | 323 | `/items/*` CRUD, list paging (`filter_count`), field allowlists, normalisation into `State`, demo fallback |
| `lib/store.ts` | 51 | Public state store + status (`loading/ready/error`), stale-refresh guard |
| `lib/accounting.ts` | 134 | bigint money: balances, monthly totals, grouping, announcement totals, `rupiah()` |
| `lib/islamic-dates.ts` | 116 | Jakarta date parts, Hijri date with offset, next Friday, NOAA prayer times + ihtiyat |
| `lib/toast.ts` | 66 | Toast host (max 3, kinds, durations, hover pause) |
| `lib/types.ts` | 77 | Data contracts (`Transaction`, `Category`, `Kajian`, `Khotib`, `Verse`, `Settings`, `State`) |
| `data/fallback-state.json` | 54 | Labelled demo data used when no API URL is configured |
| `tests/*.test.ts` | ~690 | Vitest: accounting, api, auth (21 cases), permissions |
| `tests/browser/*.spec.ts` | ~450 | Playwright: auth, layout (320/390 px), management (CRUD, import, settings, kajian, pagination) |

### 1.2 Target backend: Go API endpoints

The Go backend keeps the Directus paths and payload shapes, so the Astro request code maps
over almost unchanged. The differences that matter for the React app are in §1.2.7.

#### 1.2.1 Base URL and environment

| Item | Value |
| --- | --- |
| Base URL | `VITE_API_URL`. Origin only, **no `/api/v1` prefix**, e.g. `http://localhost:18080`. Empty means demo mode (fallback JSON) |
| Local backend | `make` or `go run ./cmd/api` on `APP_PORT=18080`. Needs PostgreSQL and Redis (`docker-compose.dev.yml`). Run `go run ./cmd/migrate -action up` and `go run ./cmd/seed -mode all` first; the seed creates the admin user from `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`, `app_settings` and the categories |
| CORS | Backend `CORS_ALLOWED_ORIGINS` must list the React origin exactly. The default is only `http://localhost:4321,http://127.0.0.1:4321`; **add `http://localhost:5791,http://127.0.0.1:5791`** for Vite dev and `:4329` for the Playwright preview. Allowed methods: `GET, POST, PATCH, DELETE, OPTIONS`. Allowed headers: `Authorization, Content-Type, Accept, X-Request-ID`. No cookies; send `credentials: 'omit'` |
| Same-origin deploy | Either serve the API under a path such as `https://portal.example.com/api` with `VITE_API_URL` set to that path, or use split origins. The client only joins `base + path` |
| Token lifetimes | Access `15m` (`ACCESS_TOKEN_EXPIRATION`), refresh `720h`. `expires` in the login and refresh responses is the **access TTL in milliseconds** |

#### 1.2.2 Response envelope (`internal/transport/http/response`)

| Case | Status | Body |
| --- | --- | --- |
| Read one / create / update / login / refresh / me / permissions | `200` | `{ "data": { … } }` (create returns **200**, not 201) |
| List | `200` | `{ "data": [ … ] }`, plus `"meta": { "filter_count": N }` only when `meta=filter_count` is sent |
| Delete, logout | `204` | empty body |
| Health | `200` | `{ "status": "ok" }` (no `data` key; do not route this through the envelope helper) |
| Any error | 4xx/5xx | `{ "errors": [ { "message": "…", "extensions": { "code": "…" } } ] }` |

Error codes: `INVALID_PAYLOAD`, `VALIDATION_ERROR`, `INVALID_QUERY`, `INVALID_ID`,
`INVALID_CREDENTIALS`, `INVALID_TOKEN`, `TOKEN_EXPIRED`, `UNAUTHORIZED`, `FORBIDDEN`,
`NOT_FOUND`, `ALREADY_EXISTS`, `METHOD_NOT_ALLOWED`, `INTERNAL_SERVER_ERROR`.

Backend messages are in English. The client keeps showing its own Indonesian message per
HTTP status (§P2) and uses `code` only for logic: login failure, expired token, and
"already exists" → 409.

#### 1.2.3 Endpoint table, with the React caller for each

`ApiConstants.ts` holds these paths and nothing else.

| # | Method & path | Auth | Request | Response `data` | React caller |
| --- | --- | --- | --- | --- | --- |
| E1 | `GET /server/health` | — | — | `{status:'ok'}` (top-level) | optional: Docker/readiness only |
| E2 | `POST /auth/login` | — | `{email, password, mode:'json'}` | `{access_token, refresh_token, expires}` | `authService.login` |
| E3 | `POST /auth/refresh` | — | `{refresh_token, mode:'json'}` | rotated `{access_token, refresh_token, expires}`. The old refresh token is consumed (one-time) | `session.refresh` (single-flight) |
| E4 | `POST /auth/logout` | — | `{refresh_token, mode:'json'}` | `204`. Also `204` if the token has expired; `401 INVALID_TOKEN` if it is malformed or unknown | `authService.logout` |
| E5 | `GET /users/me?fields=id,email,role` | Bearer | — (`fields` ignored) | `{id (uuid), email, name, role:'admin'\|'staff'}`; `role` drives `isAdmin` (§1.2.8) | `authService.currentUser` |
| E6 | `GET /permissions/me` | Bearer | — | permission map (§1.2.5) | `managementPermissions.current` |
| E7 | `GET /permissions/me/:collection/:id` | Bearer | — | `{[collection]: actions}`. `404` for an unknown collection, `400 INVALID_ID` for a non-positive id | `requirePermission` (only for `partial` access, which Go never returns; keep the code path) |
| E8 | `GET /items/:c` | optional | list query (§1.2.4) | `Row[]`, + `meta.filter_count` | `itemsService.listItemsPage` / `listAllItems` |
| E9 | `GET /items/:c/:id` | optional | — | `Row` | `itemsService.readItem` |
| E10 | `POST /items/:c` | Bearer, `admin` (`staff` also allowed by Go, out of scope) | row payload (§1.2.6) | created `Row` | `itemsService.createItem` |
| E11 | `PATCH /items/:c/:id` | Bearer, `admin` (`staff` also allowed by Go, out of scope) | partial row payload | updated `Row` | `itemsService.updateItem` |
| E12 | `DELETE /items/:c/:id` | Bearer, `admin` (`staff` also allowed by Go, out of scope) | — | `204` | `itemsService.deleteItem` |
| E13 | `GET /items/app_settings` | optional | — | settings **object** (singleton). `404` if not seeded | `settingsService.readSettings` |
| E14 | `PATCH /items/app_settings` | Bearer, **`admin` only** | partial settings | updated settings | `settingsService.updateSettings` |
| E15 | `POST /items/transactions/import` | Bearer, `admin` (`staff` also allowed by Go) | multipart: `file` (.xlsx ≤ 5 MB), `dry_run` (default `true`), `include_duplicates` | import summary (§8); `400 IMPORT_INVALID_FILE`, `422 IMPORT_INVALID_ROWS` (one `errors[]` item per row) | `transactionImportService.uploadTransactionImport` |

`:c` ∈ `categories`, `transactions`, `kajian_schedules`, `khotib_schedules`,
`weekly_verses`. Any other path returns `404 NOT_FOUND` ("Route not found").

Auth middleware behaviour:

- **No header:** the request is public.
- **Malformed or invalid bearer token:** `401 INVALID_TOKEN`.
- **Expired access token:** `401 TOKEN_EXPIRED`.
- **Wrong role on a write:** `403 FORBIDDEN`.
- An invalid token on a public GET is **never downgraded** to anonymous. That is why public
  portal reads must send **no** `Authorization` header (Astro already does this).

#### 1.2.4 List query (E8)

| Param | Rule (Go `handler/request.go`) |
| --- | --- |
| `page` | integer ≥ 1, default 1 |
| `limit` | integer **1–100**, default 100. Over 100 returns `400 INVALID_QUERY`; the client page size of 100 is at the limit |
| `sort` | CSV, `-` prefix means DESC. Each field must be in the collection's sort allowlist. `id` is appended as a tiebreak if missing |
| `filter[field][op]=value` | ops `_eq _neq _gt _gte _lt _lte _icontains`. The field must be in the filter allowlist; `_icontains` works only on text fields. Anything else returns `400 INVALID_QUERY` |
| `meta` | `filter_count` (or `*`) adds `meta.filter_count`, counted with the same filters before paging |
| other params (`fields`, …) | ignored |

| Collection | Sortable | Filterable (`kind`) |
| --- | --- | --- |
| `categories` | `id name type sort` | `id`(int) `name`(text) `type` `is_excluded`(bool) |
| `transactions` | `id date amount category via type status` | `id`(int) `date`(date) `type` `via` `category`(text) `status` `description`(text) `amount`(int) |
| `kajian_schedules` | `id date sort` | `id`(int) `date`(date) `speaker`(text) `topic`(text) |
| `khotib_schedules` | `id date year month day` | `id`(int) `date`(date) `year`(int) `month`(int) `khotib_name`(text) |
| `weekly_verses` | `id week_order reference` | `id`(int) `week_order`(int) `reference`(text) |

**Public visibility:** an anonymous `GET /items/transactions` (list or by id) returns
**only `status = 'published'`**; a draft by id returns `404`. Requests with a valid token
include drafts. The React app uses this to show drafts to **admin** (§1.2.8).

**Every list query the React app sends.** Each one must pass the allowlists above.

| Caller | Query |
| --- | --- |
| Portal load (public) | `transactions?sort=-date,-id`, `categories?sort=sort,id`, `kajian_schedules?sort=date,sort,id`, `khotib_schedules?sort=date,id`, `weekly_verses?sort=week_order,id`, each `&page=N&limit=100&meta=filter_count`, paged until a short page |
| Finance table (public) | `transactions?page&limit∈{10,25,50,100}&sort=-date,-id&filter[date][_gte]=YYYY-01-01&filter[date][_lte]=YYYY-12-31[&filter[type][_eq]][&filter[via][_eq]][&filter[category][_eq]][&filter[description][_icontains]]&meta=filter_count` |
| Category usage check (auth) | `transactions?filter[category][_eq]=<name>&sort=id` (all pages) |
| Khotib "Ubah" by date (auth) | `khotib_schedules?filter[date][_eq]=YYYY-MM-DD` |
| Settings / transaction form categories (auth) | `categories?sort=sort,id` |
| Khotib name suggestions (auth) | `khotib_schedules?sort=date,id` |
| Reconcile after an uncertain create (auth) | see §1.2.7 item 1: **must be changed** from the Astro version |

#### 1.2.5 Roles → permission map (E6)

The map is fixed per role; there is no permission table. Every entry is `full` (with
`fields:['*']`) or `none`. **`partial` is never returned.**

| Collection | anonymous | `admin` |
| --- | --- | --- |
| 5 content collections | read only (no token, so E6 is not called) | create/read/update/delete `full` |
| `app_settings` | read | read + **update `full`**; create/delete `none` |

**The `staff` role is out of scope for this migration.** It is kept in the backend for later.
The React app is built and tested only for **anonymous** visitors and **`admin`**.

- Do not add staff-specific UI, tests or copy.
- The generic permission code (`requirePermission`, `ManagementControl`) is still ported
  as-is. It reads the permission map rather than the role name, so staff will work later
  without a rewrite.

What this means in the UI:

- **Anonymous:** the read-only public portal.
- **Admin:** every management control, the settings gear, and **draft transactions**
  (§1.2.8).
- "Manager" in this document means a signed-in admin, i.e. `hasManagementAccess` is true.
  The "read-only user sees no CRUD" Playwright spec still runs with a mocked permission map.

#### 1.2.6 Payloads (E10/E11/E14)

Decoding is **strict** (`DisallowUnknownFields`). An unknown key returns
`400 INVALID_PAYLOAD`, so the client allowlist (`EDITABLE_FIELDS`) must match these tables
exactly. An `id` key is accepted and ignored. The body limit is 1 MiB. Fields are optional
on PATCH; `null` clears a nullable field.

| Collection | Request fields (→ type) | Response row |
| --- | --- | --- |
| `transactions` | `date` (`YYYY-MM-DD`), `type` (`in`\|`out`), `via` (`BRI`\|`CASH`), `category` (string, no FK), `description` (required, non-blank), `amount` (**string or number**, int64), `status` (`published`\|`draft`) | `{id:number, date, type, via, category, description, amount:"<string>", status:string\|null}` |
| `categories` | `name` (unique; duplicate gives `409 ALREADY_EXISTS`), `type` (`in`\|`out`\|`both`), `is_excluded` (bool), `sort` (int\|null) | `{id, name, type, is_excluded, sort}` |
| `kajian_schedules` | `date` (required), `time_label`, `speaker`, `topic` (nullable strings; blank becomes null), `sort` (int\|null) | `{id, date, time_label, speaker, topic, sort}` |
| `khotib_schedules` | `date`, `year`, `month`, `day` (all required on create), `khotib_name`, `notes` (nullable) | `{id, date, year, month, day, khotib_name, notes}` |
| `weekly_verses` | `arabic`, `translation`, `reference` (required), `week_order` (int\|null) | `{id, arabic, translation, reference, week_order}` |
| `app_settings` | `mosque_name`, `mosque_subtitle`, `address`, `youtube_url` (string\|null), `hijri_offset` (int), `last_updated` (date\|null), `prayer_lat`, `prayer_lng` (float32\|null) | the same plus `id` |

IDs are JSON **numbers**. The client type stays `string | number`, and ids go into URLs
with `encodeURIComponent(String(id))`. Dates are always `YYYY-MM-DD` with no time zone.

#### 1.2.7 Differences from the Astro/Directus client to handle in React

1. **Reconcile after an uncertain create uses fields that cannot be filtered.** Astro's
   `inspectPendingMutation` sends `filter[<every payload key>][_eq]`. Go rejects keys outside
   the filter allowlist with `400 INVALID_QUERY`:
   - kajian: `time_label`, `sort`
   - khotib: `year`, `month`, `day`, `notes`
   - verses: `arabic`, `translation`
   - categories: `sort`

   Astro also sends `null` values as the string `"null"`. **In React:**
   - filter only on allowlisted fields whose value is not null;
   - fetch the matches;
   - then compare the **full** payload on the client with `sameValue`.

   Write a unit test for every collection.
2. **`amount` arrives as a string.** The Astro normaliser already accepts strings and
   numbers. Send it as a digit string.
3. **Category in-use checks are client-only.** The backend has no foreign key and does not
   block renaming or deleting a category that transactions use. Keep the Astro pre-checks
   that use the category usage query.
4. **Errors on refresh:** an invalid, consumed or unknown refresh token returns
   `401 INVALID_TOKEN`, which clears the session. An expired access token returns
   `401 TOKEN_EXPIRED`. Astro's `expired()` check (`401`, or `403` with those codes) already
   covers both.
5. **`/users/me` also returns `name`.** It is ignored; parse only `id`, `email` and `role`.
6. **There is no `_in` operator or count-only endpoint.** Keep the client-side paging loops.
7. **Settings must be seeded.** `GET /items/app_settings` returns `404` until the seeder has
   run, and the portal shows its load error. Document the seed step in the README.
8. **Drafts need authenticated reads.** Astro always read the portal data anonymously, so
   drafts never appeared. React sends the token for admin (§1.2.8). This is a **deliberate
   change from Astro**.

#### 1.2.8 Draft transactions for admin

**Decision:** a signed-in admin sees `status = 'draft'` transactions. Anonymous visitors
never do; the backend enforces that.

| Area | Anonymous | Admin |
| --- | --- | --- |
| Portal load (`transactions` list, E8) | no token, so published only | **with token**, so published **and** drafts |
| Finance table (E8, server paged) | published only | published + drafts. `filter_count` includes drafts |
| Finance table row | unchanged | a draft row shows a **"Draf"** chip after the type chip in the Transaksi column (reuse the `.chip` style, muted, no new colours), and its "Ubah" button opens it as usual |
| Balances, KPIs, monthly totals, spending bars, trend chart, category breakdown, `sr-only` totals | published | **published only.** Admin sees the same figures as the public until a draft is published |
| Excel export (all scopes, including "Halaman saat ini") | published | **published only.** Drafts are filtered out before the sheet is built |
| Maklumat amounts (`announcementTotals`) | n/a | **published only** |
| Category usage check (rename/delete block) | n/a | counts drafts too; that query is already authenticated |
| Transaction editor `status` field | n/a | unchanged: "Terbit"/"Draf" select, default `published` |

How to implement it:

- **Parsing:** `normalize` keeps `status`. Missing or `null` counts as published, which
  matches the column default. Note that Go's anonymous filter is `status = 'published'`, so
  rows with a `NULL` status are hidden from anonymous visitors. That is a backend data
  concern, not a frontend one.
- **Calculations:** add one selector, `selectPublishedTransactions(state)`, which keeps rows
  where `status !== 'draft'`. Every calculation listed above uses that selector. Only the
  finance table renders the raw rows. `utils/accounting.ts` stays a verbatim copy; filter
  before calling it.
- **Who gets drafts:** add `useAuthStore.isAdmin = status==='signed-in' && user.role ===
  'admin'`. `portalStore.refresh()` and the finance table loader pass
  `authenticated: isAdmin`.
- **Reloads when the session changes:**
  - After an admin signs in or a session is restored, refetch with the token.
  - After sign-out or session expiry, refetch anonymously **and drop the old state at
    once**, so drafts never stay on screen for a signed-out visitor.
  - Guard both with the session generation, so a late authenticated response cannot land
    after logout.
  - The finance table resets to page 1 and reloads when `isAdmin` changes.
- **Expired tokens:** an authenticated portal read that hits an expired token goes through
  the normal GET refresh-and-retry (§3). If the refresh fails, the session is cleared, which
  triggers the anonymous refetch above.
- **Tests:**
  - Unit test: the published-only selector feeds every total.
  - Store test: signing out removes drafts.
  - Playwright, admin: a mocked draft row appears with the "Draf" chip while the KPI totals
    stay unchanged.
  - Playwright, anonymous: the draft is absent.

---

## 2. Target stack

| Concern | Choice | Notes |
| --- | --- | --- |
| Framework | React 19, TypeScript, Vite 8 | per `reference/01-project-setup.md` |
| Routing | React Router 7 (`createBrowserRouter`) | path routes; legacy root hash URLs redirect to their path route |
| State | Zustand 5 | auth, portal data, toasts, management session |
| HTTP | native `fetch` (Astro's `request()` ported to `services/api.ts`) | **not axios** (see §3): keeps `credentials:'omit'`, `redirect:'error'` and the exact request shape |
| Styling | **Plain CSS ported from Astro** | no Tailwind, DaisyUI, prettier-plugin-tailwindcss or lucide-react |
| Excel | `@e965/xlsx` (same as Astro) | dynamic import, **export only**; import moves to the backend (§8) |
| PDF | `jspdf` (same as Astro) | dynamic import |
| Charts | Hand-drawn SVG ported to JSX | **no** chart.js; the visuals must match |
| Tests | Vitest + jsdom + Testing Library; **Playwright kept** | Playwright specs are the parity gate |
| Lint/format | ESLint flat config + Prettier (scaffold config without the Tailwind plugin) | |
| Node | 22.23.4 (`.nvmrc` from Astro) | |

Not installed, although the scaffold lists them: `tailwindcss`, `daisyui`, `postcss`,
`autoprefixer`, `chart.js`, `react-chartjs-2`, `date-fns`, `react-day-picker`,
`react-select`, `read-excel-file`, `html-to-image`, `html2canvas`,
`@tanstack/react-virtual`, `lucide-react`.

---

## 3. Deliberate deviations from the scaffold

These rows override `reference/*`. Each one keeps Astro behaviour that the scaffold would
otherwise change.

> **HTTP client: `fetch`, not axios (decided during P2).** axios 1's fetch adapter adds a
> `User-Agent` header (Firefox then preflights it, and the Go CORS policy does not allow it)
> and calls `fetch(Request)` instead of `fetch(url, init)`, which breaks the ported auth
> tests. `services/api.ts` is therefore a port of Astro's `request()`: 10 s abort timeout,
> `credentials:'omit'`, `redirect:'error'`, the Indonesian status messages and
> `errors[0].extensions.code`. There is no separate `api-client.ts`: `items.service.ts` holds
> the Directus-envelope helpers. axios is not installed; the ESLint layering rule still bans it.

| Scaffold rule | This app | Why |
| --- | --- | --- |
| Tailwind + DaisyUI theme tokens; "no raw hex" | Port `global.css` tokens (`--bg --sf --tx --mu --ln --gr --gr2 --au --au2 --in --out --hero --herotx --btx`) and the per-section CSS as-is | User instruction: 1:1 UI |
| Envelope `{success,data,meta:{page,limit,total_rows,total_pages}}`, errors `{code,message,field}` | Directus-style envelope `{data, meta:{filter_count}}`; errors `{errors:[{message,extensions:{code}}]}`; `204` with no body | This is the contract the Go backend serves (§1.2.2) |
| "Never compute page counts client-side" | `pages = ceil(filter_count / pageSize)`; with no count, fall back to "short page = last page" | The API only returns `filter_count` |
| Tokens in `localStorage`, `forceLogout()` redirects to `/login` | Tokens in module memory, mirrored to `sessionStorage['alhakam.session.v1']`; never in `localStorage`. Signing out keeps the public portal on screen | Tab-scoped sessions are a documented security property |
| Refresh on any 401 and retry once | Refresh **before** a request when expiry is ≤ 5 s away. Retry **only GET/HEAD** after a 401 or `403 TOKEN_EXPIRED/INVALID_TOKEN`. An expired-token failure on a **mutation clears the session and is never replayed**. A per-session **generation** counter discards late responses | Covered by `tests/auth.test.ts` |
| Route guards (`RequireAuth`, `RequirePermission`, `/login`, `/forbidden`) | **None.** Every view is public. Login is a dialog. Permissions gate **actions** only | Public portal |
| Permission codes such as `'invoice:read'` in `PermissionConstants` | Directus effective permissions `{collection → action → {access, fields}}`, with field checks and per-item checks for `partial` access. Constants hold **collection names and actions** | Server contract |
| One URL per page; filters in `useSearchParams` | Path views (`/dashboard` …). All four sections **stay mounted** and are shown or hidden, so finance filters and paging survive a tab switch. Filters live in component state and are not written to the URL | Proper React navigation plus backward compatibility for legacy `/#keuangan` links |
| `Table`/`Modal`/`Alert` DaisyUI primitives | Small unstyled primitives (`Dialog` over native `<dialog>`, `ToastHost`) that render the **Astro class names** | 1:1 markup |
| `VITE_API_URL` falls back to `http://localhost:8080/api/v1` | **An empty value means demo mode** (fallback JSON plus a "Mode pratinjau" chip). A non-empty value must be http(s) with no credentials, query or fragment | Astro behaviour |
| English UI text allowed | All UI strings stay in Indonesian, verbatim | 1:1 |

Rules kept from the scaffold: the layering and the import ownership rules
(`02-frontend-architecture.md` §1); `I*`/`T*` naming; one `<feature>.service.ts` object per
domain; endpoint strings only in `ApiConstants`; services return view models, validate
shapes and never touch storage, toasts or navigation; `useCallback`-stable loaders; tests
next to the code they cover.

---

## 4. Target layout

> **As built:** the layout below was the plan. The implemented tree, the CSS scoping tool
> and the parity harness are summarised in §9; where they differ, §9 is current.

```text
src/
  main.tsx  App.tsx
  styles/
    global.css                  # verbatim port of Astro global.css
    dashboard.css  finance.css  khotib.css  infaq.css  management.css
                                # Astro scoped <style> blocks, each nested under its root
                                # selector (#dashboard { … }) to reproduce Astro scoping
  constants/
    ApiConstants.ts             # the E1–E14 paths in §1.2.3 (sketch below)
    CollectionConstants.ts      # COLLECTIONS, MANAGED_COLLECTIONS, PERMISSION_ACTIONS, EDITABLE_FIELDS (= §1.2.6),
                                # FILTERABLE_FIELDS / SORTABLE_FIELDS (= §1.2.4), LIST_LIMIT_MAX = 100
    ViewConstants.ts            # VIEWS = ['dashboard','keuangan','khotib','infaq'], DEFAULT_VIEW
    ResourceConstants.ts        # management resource + settings field configs (copied from management.ts)
  interfaces/
    portal.interfaces.ts        # wire rows (snake_case) + view models (Transaction, Category, …, IPortalState)
    auth.interfaces.ts          # ITokens, ICurrentUser, TEffectivePermissions, TAuthStatus
  types/index.ts                # IDirectusEnvelope, IDirectusError, ApiError/NormalizedApiError
  services/
    api.ts                      # fetch transport (10 s timeout, base-URL validation, status → message)
    api-error.ts                # ApiError(status, code), normalizeApiError, isUnknownMutationOutcome
    api-client.ts               # getData / getList(withMeta) / postData / patchData / deleteItem (Directus envelope)
    session.ts                  # token memory + sessionStorage, generation, refresh single-flight, authorizedRequest
    auth.service.ts             # login, restoreSession, logout, currentUser, effective/item permissions
    items.service.ts            # listItemsPage, listItems, listAllItems, readItem, create/update/delete (allowlists)
    settings.service.ts         # readSettings, updateSettings
    portal.service.ts           # loadPortalState (normalize + fallback)
  store/
    useAuthStore.ts             # status, user, notice (reflects session.ts)
    usePortalStore.ts           # state, status, error, dataSource, refresh(), replaceTransactions()
    useToastStore.ts            # queue (max 3), kinds, durations
    useManagementStore.ts       # permissions cache, allowed, dialog mode, writing, needsReconcile, pendingMutation, status
  hooks/
    usePathView.ts              # reads the path and replays the section animation
    useJakartaClock.ts          # 1 s tick; Jakarta parts; date-change signal
    usePermissions.ts           # can(collection, action), canSettings(), isManager
    useTheme.ts                 # theme toggle + View Transition circle reveal
  utils/
    accounting.ts  islamic-dates.ts   # verbatim ports
    money.ts                    # formatMoney, maskMoney (caret-preserving), parse rupiah
    dates.ts                    # validDate, utcDate, shiftDate, dayLabel (one copy of the three Astro duplicates)
    clipboard.ts  download.ts   # writeText with textarea fallback; blob download
  components/
    ui/          Dialog.tsx  ToastHost.tsx  index.ts
    management/  ManagementControl.tsx      # replaces data-management-* + MutationObserver
  layouts/
    PortalLayout.tsx            # header, auth line, toast host, <main> sections, footer, bottom nav, dialogs
    components/  SiteHeader.tsx  DataStatusChip.tsx  BottomNav.tsx  LoginDialog.tsx
  pages/
    dashboard/   DashboardSection.tsx  hooks/useDashboard.ts  components/{Hero,PrayerCard,KpiGrid,VerseCard,KajianList,NextFriday,CategorySpending}.tsx
    keuangan/    KeuanganSection.tsx   hooks/{useFinanceFilters,useTransactionsPage,useFinanceExport}.ts  components/{FinanceActions,TrendChart,CategoryBreakdown,TransactionsTable,ExportDialog}.tsx
    khotib/      KhotibSection.tsx     hooks/{useKhotibCalendar,useAnnouncement}.ts  components/{FridayList,AnnouncementDialog}.tsx  utils/announcement.ts (text + PDF builder)
    infaq/       InfaqSection.tsx      components/QrisSvg.tsx  hooks/useInfaqActions.ts
    management/  ManagementDialog.tsx  hooks/{useResourceEditor,useSettingsEditor,useReconcile}.ts
                 components/{ResourceForm,FieldControl,SettingsForm}.tsx  utils/{validateForm,inspectMutation}.ts
                 # ImportForm + useTransactionImport come later with the backend import endpoint (§8)
  router/index.tsx              # createBrowserRouter([{ path: '/', element: <PortalLayout/> }, { path: '*', element: <Navigate to="/" replace/> }])
public/   al-hakam-logo.jpg  bri-logo.png  favicon.svg   (copied)
tests/browser/                  # ported Playwright specs
```

`pages/management` is a domain module that the layout mounts once. It is not a route. The
other sections open it through `useManagementStore` actions (`openCreate`, `openEdit`,
`openSettings`, …). They never import from it.

`ApiConstants.ts` sketch. These are the only endpoint strings in the app:

```ts
export class ApiConstants {
  static readonly HEALTH = '/server/health'
  static readonly AUTH_LOGIN = '/auth/login'
  static readonly AUTH_REFRESH = '/auth/refresh'
  static readonly AUTH_LOGOUT = '/auth/logout'
  static readonly USERS_ME = '/users/me?fields=id,email,role'
  static readonly PERMISSIONS_ME = '/permissions/me'
  static readonly PERMISSIONS_ME_ITEM = (collection: TCollection, id: TItemId) =>
    `/permissions/me/${encodeURIComponent(collection)}/${encodeURIComponent(String(id))}`
  static readonly ITEMS = (collection: TCollection) => `/items/${collection}`
  static readonly ITEM = (collection: TCollection, id: TItemId) =>
    `${ApiConstants.ITEMS(collection)}/${encodeURIComponent(String(id))}`
  static readonly APP_SETTINGS = '/items/app_settings'
  // TRANSACTIONS_IMPORT: added when the backend endpoint exists (§8)
}
```

The base URL is **not** part of these constants. `api.ts` prefixes it from
`VITE_API_URL` at call time, so demo mode (no base URL) never builds a request.

---

## 5. Phases

> **Status (2026-12-04):** P0–P11 are implemented and pass the gates in §9.4. The one open
> item is the smoke run against the real Go backend (P10), which needs the backend
> `CORS_ALLOWED_ORIGINS` change described there.

Each phase ends with `npm run lint && npm run build && npm test` passing. A phase is done
only when its **Done when** list is true.

```text
P0 bootstrap ─► P1 domain utils ─► P2 HTTP+auth ─► P3 data layer ─► P4 shell
                                                                       │
                     ┌──────────────┬──────────────┬──────────────┬────┘
                     ▼              ▼              ▼              ▼
               P5 dashboard   P6 keuangan    P7 khotib      P8 infaq
                     └──────────────┴──────┬───────┴──────────────┘
                                           ▼
                        P9 management (9a controls+CRUD ─► 9b settings ─► 9c reconcile)
                                           ▼
                        P10 parity tests ─► P11 deployment
```

P5–P8 can run in parallel after P4. Build their manager-only buttons as
`<ManagementControl>` placeholders first, and wire them to the dialog in P9.

### P0: Bootstrap

- Scaffold with Vite `react-ts`. Install only the packages in §2. Configure `vite.config.ts`,
  the tsconfigs, ESLint and Prettier exactly as in `01-project-setup.md`, minus everything
  Tailwind.
- `index.html`: `lang="id"`, `<title>Al-Hakam · Portal Informasi & Transparansi</title>`,
  meta description, `theme-color #0a5a45`, favicon, Google Fonts (Amiri, Plus Jakarta Sans)
  with preconnect. Include the **inline theme bootstrap script** from `index.astro` lines
  21–26, so the first paint has no theme flash.
- Copy `public/` assets.
- `.env.example`: `VITE_API_URL=http://localhost:18080` (the local Go backend; empty means
  demo) with the Astro comment block reworded for the Go API, plus `VITE_PORT=5791`.
- Backend side, done once: add `http://localhost:5791,http://127.0.0.1:5791` to the
  backend's `CORS_ALLOWED_ORIGINS`, then migrate and seed (§1.2.1).
- Replace `AGENTS.md`, which still describes the BPH Migas template, with a project summary
  that points to this plan. Add `docs/` to the repo.
- **Done when:** `npm run dev` serves a blank page with the correct `<head>`, and lint and
  build are clean.

### P1: Pure domain utilities (verbatim)

- Copy `lib/accounting.ts` → `utils/accounting.ts` and `lib/islamic-dates.ts` →
  `utils/islamic-dates.ts` without logic changes.
- Copy the types from `lib/types.ts` → `interfaces/portal.interfaces.ts`. Optionally rename
  the `State` keys to readable view-model names. If you do, use this mapping throughout:
  `tx→transactions`, `cin→incomeCategoryNames`, `cout→expenseCategoryNames`,
  `ex→excludedCategoryNames`, `kjl→kajian`, `kh→khotib`, `hoff→hijriOffset`,
  `upd→lastUpdated`.
- `utils/money.ts`: `formatMoney` (dot thousands) and `maskMoney` (keeps the caret by
  counting digits before it), from `management.ts` lines 196–214.
- `utils/dates.ts`: one `validDate`, replacing the three copies in finance.ts, khotib.ts and
  management.ts. Add `utcDate`, `shiftDate`, `dayLabel`, `displayDate`.
- Port `tests/accounting.test.ts`. Add unit tests for `prayerTimes`, `hijriDate`,
  `nextFriday` and `maskMoney`.
- **Done when:** the ported accounting tests pass unchanged.

### P2: HTTP layer and session (the riskiest part; port `auth.test.ts` first)

- `services/api.ts`:
  - Base URL comes from `VITE_API_URL`, validated as in `apiBaseUrl()`. An empty value means
    `null`, i.e. demo mode.
  - Use native `fetch` with `credentials:'omit'`, `redirect:'error'`, a 10 s abort timeout
    and `Accept: application/json` (no axios; see §3).
  - Map statuses to the exact Indonesian messages (400, 401, 403, 404, 409, 429, other). Map
    timeouts and network errors to their two messages. Read `errors[0].extensions.code`
    into `ApiError.code`. Codes the logic uses: `INVALID_CREDENTIALS` on login, and
    `TOKEN_EXPIRED`/`INVALID_TOKEN` for session expiry (§1.2.7 item 4). The Go backend's
    English `message` is never shown to the user.
  - A 2xx response must contain a `data` key, or the response is invalid. `204` returns
    `undefined`.
- `services/session.ts`: port `lib/auth.ts` lines 15–240 as plain module state, not React:
  - `tokens`, `generation`, `refreshInFlight` keyed by generation.
  - `saveSession`/`readStoredSession`/`dropStoredSession` validate the stored shape and
    tolerate storage that throws.
  - `authorizedRequest(path, init)` implements the refresh-and-retry rules from §3.
  - Emit an `auth-change` event as a small subscribe API, which `useAuthStore` mirrors.
- `services/auth.service.ts`:
  - `login`: rejects if a session is already active. Maps `INVALID_CREDENTIALS`/401 to
    "Email atau kata sandi tidak valid.", then loads `/users/me`.
  - `restoreSession`: refreshes first if the token has expired, then revalidates the user,
    and clears the session with "Sesi tersimpan berakhir…" on failure.
  - `logout`: clears the local session first. If a refresh is in flight, it waits for the
    rotated token and revokes that. If server revocation cannot be confirmed, it throws the
    "telah keluar dari perangkat ini, tetapi…" message.
  - Also implements `getEffectivePermissions` and `getItemPermissions` (collection regex
    check).
- `store/useAuthStore.ts`: `{status:'signed-out'|'signing-in'|'signed-in', user, notice}`.
- Port all 21 cases from `tests/auth.test.ts`. The fetch mocks are kept as-is
  (`vi.stubGlobal('fetch')`).
- **Done when:** every ported auth test passes. Public requests never carry a token. A
  concurrent refresh happens only once. Mutations are never replayed.

### P3: Data layer

- `constants/CollectionConstants.ts`: the collection list, `EDITABLE_FIELDS`, and the Go
  sort and filter allowlists. `EDITABLE_FIELDS` must equal the Go request DTO fields in
  §1.2.6, because the Go decoder rejects unknown keys. The Astro `editableFields` already
  match.
- `services/items.service.ts`, ported from `api.ts`:
  - `queryString`: page and limit validation (limit ≤ 100); `sort` always ends with `id`;
    `filter[f][op]`. In dev builds, assert that every sort and filter field is in the Go
    allowlist, so a bad query fails in tests rather than as `400 INVALID_QUERY` in
    production.
  - `listItemsPage` appends `meta=filter_count`.
  - `listAllItems` pages by 100 until it gets a short page, with a 10 000-page cap.
  - CRUD calls require sign-in and run `cleanPayload`, which rejects fields outside the
    allowlist.
- `services/settings.service.ts`: `readSettings(authenticated)`, `updateSettings`, and
  `parseSettings`.
- `services/portal.service.ts`: `loadPortalState()`.
  - If no base URL is configured, return the cloned fallback data and source `'fallback'`.
    In the fallback, amounts become strings, categories are `[]`, settings are `null`, and
    each verse's `weekOrder` is its index.
  - Otherwise load the 5 collections in parallel, each with its Astro sort, plus settings.
    Then run `normalize` verbatim:
    - Transactions, categories, khotib and verses are **strict**: one bad row fails the whole
      load.
    - Kajian is **lenient**: bad rows are skipped, and rows without a date are kept with
      `date:null`.
    - Apply the sort orders exactly.
    - The Hijri offset must be in −2..2.
- **Drafts (§1.2.8):** `refresh()` reads with the token when `isAdmin`. The store
  subscribes to auth changes, refetches, and clears drafts on sign-out. Add
  `selectPublishedTransactions`.
- `store/usePortalStore.ts`: `{state, status:'loading'|'ready'|'error', error, dataSource}`
  plus `refresh()` with a request-id guard against stale responses. Set `dataSource` in the
  store. Astro set `<html data-data-source>`; keep that attribute too, because the Playwright
  specs may rely on it.
- Port `tests/api.test.ts`.
- **Done when:** the api tests pass and the store loads both demo data and API data.

### P4: App shell and layout

- `styles/global.css`: copy the Astro file verbatim. Then move each Astro `<style>` block
  into its section file, nested under the section root (`#dashboard`, `#keuangan`,
  `#khotib`, `#infaq`, `#mkd`, `#exd`, `#management-dialog`). Remove the `:global(...)`
  wrappers.
  - Nesting reproduces Astro's scoping. Several class names (`.card`, `.ar`, `.tr`,
    `.actions`, `.sub`) are styled differently per section.
  - `KhotibSection.astro` has **two** `<style>` blocks, and the second one overrides the
    first. Port the computed result: keep the second block's rules where they conflict.
- `PortalLayout.tsx`: reproduce the DOM order and the ids and classes in `index.astro`. Then:
  - **Skip link, then header:**
    - Brand link to `/dashboard`.
    - Data-status chip: "Memuat informasi masjid…", the error text with a "Coba lagi" retry
      button, or "◌ Mode pratinjau · Data contoh lokal, bukan laporan resmi" in demo mode.
      Hidden when the message is empty.
    - Theme toggle (`◐`).
    - "Masuk" button, user email, "Keluar" button.
  - **Under the header:** `#auth-status` (the session notice, or "Memeriksa akun…"), then
    `#toast-host`.
  - **Main and below:**
    - `<main id="main">` with all 4 sections.
    - Management dialog and status bar.
    - Footer text, verbatim.
    - Bottom nav with the 4 inline SVG icons and `aria-current="page"` on the active view.
- `usePathView`: picks the view from `location.pathname`. Inactive sections get `hidden`.
  Re-showing the active section after a double
  `requestAnimationFrame` replays the CSS entry animation.
- `useTheme`: the toggle writes `localStorage.theme`. Without reduced motion and with View
  Transitions available, run the circular `clip-path` reveal from the button centre (500 ms
  ease-in-out).
- `LoginDialog`:
  - Native `<dialog>` with email and password, a status line, and "Tutup"/"Masuk" buttons.
  - Submit is disabled while signing in.
  - The password field is cleared on both success and failure.
  - On success, reset the form and close the dialog.
- Logout shows the toast "Anda telah keluar." (success) or the error message.
- When the user signs out, close any open login or management dialog.
- `ToastHost` + `useToastStore`, ported from `lib/toast.ts`:
  - Kinds `success`, `error`, `info`, each with its icon; errors use `role=alert`.
  - Durations: 5 s; 8 s for errors.
  - At most 3 visible; the oldest is dropped.
  - Hovering pauses the timer, and leaving re-arms it at 1.5 s.
  - A 240 ms leave animation.
- Boot: `refresh()` the portal store, then `restoreSession()`, both fire-and-forget.
- **Done when:** the shell is visually identical to Astro at 320 px, 390 px and desktop
  widths, in light and dark themes. Hash navigation and Back/Forward work, and login/logout
  works against the API.

### P5: Dashboard section (`#dashboard`)

Port `DashboardSection.astro` and `scripts/dashboard.ts`.

- **Clock:** `useJakartaClock` ticks every second. Recompute prayers, state rendering and
  the Gregorian date only when the Jakarta date changes. Show the Friday banner (`#fri`)
  when the WIB weekday is Friday.
- **Hero:**
  - Clock `HH:MM:SS` + "WIB".
  - Masehi and Hijriyah dates. The Hijri date uses `state.hoff`.
  - "Data Diperbarui dd MMM yyyy", or "Tanggal pembaruan belum tersedia".
  - The mosque SVG scene, copied as JSX.
  - Total balance. Balances use **all** transactions, including excluded categories.
- **Prayer card:**
  - The timeline covers yesterday, today and tomorrow.
  - The next event drives: icon, name, time, "Jadwal hari ini/besok", and the countdown.
    The label reads "MENUJU TERBIT" before Terbit and "MENUJU SALAT" otherwise.
  - Ring `stroke-dashoffset = 213.6·(1−progress)`.
  - `#sh[data-p]` equals the next prayer's index; the active slot gets `.active` and
    `aria-current`.
- **KPI:** BRI and CASH balances, plus this month's income and expense with excluded
  categories left out. Labels use the Indonesian month name.
- **Verse:** `week = floor((now − Date.UTC(2026,0,4,17)) / 7d)`; the verse shown is
  `verses[mod(week, n)]`. With no verses, show "Ayat pekanan belum tersedia.". The manager
  "Ubah ayat" button opens the current verse for editing, or a create form if the verse has
  no id.
- **Kajian:**
  - List only dated rows with `date ≥ today` (Jakarta), already sorted. If there are none,
    show "Belum ada jadwal kajian mendatang.".
  - Undated rows are rendered **only for managers**, as `.kajian-card.is-undated` cards.
    The whole card is clickable with a "Lengkapi" button.
  - Each card shows Tanggal, Waktu, Pemateri and Tema, with these fallbacks: `—`,
    "Pemateri akan diumumkan", "Kajian rutin".
  - Manager controls: "+ Tambah" and per-card "Ubah".
- **Next Friday:** show a date badge and the khotib name.
  - If no khotib is scheduled: "Khatib akan diumumkan".
  - If the Friday is off: "Libur — tidak ada pelaksanaan Jumat".
  - Show the date and notes, plus a status chip: "Terjadwal" or "Jadwal nonaktif / libur".
- **Spending:** `grouped(tx, ex, 'out', currentMonth)` bars showing
  "Rp … · N%", or "Belum ada pengeluaran bulan ini.".
- **YouTube card:** a static link to `https://www.youtube.com/@alhakambphmigas`.
- **Done when:** the page matches Astro with demo data and with API data, and the tick does
  not re-render the whole section. Split the clock-driven parts into their own components.

### P6: Keuangan section (`#keuangan`)

Port `KeuanganSection.astro` and `scripts/finance.ts`.

- **Year select (`#cy`):**
  - Options are the current Jakarta year plus every year present in transactions, sorted
    descending.
  - The current year is selected on first render.
  - The previous selection is kept when the options are refilled.
- **Category filter:** the union of in-categories, out-categories and the categories used
  by transactions, sorted with the `id` locale. The "Semua kategori" placeholder comes
  first.
- **Filter changes:** any filter change (year, type, via, category, page size, chart month,
  search input) resets the page to 1.
- **Trend chart:**
  - SVG `viewBox 0 0 760 270`.
  - 5 grid lines with compact `id-ID` tick labels.
  - Income and expense polylines with point `<title>`s.
  - Month labels Jan–Des.
  - The values are counted (non-excluded) rows for the selected year and filters.
- **Category breakdown:** income per source and expense per classification, for the
  selected year and an optional month. Each row is "Rp … · N,N%". With no rows, show "Tidak
  ada transaksi yang dihitung pada periode ini.".
- **Hidden totals (`sr-only`):** report income and expense, and the year-end balance over
  all transactions up to Dec 31.
- **Drafts (§1.2.8):** for admin, the table loads with the token and shows a "Draf" chip.
  Every chart, total and the export use published rows only.
- **Table:**
  - **API mode:** server paging through `listItemsPage('transactions', {page, limit,
    sort:'-date,-id', filter, authenticated: isAdmin})`. The filters are: `date _gte/_lte` for the year, `type`,
    `via` and `category` with `_eq`, and `description _icontains`.
  - **Demo mode:** slice the client-filtered list.
  - Guard against stale requests.
  - If a page comes back empty, the page is above 1 and there is no count, step back one
    page.
  - On error, show an error row and a status line, and reveal "Muat ulang transaksi".
  - Wrapper height is `44 + pageSize·58` px.
  - Columns: No, Tanggal (`d MMM yyyy`), type chip plus description, Via, category chip
    (with ".ex" and "Tidak Dihitung" for excluded categories), signed amount, and the
    manager-only "Aksi" column with "Ubah".
  - Pagination text: "Halaman X dari Y · N transaksi", or "Halaman X". Prev and Next are
    disabled at the bounds.
- **Header actions (managers):**
  - A split button: the main part is "Transaksi" (create). The caret opens a menu with
    "Input manual" and "Impor Excel". The menu closes on outside click, on Escape, and after
    a choice.
  - **"Impor Excel" is deferred (§8).** Build the menu with the item present but hidden
    behind a `FEATURE_TRANSACTION_IMPORT` constant (default `false`), so the menu markup and
    CSS are ready. With the flag off, the menu shows only "Input manual".
  - A settings icon button.
- **Export dialog (`#exd`):**
  - Scope options: current page, all, month (of the selected year), or a date range (range
    validated with from ≤ to).
  - Rows are sorted by date descending.
  - The sheet is `Sheet1` in the exact template AOA:
    - Summary row `['', '', '', totalIn, totalOut, totalIn >= totalOut]`.
    - Header row `TANGGAL, SOURCE, KATEGORI, ' UANG MASUK ', ' UANG KELUAR ', Keterangan,
      '', KATEGORI`.
    - Data rows with dates as "d MMMM yyyy" (Indonesian months), plus a category sidebar in
      column H.
  - File name `keuangan-<year>-<scope>.xlsx`.
  - On success, the status line reads "Ekspor N transaksi berhasil disiapkan.". Errors are
    shown inline.
- **Done when:** both paging modes work. The "public finance pagination follows the server
  filter count" spec passes, and the exported file opens in Excel with the same layout as
  Astro's.

### P7: Khotib section (`#khotib`)

Port `KhotibSection.astro` and `scripts/khotib.ts`.

- **Calendar controls:** the year select covers the current year ±10. Twelve month tabs use
  `aria-pressed`. Both default to the current Jakarta year and month.
- **Friday list:** every Friday of the selected month.
  - `.past` marks Fridays before today, `.nx` marks the nearest Friday (with a "Jumat
    terdekat" badge), and `.off` marks Fridays that are off.
  - Each card shows the khotib name, or "Khotib belum dijadwalkan", or the "Libur" text,
    plus the notes.
  - Manager "Ubah" (`edit-khotib-date`) looks up the khotib row by date. If a row exists it
    opens the editor; otherwise it opens a create form with the date prefilled.
- **"Susun Maklumat" (requires sign-in only, no permission check):**
  - When the dialog opens, the date defaults to next Friday. Loading the Friday fills:
    - the khotib name and the off flag from the schedule;
    - the period as date −14 … date −1;
    - Dzuhur time from `prayerTimes`.
    Then the amount fields are auto-filled from `announcementTotals`.
  - The date must be a Friday.
  - Any input clears the generated output and disables "Salin" and "PDF".
  - "Isi Angka dari Data Keuangan" refills the amount fields.
  - Validation rules: integer rupiah only; only the opening balance may be negative; Dzuhur
    must match `HH:MM`; a khotib name is required unless the Friday is marked off; length
    caps 200, 20 000 and 500.
  - The text has six points, built verbatim. Move it into `pages/khotib/utils/announcement.ts`
    and unit-test it.
  - Copy uses the clipboard; on failure it selects the text and tells the user to press
    Ctrl+C.
  - The PDF is A4 portrait, laid out exactly as in `khotib.ts` lines 245–318. That includes
    the punctuation sanitising and the progress bar fill `rgb(22,101,52)`. The file name is
    `Maklumat-Jumat-<date>.pdf`.
- **Done when:** the generated text and PDF match Astro's for the same inputs.

### P8: Infaq section (`#infaq`)

Port `InfaqSection.astro`. The section is static.

- Port the header with the floating ✦/◆ particles, the QRIS card, the BRI card and the note
  linking to `/keuangan`. Keep the QR path generated from the verified QRIS payload.
- **"Simpan Gambar QR":**
  - Serialise the SVG and render it at 16× on a canvas with a 4-module white quiet zone and
    smoothing off.
  - Download it as `QRIS-Infaq-DKM-Al-Hakam.png`.
  - Toasts: "Gambar QR disimpan" or "Gagal menyiapkan gambar".
- **Copy account `037801002324306`:**
  - Use the clipboard, with a textarea `execCommand` fallback.
  - Toasts: "Nomor rekening disalin" or "Salin manual: …".
- **Done when:** both actions work on desktop and mobile Safari and Chrome.

### P9: Management (inline CRUD, settings, reconcile)

This is the largest phase. Split it into three PRs. Excel import is **not** part of it (§8).

#### 9a: Permissions, controls, generic CRUD

- **Permissions** (`management-permissions.ts` → `hooks/usePermissions` + store):
  - The permission cache is keyed by session generation and cleared on every auth change.
  - `requirePermission(collection, action, {itemId, fields, force})` checks four things:
    - the collection is managed;
    - access is not `none`;
    - the fields are covered (`*` covers everything);
    - for `partial` access with an item id, the item-level endpoint is also checked.
  - `hasManagementAccess`: true if any managed collection has create, update or delete
    access other than `none`.
  - When the user signs in, refresh with `force` and publish `{allowed, permissions}`. When
    verification fails, close the dialog and show "Izin pengelolaan tidak dapat
    diverifikasi: …".
- **`<ManagementControl collection action>`** replaces `syncManagementControls` and the
  MutationObserver. It renders its children only when this holds:
  `allowed && access(collection, mappedAction) !== 'none'`. Action mapping:
  - `settings`, `edit`, `edit-current-verse` and `edit-khotib-date` map to `update`.
  - `import` maps to `create` (used only once §8 lands).
  - `settings` is visible when **`app_settings.update` or `categories.update`** is not
    `none`.
  - A signed-in read-only account sees **no** controls. This is a spec.
- **Resources:** copy `resources` and `settingsFields` into `ResourceConstants.ts`.
- **`FieldControl`** kinds: text, textarea, date, select, number (`step`), and money.
  - Money uses `inputMode=numeric` and the caret-preserving mask.
  - `dir="rtl"` applies to the Arabic field.
  - Hints are linked through `aria-describedby`.
- **Resource form:**
  - Title "Tambah/Ubah {title}".
  - Defaults: kajian `time_label` is "Ba’da Zuhur" on create; transaction `status` is
    `published`; date values are cut to `YYYY-MM-DD`.
  - Khotib name gets a `<datalist>` of the distinct existing names.
  - Transaction categories are limited to categories of the matching type or `both`. When
    editing, a historical value is kept and labelled "(riwayat / di luar pilihan)".
  - Changing the transaction type rebuilds the category options and warns when the old
    category is no longer compatible.
- **`validateForm`:** port it verbatim (`management.ts` lines 1169–1276). Main rules:
  - Amount regex: plain digits, or dot-grouped thousands.
  - Amount ≤ int64 max.
  - Khotib dates must be Fridays, and the payload also writes `year/month/day`.
  - Integer `sort`/`week_order`, or `null` when blank.
  - Empty optional strings are sent as `null`.
  - When editing a transaction, its status is carried over.
- **Open-for-edit sequence:** check `read` with the item id, then `update` with the item id
  and fields, then `readItem`, then confirm the session generation is unchanged, then render.
- **Create and save:** check `create`/`update` with the payload fields, record
  `pendingMutation`, then send the write. On success: close the dialog, show the status
  "{title} berhasil disimpan.", and `refresh()` the portal store (a failed refresh gets its
  own message).
- **Delete:** check `delete` with the item id, then `window.confirm("Hapus … ini? …")`.
  - For categories, delete is **blocked** when the category is used by transactions. Usage
    is counted with `filter category _eq name`.
  - Renaming a category that is in use is blocked the same way.
- **Unknown outcome:** a write that fails with a status outside {400, 401, 403, 404, 409,
  429}, a network error or a timeout sets `needsReconcile`. That state disables saving and
  shows "Periksa status terbaru".
- **Management status bar:** `#management-status` is a fixed bar, separate from the toasts.
  Its `role` switches between `alert` and `status`.
- **Role behaviour on Go (§1.2.5):**
  - Admin gets every control. Staff is out of scope.
  - Item permission checks (E7) never fire, because Go never returns `partial`.
- **Done when:** these specs pass: read-only user sees no CRUD; manager creates a
  transaction; kajian CRUD opens from the dashboard; undated kajian is repairable. Also run
  the same flows manually against the local Go backend as `admin`.

#### 9b: Settings dialog (`.is-settings` wide variant)

- Load `app_settings.read` and `categories.read`, then the settings and all categories
  (authenticated).
- **Sections:**
  - Identitas Masjid, Tanggal & Waktu, and Lokasi Salat, with full-width address and
    YouTube fields.
  - **Pengecualian kategori:**
    - Toggles grouped as Pemasukan, Pengeluaran and Keduanya.
    - "Pilih semua"/"Kosongkan" buttons, hidden without `categories.update`.
    - A live summary: "N dari M kategori dikecualikan…".
  - **Kategori:**
    - A count, plus "+ Tambah kategori" (needs `categories.create`).
    - Per-row Ubah and Hapus buttons, gated by **item-level** permission checks.
- **Save:**
  - Send only changed values.
  - Validation: Hijri offset in −2..2; `last_updated` a valid date; latitude in ±90 and
    longitude in ±180; the YouTube URL must be http(s) with no credentials.
  - PATCH each changed category (`is_excluded` only), each with its own permission check.
    Then PATCH the settings once.
  - Re-fetch the settings and categories, and refresh the portal store.
  - If any write had an unknown outcome, verify against the fresh data, and report
    "berhasil diverifikasi" when everything matches.
  - Report results per operation. On partial failure, keep the user's input.
- Re-rendering keeps the dialog's scroll position.
- **Done when:** these specs pass: "settings … PATCH only the changed category"; "settings
  dialog fits a 390px viewport".

#### 9c: Reconcile after an uncertain write

- **When it applies:** a create, update or delete whose result is unknown (network error,
  timeout, or a status outside {400, 401, 403, 404, 409, 429}) sets `needsReconcile` and
  shows "Periksa status terbaru".
- **"Periksa status terbaru":**
  - Clear and refetch permissions (E6). Then inspect `pendingMutation`:
    - **create:** build a filter with `_eq` **only on the collection's filterable fields**
      from §1.2.4, skipping `null` and `''` values. Call `listAllItems` (E8, authenticated),
      then compare the **whole payload** on the client with `sameValue`. This is the fix in
      §1.2.7 item 1. Astro filtered on every payload key, which Go rejects with
      `400 INVALID_QUERY` for kajian, khotib, verses and categories. Field choices:

      | Collection | Filter on |
      | --- | --- |
      | transactions | `date type via category status amount` (skip `description`; compare it on the client) |
      | categories | `name type is_excluded` |
      | kajian_schedules | `date speaker topic` |
      | khotib_schedules | `date khotib_name` |
      | weekly_verses | `reference week_order` |

    - **delete:** E9 returns `404`, which means the delete was applied. A `200` means it was
      not.
    - **update:** E9. If the current item matches the payload, the update was applied; if it
      matches the original, it was not; otherwise show the error asking the user to check
      the item.
  - Keep the settings draft across the re-render, refresh the store, clear
    `needsReconcile`, and show the matching status message.
- **Done when:**
  - Unit tests: each collection's reconcile query uses only allowlisted fields.
  - A Playwright test mocks a network failure on create, update and delete, and each one
    reconciles correctly.

### P10: Parity verification

- Unit tests: all four Astro Vitest suites are ported and passing. Add hook and component
  tests for the finance table, the announcement builder and `ManagementControl`.
- Playwright: copy the three `tests/browser/*.spec.ts` files. Change `playwright.config.ts`
  to build with `VITE_API_URL=http://127.0.0.1:8080 vite build --outDir .test-dist` and
  serve with `vite preview` on port 4329. Rewrite the mocked route base from `:8055` to
  `:8080`; the paths stay the same. Make the mocked bodies match the Go shapes:
  - `amount` as a string;
  - numeric ids;
  - `/users/me` including `name`;
  - role `admin`.

  **14 specs** must pass with no change to their assertions. **Skip** "imports validated
  transactions from the reference workbook format" until §8 ships.
- Smoke run against the real Go backend, with migrations and seed applied:
  - login, refresh after 15 min, logout;
  - public load;
  - finance paging and filters;
  - CRUD as `admin`, including creating a draft and seeing it only while signed in;
  - settings save as `admin`.
- Visual check: run Astro (`:4321`, with `PUBLIC_API_URL=http://localhost:18080`) and React
  (`:5791`) side by side against the same Go backend.
  Compare each view at 320, 390 and 1280 px, in light, dark and system theme, signed out,
  as a read-only user and as a manager.
- **Done when:** both suites pass and the visual check shows no unexplained differences.

### P11: Deployment

- Port the Astro Docker setup:
  - Multi-stage build (deps → verify `tsc -b` + `vitest` → build) on
    `node:22.23.4-alpine`.
  - Unprivileged nginx on 8080 with `/healthz` and an SPA fallback.
  - Build arg `VITE_API_URL`, checked by `docker/verify-public-api-url.mjs`.
- Port `docker-compose.deploy.yml`, `docker-compose.same-origin.yml` (proxies `/api/*`),
  the `Caddyfile` and the `Makefile`.
- Backend: add the React dev origin (`http://localhost:5791`) and the production origin to
  `CORS_ALLOWED_ORIGINS`. The Go default is only `http://localhost:4321`.
- **Done when:** the image builds, `/healthz` returns 200, and the portal works on the same
  origin and on split origins.

---

## 6. Astro quirks to preserve (or decide on before changing)

These behaviours look odd but belong to the current app. Keep them unless a separate
decision changes them.

1. Settings `mosque_name`, `mosque_subtitle`, `address`, `youtube_url`, `prayer_lat` and
   `prayer_lng` are editable but **not rendered**. The header, footer and YouTube link are
   hardcoded, and `prayerTimes` hardcodes −6.2385, 106.82.
2. Khotib `off` is always `false` from the API, because the schema has no such column. The
   maklumat "Libur" checkbox is set manually.
3. Infaq toasts bypass the toast system: plain text, 3 s, no icon or close button. The
   management status bar never auto-clears.
4. The finance summary totals are `sr-only`, so they are computed but not visible.
5. "Susun Maklumat" requires only sign-in (`data-auth`), not a permission check.
6. Delete confirmation uses `window.confirm`, not a styled dialog.
7. The Hijri offset is accepted in −2..2 by `normalize` and settings validation, while
   `hijriDate()` allows ±30.
8. The finance export scope "Halaman saat ini" exports only the rows currently shown, which
   is the server page in API mode.
9. In the fallback (demo) data, categories are `[]` and settings are `null`. Exclusions come
   from the `ex` key in the JSON.

## 7. Open questions

- **Default view URL:** `/` redirects to `/dashboard`; legacy `/#<view>` URLs redirect to the
  matching path.
- **Drafts in totals:** §1.2.8 keeps every total published-only for admin, so the numbers
  match what the public sees. If admin should instead see totals that include drafts,
  change only the selector; no other code changes.

## 8. Excel import (backend-owned, P12)

The Astro client parsed the workbook in the browser and sent one `POST /items/transactions`
per row, stopping at the first failure with no rollback. React instead uploads the file to
the Go endpoint (E15), which parses, validates and checks for duplicates, then inserts every
row or none in one database transaction. The parser is a port of Astro's
`management.ts` L295–385 and lives in the backend
(`internal/service/transaction_import_parser.go`).

**Flow (stateless, two steps, same buttons as Astro):**

1. "Validasi berkas" sends `dry_run=true`. Nothing is written. The preview reads
   `Valid: N baris siap disimpan`, or `Valid: N baris terbaca (X baru, Y duplikat).` with
   the duplicate list and the "Sertakan … duplikat" checkbox.
2. "Simpan transaksi" sends the same file again with `dry_run=false` and
   `include_duplicates`. The server parses and checks it again, so nothing is trusted
   between the two calls. If the file was not validated first, Save validates it, and
   stops when duplicates are found so the user can decide (as Astro did). On success the
   dialog closes, the status bar reads `{n} transaksi berhasil diimpor.` and
   `portalStore.refresh()` runs.

**Response** (`200`, both modes):
`{ dry_run, total, new, duplicates, saved, duplicate_rows: [{ line, date, type, via, category, description, amount, reason: "existing" | "file" }] }`.

**Errors.** `ApiError.details` carries every `errors[]` item. The import view shows the
backend's Indonesian messages only for the `IMPORT_*` codes.

| status / code | when |
|---|---|
| `400 IMPORT_INVALID_FILE` | no file, over 5 MB, not .xlsx, no sheet, no `TANGGAL` header in the first 5 rows, a missing column, more than 500 rows, no rows |
| `422 IMPORT_INVALID_ROWS` | one item per invalid row (`Baris N: …`, `extensions.line`, `extensions.field`), capped at 50 plus a `Dan N kesalahan lainnya.` item. Nothing is written. |

**Workbook rules** (unchanged from Astro unless marked):

- Sheet `Rincian`, else `Sheet1`, else the first sheet.
- Columns `TANGGAL`, `SOURCE` (or `VIA`), `UANG MASUK`, `UANG KELUAR`, `KETERANGAN`,
  `KATEGORI`, matched case-insensitively. When a header repeats, the first one wins.
- Rows without a date are skipped.
- Dates: an Excel serial (respecting `date1904`), `1 Januari 2026`, or `YYYY-MM-DD`.
- Exactly one positive whole-rupiah amount per row; `type` comes from the column it is in.
- Categories must exist and be type-compatible.
- Status is always `published`.
- Changed from Astro:
  - **.xlsx only**; `.xls` is rejected.
  - **Every invalid row is reported**, not just the first.
  - Amount errors carry the `Baris N:` prefix.
  - `25.000,00` is rejected instead of being read as 2.500.000.
  - Line breaks in descriptions become spaces.
  - Duplicates are checked against **all** stored rows (drafts too) and against earlier
    rows of the same file (`reason: "file"`).

**Example workbook.** The highlighted "Unduh template" panel above the file picker (React-only
CSS `.import-template*` in `global.css`) downloads
`public/excel/template-impor-keuangan.xlsx`. It has the sheet `Rincian`, headers in row 2,
live totals in row 1, five example rows and dropdowns for SOURCE and KATEGORI. The category
list beside the table (column H) is ignored on import. It is generated by
`tools/build-import-template.py`, whose category list mirrors the backend seeder
(`internal/seeders/categories.go`). Re-run it when categories change, because a category
missing from the database fails the import.

**Unknown outcome.** On a timeout or 5xx during the commit, Save stays disabled and
"Periksa status terbaru" appears. Because the insert is all-or-nothing, a dry run of the same
file settles it: if the rows that were new are now duplicates, the import happened and the
dialog closes ("Impor sudah tersimpan dan diverifikasi. Tidak perlu mengulangi."). Otherwise
Save is enabled again. `pendingMutation`/`inspectMutation` (single row) are not used.

**Code:**

- Frontend:
  - `services/transaction-import.service.ts`
  - `pages/management/components/ImportForm.tsx`
  - the import section of `managementController.ts` (`openImport`, `validateImport`,
    `saveImport`, `reconcileImport`)
  - `IImportState` in `useManagementStore.ts`
  - `api.ts`: no JSON `Content-Type` for `FormData`, a per-request `timeoutMs` (60 s for
    import), and `ApiError.details`
- Mock and specs: `tests/support/mock-api.ts` parses the multipart upload with
  `@e965/xlsx`. The specs are in `tests/browser/management.spec.ts` (Excel import section).

## 9. As built (implementation record)

### 9.1 Layout differences from §4

- Section styles live in `src/styles/sections/{dashboard,keuangan,khotib,management}.css`
  and are **generated** (§9.2). Infaq has no scoped styles (all in `global.css`).
- Shell components are in `src/components/layout/` (`SiteHeader` + `AuthStatus`,
  `BottomNav`, `SiteFooter`, `DataStatusChip`, `LoginDialog`, `ToastHost`, `NavIcons`).
- `ManagementControl` became `components/management/ManagementButton.tsx`: it keeps the
  `data-management-*` attributes, is shown by `controlVisible()` (port of
  `syncManagementControls`) and calls `useManagementStore.getState().trigger(...)`.
- Management is `pages/management/`: `ManagementSection.tsx` (status bar + dialog),
  `managementController.ts` (flows, ported from `scripts/management.ts`; module state
  `writing` / `needsReconcile` / `pendingMutation` as in Astro), `components/`
  (`FieldControl`, `EditorFields`, `SettingsView`, `ButtonIcon`), `utils/`
  (`validateForm`, `inspectMutation`, `settings`). The controller starts from
  `ManagementSection`'s effect, so `App.tsx` does not import from `pages/`.
- HTTP uses `fetch` (no axios, see §2); there is no `api-client.ts` (envelope helpers are in
  `items.service.ts` / `settings.service.ts`).
- Shared clock: `store/useClockStore.ts` (ref-counted 1 s tick) with `hooks/useClock.ts`.

### 9.2 CSS scoping (1:1 styles)

> Historical: the tool has been removed and the section styles are now edited by hand.

`tools/astro-scope-css.py` reads each Astro component's `<style>` blocks and rewrites
Astro's `[data-astro-cid-*]` scope to
`:is([id="root"], [id="root"] *):not(:where(<dynamic hosts> *))` (per section root). That
selector has the **same specificity** as the attribute Astro adds (+0,1,0 per compound), so
the cascade order and specificity against `global.css` are unchanged. Elements Astro created
at runtime had no cid, so the hosts they were inserted into are excluded
(`SECTIONS` in the tool lists them). `:global()` is unwrapped; `:root`, `html` and `body`
compounds stay unscoped. Run `python3 tools/astro-scope-css.py` after changing an Astro style.

### 9.3 Parity harness

> Historical: the harness has been removed.

`npm run test:parity` builds the Astro app (`:4329`) and the React app (`:4330`) against the
same mocked Go API (`tests/support/mock-api.ts`), with frozen time
(`2026-11-13T10:15:00+07:00`), Google Fonts blocked and animations disabled.

- `tests/parity/parity.spec.ts`: 4 views × anonymous/admin × light/dark × 320/390/1280 px.
- `tests/parity/states.spec.ts`: login, export, maklumat (including identical generated
  text), split menu, empty finance search, every management editor, settings, "+ Tambah
  kategori" from settings, the transaction type warning and the logout toast, × light/dark ×
  390/1280 px.

Each case compares structure, text, a fixed list of computed style properties and rects
(`tests/support/dom-snapshot.ts`), then the React screenshot against the Astro screenshot
(`maxDiffPixelRatio: 0.001`). One retry is allowed: under 8 workers Chromium occasionally
rasterizes text beside the open split menu with grayscale anti-aliasing in one build while
DOM, styles and rects match; such a case is reported as "flaky".

### 9.4 Gates (2026-12-04)

| Gate                                         | Result                                   |
| -------------------------------------------- | ---------------------------------------- |
| `npm run lint`, `npm run build`, format check | clean                                    |
| `npm test` (Vitest)                          | 73 tests, 12 files                       |
| `npm run test:browser` (Playwright, mocked Go) | 23 specs                                 |
| `npm run test:parity`                        | 100 cases (48 views + 52 states)         |
| `docker build` + `docker run --read-only`    | gate runs in the image; `/healthz` 200, SPA fallback, 404 for missing assets, 1-year asset cache |

The browser specs are the three Astro files ported to Go shapes (the Excel import specs
came with P12, §8) plus: transaction type change, delete with confirm, category-in-use delete
block, unknown write outcome → reconcile, khotib date → edit or create, settings
exclusions (select all / clear, single PATCH), wide dialog kept for "+ Tambah kategori",
and two draft specs (visitors never receive drafts; admin sees "Draf" while every dashboard
and finance figure equals the visitor's, and loses the draft at sign-out).

**Not yet run: smoke test against the real Go backend.** It needs
`http://localhost:5791` (dev) or the preview origin in the backend's
`CORS_ALLOWED_ORIGINS` (`.env` in `mosque-management-backend`, currently only `:4321`). The
checklist is in P10.

### 9.5 Recorded deviations from the Astro app

> Closed list: differences made while parity was still required. Later ones are not recorded.

Each is deliberate. The parity harness applies the visible ones to the Astro reference
(`REFERENCE_ADJUSTMENTS` in `tests/support/parity.ts`) so everything else still compares
exactly.

1. **Excel import is parsed by the backend** (§8). The file picker accepts `.xlsx` only
   (help text "(.xlsx)"); every invalid row is listed; the save is all-or-nothing; duplicates
   include drafts and repeats within the file; an unknown outcome is checked with a dry run.
   The parity suite does not open the import dialog, so no reference adjustment is needed.
2. **Exclusion summary is correct on open.** Astro computed it before the toggles were in
   the form, so it read "Tidak ada kategori yang dikecualikan." until the first change.
3. **Login dialog:** it closes on a successful sign-in and stays open on failure (with the
   message and a cleared password). It no longer closes on submit before the outcome is
   known.
4. **Settings draft after reconcile:** restored toggles also update their label
   `data-checked` and the summary (Astro set only `checked`).
5. **Reconcile lookup for an uncertain create** filters only on Go-filterable fields
   (`ResourceConstants.reconcileFilter`), then compares the full payload on the client.
   Astro filtered on every payload key, which the Go API rejects (400).
6. **Permission refresh** ignores a stale response when sessions change quickly (request
   counter); Astro applied whichever answer came last.
7. **Hero illustration:** `MosqueScene.tsx` is redrawn and animated as people walking into the
   mosque, with handwritten styles in `src/styles/sections/mosque-scene.css`. With reduced
   motion it is a still with three people spaced along the path, as in the original prototype;
   Astro stacks them on one spot. It is also no longer dimmed, nor cropped on phones. The
   parity harness empties the scene in both builds (`blankScene`); `tests/browser/mosque-scene.spec.ts`
   covers it instead.
8. **Phone header (up to 620px):** the theme and Masuk/Keluar buttons are one icon capsule
   beside the brand instead of a row of their own; the signed-in email is a third line of the
   brand block, and a long data status no longer hides "Coba lagi". CSS only, handwritten in
   `src/styles/sections/site-header.css`; the buttons keep their text for screen readers. The
   parity harness adds that stylesheet to the Astro page (`adoptPhoneHeader`);
   `tests/browser/layout.spec.ts` covers the layout.

Kept on purpose (Astro behaviour, looks odd): the verified-save message after a settings
save is cleared by the re-render that follows; the management status bar never
auto-clears; see also §6.

### 9.6 Extending

- **View:** add to `VIEWS` in `constants/ViewConstants.ts` and create `pages/<view>/`. If
  it needs its own styles, add `src/styles/sections/<view>.css` and import it in `main.tsx`.
- **Collection / editable resource:** `CollectionConstants.ts` (allowlists from the Go DTO
  and `list_fields.go`), `ResourceConstants.ts` (fields + `reconcileFilter`, checked against
  the allowlist by `inspectMutation.test.ts`), a branch in `validateForm.ts`, a
  `ManagementButton` where it is managed, and fixture rows in `tests/support/fixture-data.ts`.
- **Endpoint:** `ApiConstants.ts` + a service function; UI reaches it through a store or hook.
- **Dialog mode:** extend `TDialogMode`, render the view in `ManagementSection`, and branch
  on the action in `managementController.handleTrigger` (the Excel import, §8, is the
  latest example).
