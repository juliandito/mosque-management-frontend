# Deployable static portal image: the Vite build served by an unprivileged nginx.
# Type check, lint, unit tests and the production build run inside the image build,
# so a broken change fails the build instead of the deployment.
#
#   docker build --build-arg VITE_API_URL=https://api.example.com -t mosque-frontend:local .
#
# VITE_API_URL is inlined into the browser bundle (src/services/api.ts reads
# import.meta.env.VITE_API_URL), so the image must be rebuilt whenever the
# browser-facing API origin changes. The container itself never calls the API:
# the data requests come from the visitor's browser.
#
# An empty VITE_API_URL is allowed and produces the labelled demo-data portal.

# Base images are pinned through build arguments (global ARGs, usable in FROM).
ARG NODE_VERSION=22.23.4-alpine
ARG NGINX_VERSION=1.30-alpine

# ---------------------------------------------------------------------------
# Stage 1 — dependencies (exact lockfile install, shared by the stages below)
# ---------------------------------------------------------------------------
# The Node stages only produce static files, so they run on the build machine
# ($BUILDPLATFORM): `--platform linux/amd64` on Apple Silicon needs no emulation. Only
# the nginx runtime stage is built for the target platform.
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION} AS dependencies

WORKDIR /build

COPY package.json package-lock.json ./

RUN npm ci

# ---------------------------------------------------------------------------
# Stage 2 — gate: type check, lint and unit tests (never shipped)
# ---------------------------------------------------------------------------
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION} AS verify

WORKDIR /build

COPY --from=dependencies /build/node_modules ./node_modules
COPY . .

# Playwright browser and parity coverage need running servers and downloaded
# browsers, so they stay host-side/pre-release steps (npm run test:browser, test:parity).
RUN npx tsc -b && npm run lint && npm test

# ---------------------------------------------------------------------------
# Stage 3 — production build
#
# Inherits from `verify` instead of `dependencies` so the gate above can never be
# skipped: Docker only builds the stages the final image depends on.
# ---------------------------------------------------------------------------
FROM verify AS build

ARG VITE_API_URL=

ENV VITE_API_URL=${VITE_API_URL}

# Refuse to bake an unusable API origin (mirrors apiBaseUrl() in src/services/api.ts).
RUN node docker/verify-api-url.mjs

RUN npx vite build

RUN test -f dist/index.html

# ---------------------------------------------------------------------------
# Stage 4 — runtime: unprivileged nginx, static files only, port 8080
# ---------------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:${NGINX_VERSION} AS runtime

ARG NGINX_VERSION

LABEL org.opencontainers.image.title="mosque-management-frontend" \
      org.opencontainers.image.description="React static portal for the Masjid Al-Hakam BPH Migas mosque management stack" \
      org.opencontainers.image.version="${NGINX_VERSION}"

# The image runs as uid 101 (user `nginx`); only the configuration directory needs
# root during the build. /etc/nginx/extra/ is the mount point for the optional
# same-origin API proxy (docker-compose.same-origin.yml).
USER root
RUN mkdir -p /etc/nginx/extra \
 && rm -f /usr/share/nginx/html/index.html /usr/share/nginx/html/50x.html
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
USER nginx

COPY --from=build /build/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=3s --retries=3 --start-period=5s \
  CMD wget -qO /dev/null http://127.0.0.1:8080/healthz || exit 1

STOPSIGNAL SIGQUIT
