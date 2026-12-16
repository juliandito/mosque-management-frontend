# Masjid Al-Hakam BPH Migas — portal (React)

Portal Informasi dan Transparansi Pengelolaan Masjid: dashboard, Keuangan, jadwal khotib,
infaq, plus inline management for signed-in admins. React 19 + Vite + Zustand, served as
static files; all data comes from the Go API (`mosque-management-backend`).

This app replaces the Astro portal (`mosque-management-client`) with the same UI and
behaviour; see `docs/astro-to-react-migration.md`.

## Run locally

Requirements: Node 22.23.4 (`.nvmrc`), the Go backend on `http://localhost:8080`.

```bash
cp .env.example .env          # VITE_API_URL=http://localhost:8080
npm ci
npm run dev                   # http://localhost:5791
```

Backend (in `../mosque-management-backend`): migrate and seed, then add the portal origin
to `CORS_ALLOWED_ORIGINS` in its `.env`, for example
`CORS_ALLOWED_ORIGINS=http://localhost:5791,http://127.0.0.1:5791`.

```bash
go run ./cmd/migrate -action up && go run ./cmd/seed -mode all
```

Leave `VITE_API_URL` empty to run the portal on the labelled demo dataset without a backend.

## Tests

```bash
npm run lint && npm run build && npm test   # gate for every change
npx playwright install chromium             # once
npm run test:browser                        # Playwright against a mocked Go API
npm run test:parity                         # pixel/DOM parity against the Astro build
```

`test:parity` builds `../mosque-management-client` as the reference; both builds use the same
mocked API and frozen time (Friday 13 November 2026, 10:15 WIB).

## Release and deploy

Production images (this app and the Go backend) are built, versioned and pushed together
from the backend repository: `make release TAG=1.0.0` in `../mosque-management-backend`.
The full steps (versioning, GHCR, VPS deploy, rollback) are in
[`../mosque-management-backend/docs/release.md`](../mosque-management-backend/docs/release.md).

The image builds and tests the app, then serves `dist/` from an unprivileged nginx on port
8080 with `/healthz`. `VITE_API_URL` is baked in at build time; rebuild when it changes.

Standalone deploy on a single host, without the shared VPS proxy:

```bash
cp .env.example .env          # VITE_API_URL=https://api.example.com
make deploy                   # docker compose -f docker-compose.deploy.yml up -d --build --wait
make health                   # curl http://127.0.0.1:8791/healthz
```

- **Split origins (default):** portal and API on their own hosts; `Caddyfile` terminates TLS
  for the portal (`127.0.0.1:8791`). Add the portal origin to the backend's
  `CORS_ALLOWED_ORIGINS`.
- **Single origin:** `make same-origin` mounts `docker/nginx/api-proxy.conf`, which forwards
  `/api/*` to `backend:8080` on the `mosque_net` network. Build with
  `VITE_API_URL=https://portal.example.com/api`.

The host port defaults to 8791 (`FRONTEND_PUBLISHED_PORT`) because the Go API uses 8080.
