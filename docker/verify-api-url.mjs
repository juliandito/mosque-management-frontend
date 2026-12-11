#!/usr/bin/env node
// Build-time guard for VITE_API_URL (run by the `build` stage of the Dockerfile).
//
// The value is inlined into the browser bundle and parsed by apiBaseUrl() in
// src/services/api.ts, which requires an absolute http(s) URL without credentials,
// query or fragment. Rejecting a bad value here fails the image build instead of
// shipping a bundle that cannot reach the API.
//
// An empty value is valid: it produces the labelled demo-data portal.
const raw = (process.env.VITE_API_URL ?? '').trim()

if (!raw) {
  console.warn('[build] VITE_API_URL is empty: shipping the demo-data portal.')
  process.exit(0)
}

let url
try {
  url = new URL(raw)
} catch {
  console.error('[build] VITE_API_URL must be an absolute URL, for example https://api.example.com')
  process.exit(1)
}

if (
  !['http:', 'https:'].includes(url.protocol) ||
  url.username ||
  url.password ||
  url.search ||
  url.hash
) {
  console.error('[build] VITE_API_URL must be http(s) without credentials, query or fragment')
  process.exit(1)
}

console.log(`[build] API origin baked into the bundle: ${url.href}`)
