.DEFAULT_GOAL := help

COMPOSE := docker compose
COMPOSE_DEPLOY := $(COMPOSE) -f docker-compose.deploy.yml
COMPOSE_SAME_ORIGIN := $(COMPOSE) -f docker-compose.deploy.yml -f docker-compose.same-origin.yml
FRONTEND_PUBLISHED_PORT ?= 8791
COMPOSE_NETWORK ?= mosque_net
HEALTH_URL ?= http://127.0.0.1:$(FRONTEND_PUBLISHED_PORT)/healthz

.PHONY: help image deploy up down status logs shell health check-network \
        same-origin same-origin-down dev build preview test test-browser test-parity

help:
	@printf '%s\n' \
		'Deployment (built image, docker-compose.deploy.yml, see README.md):' \
		'  make deploy             Build and start the portal on 127.0.0.1:$(FRONTEND_PUBLISHED_PORT), wait for health' \
		'  make image              Build the image without starting it' \
		'  make up                 Start the existing image and wait for health' \
		'  make down               Stop and remove the container (nothing is persisted)' \
		'  make status             Show container status' \
		'  make logs               Follow container logs (Ctrl+C to exit)' \
		'  make shell              Open a shell inside the running container' \
		'  make health             Curl the liveness endpoint ($(HEALTH_URL))' \
		'' \
		'Single-origin overlay (shape B, needs the Go backend on $(COMPOSE_NETWORK)):' \
		'  make same-origin        Build and start with nginx proxying /api/* to backend:8080' \
		'  make same-origin-down   Stop the overlay stack' \
		'' \
		'Local development:' \
		'  make dev                Vite dev server' \
		'  make build              Lint, unit tests and production build' \
		'  make preview            Build and preview' \
		'  make test               Lint and unit tests' \
		'  make test-browser       Playwright specs (needs: npx playwright install chromium)' \
		'  make test-parity        DOM/pixel parity against the Astro build in ../mosque-management-client'

image:
	$(COMPOSE_DEPLOY) build

deploy:
	@test -f .env || { printf '%s\n' 'Missing .env: copy .env.example to .env and set VITE_API_URL first.' >&2; exit 1; }
	$(COMPOSE_DEPLOY) up -d --build --wait --wait-timeout 300
	$(COMPOSE_DEPLOY) ps

up:
	@test -f .env || { printf '%s\n' 'Missing .env: copy .env.example to .env and set VITE_API_URL first.' >&2; exit 1; }
	$(COMPOSE_DEPLOY) up -d --wait --wait-timeout 180

down:
	$(COMPOSE_DEPLOY) down

status:
	$(COMPOSE_DEPLOY) ps

logs:
	$(COMPOSE_DEPLOY) logs -f --tail=100

shell:
	$(COMPOSE_DEPLOY) exec frontend /bin/sh

health:
	@curl -fsS "$(HEALTH_URL)" && printf '\n'

check-network:
	@docker network inspect "$(COMPOSE_NETWORK)" >/dev/null 2>&1 || { \
		printf '%s\n' \
			'Network $(COMPOSE_NETWORK) not found.' \
			'Start the Go backend on that network first, or set COMPOSE_NETWORK.' >&2; exit 1; }

same-origin: check-network
	@test -f .env || { printf '%s\n' 'Missing .env: copy .env.example to .env and set VITE_API_URL to the portal /api origin first.' >&2; exit 1; }
	$(COMPOSE_SAME_ORIGIN) up -d --build --wait --wait-timeout 300
	$(COMPOSE_SAME_ORIGIN) ps

same-origin-down:
	$(COMPOSE_SAME_ORIGIN) down

# ---------------------------------------------------------------------------
# Host-side development (no Docker)
# ---------------------------------------------------------------------------

dev:
	npm run dev

build:
	npm run lint && npm test && npm run build

preview:
	npm run build && npm run preview

test:
	npm run lint && npm test

test-browser:
	npm run test:browser

test-parity:
	npm run test:parity
