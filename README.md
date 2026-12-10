# PoultryGuard

A browser-only React, TypeScript, Vite, and Fluent UI workspace for poultry farm operations. All records and simulated partner/sync workflows are fictional and stay in this browser; the app makes no network, AI, provider, or backend calls. Forecasts are estimates, health indicators are non-diagnostic, partner records are evidence rather than certification, and finance/insurance decisions remain independent.

## Run locally

```powershell
npm install
npm run dev
```

The app persists changes in browser `localStorage` (`poultryguard-state`) and remembers theme/language preferences. Use **Settings → Reset local demo** to restore the original synthetic records. Do not enter real personal, medical, financial, or farm data.

The development-only data-state control lets you view `data`, `loading`, `empty`, and `error` presentations without deleting saved records.

## Funder preview PWA

The app can be installed from a supported browser and caches its application shell for offline use. Farm records remain fictional and local to each browser; this preview has no shared accounts, backend, or live farm data.

To deploy from a new public GitHub repository, create the repository with the contents of this folder at its root, push them to `main`, enable **Settings → Pages → GitHub Actions**, and let the `Deploy funder preview` workflow publish it. The workflow derives the project base path from GitHub Pages and preserves direct SPA routes. The resulting URL is shown in the workflow deployment environment.
