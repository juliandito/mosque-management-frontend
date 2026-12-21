# AGENTS.md — Masjid Al-Hakam portal (React)

Public portal and inline management for Masjid Al-Hakam BPH Migas: dashboard, finance
(Keuangan), Friday khotib schedule, infaq. It talks only to the Go API in
`../mosque-management-backend`.

It began as a port of the Astro app in `../mosque-management-client`. That migration is
finished and the Astro app is no longer a reference. `docs/astro-to-react-migration.md` is kept
as history (§8 Excel import and §9 as-built notes are still useful); where it conflicts with
this file, this file wins.

## Ground rules

1. **This app is its own source of truth.** Markup, styles, text and flows may change freely;
   nothing has to match the Astro app, be changed there too, or be recorded as a deviation.
   Cover changed behaviour with unit tests or `tests/browser` specs. UI text stays Indonesian.
2. **No Tailwind/DaisyUI.** Styles are plain CSS in `src/styles/global.css` and
   `src/styles/sections/*.css`, edited by hand (see "Styles").
3. **Drafts:** `admin` and `staff` see draft transactions in the finance table only (chip "Draf");
   every total, chart, export and maklumat uses `selectPublishedTransactions`.
4. **Roles:** anonymous visitors, `staff` and `admin` are supported. Content controls follow the
   permission map from the Go API; only `admin` edits the app settings and sees the Pengguna
   (user management) view.

## Commands

```bash
npm run dev            # Vite dev server (VITE_API_URL from .env; empty = demo data)
npm run lint           # ESLint, including the layering rules
npm run build          # tsc -b && vite build
npm test               # Vitest unit tests
npm run test:browser   # Playwright specs against a mocked Go API (tests/support/mock-api.ts)
python3 tools/build-import-template.py   # regenerate the Excel import example (needs openpyxl)
```

Every change must pass `npm run lint && npm run build && npm test`; UI changes also
`npm run test:browser`.

## Architecture

```
main.tsx → App.tsx (session/portal sync, boot refresh) → router → layouts/PortalLayout.tsx
  PortalLayout renders every view from VIEWS (path routes; sections stay mounted),
  the shell (components/layout/*), and pages/management (dialog + status bar, mounted once).

pages/<view>/            Section component + components/ + hooks/ + utils/ (pure, unit-tested)
store/                   Zustand: auth, portal (data + drafts), toast, clock, management
services/                framework-free: api.ts (fetch) → session.ts (tokens, refresh)
                         → items/settings/permissions/portal services
constants/               registries (below)
```

Layering is enforced by ESLint: pages/components/layouts never import `services/api` or
`services/session`; services never import React, stores or UI.

Management (`pages/management`): sections render `ManagementButton`
(`components/management/ManagementButton.tsx`) with `action` + `collection`; the button is
shown by `controlVisible` (permissions) and calls the store `trigger`. `managementController.ts`
owns the flows (open create/edit, delete, save, settings, reconcile) and keeps module state
(`writing`, `needsReconcile`, `pendingMutation`).

## Registries (where to add things)

| To add…                 | Edit                                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| a view                  | `constants/ViewConstants.ts` entry + `pages/<view>/` (+ `styles/sections/<view>.css`, imported in `main.tsx`)                                |
| an admin-only view      | the same `ViewConstants.ts` entry with `adminOnly: true` (`pages/pengguna`): hidden in the nav and not mounted for anyone else |
| a collection            | `constants/CollectionConstants.ts` (editable/sortable/filterable = Go DTO + `list_fields.go`), wire type in `interfaces/`                     |
| an editable resource    | `constants/ResourceConstants.ts` (fields, `reconcileFilter` ⊆ filterable) + a branch in `pages/management/utils/validateForm.ts`              |
| a searchable field      | long or growing lists only: `kind: 'search-select'` in `ResourceConstants.ts` + options in `EditorFields.tsx`; elsewhere `components/ui/SearchableSelect.tsx` |
| an endpoint             | `constants/ApiConstants.ts` + a service function                                                                                              |
| a confirmation          | `await confirmAction({ title, message, confirmLabel, tone })` from `store/useConfirmStore.ts`, never `window.confirm` in new code |
| a management dialog mode | `TDialogMode` in `store/useManagementStore.ts` + its view in `ManagementSection.tsx` (e.g. Excel import, doc §8)                             |
| a feature flag          | `constants/FeatureFlags.ts` (`FEATURE_TRANSACTION_IMPORT` shows "Impor Excel"; the workbook is parsed by the Go API, doc §8)                 |

## Styles

`src/styles/global.css` holds the theme tokens (light and dark), layout, shared components and
the infaq section. `src/styles/sections/*.css` holds one file per section, plus
`mosque-scene.css` (hero illustration) and `site-header.css` (phone header). `main.tsx` imports
them in cascade order: `global.css` first.

Use the tokens (`--gr`, `--sf`, `--tx`, …) rather than fixed colours so both themes work, and
check 320px and 390px widths.

`dashboard.css`, `keuangan.css`, `khotib.css` and `management.css` carry long
`:is([id="…"], …):not(:where(…))` selectors left by the port. They are ordinary CSS now: edit
them in place. New rules can use plain selectors such as `#dashboard .x`; check that they win
over the long ones, which add one class of specificity per compound.

## Naming

Interfaces `IName`, types `TName`, components PascalCase, hooks `useName`, constants
`UPPER_SNAKE_CASE`, registries `XxxConstants.ts`.

## Environment

`VITE_API_URL`: browser-facing Go API origin (absolute http(s), no path prefix needed;
empty = labelled demo data). `VITE_PORT`: dev server port (default 5791). The backend must
list the portal origin in `CORS_ALLOWED_ORIGINS`.
