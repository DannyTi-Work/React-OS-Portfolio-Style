# Project Timeline uses live GitHub data with a bundled 10-commit snapshot fallback

Project Timeline fetches README + GitHub commits unauthenticated when the repository is public, and falls back to a committed **Timeline Snapshot** when the repo is private, offline, or rate-limited. The snapshot carries the README roadmap plus only the ten newest commits, so fallback shows page 1 of 1 with the pager disabled; paging (10 per page) works only against live GitHub data. No tokens are ever shipped to the browser.

## Considered Options

- **Live-only public API:** rejected while `DannyTi-Work/React-OS-Portfolio-Style` is private (public API 404) — the app would be empty today.
- **Snapshot-only (up to 100 commits):** rejected for now — larger committed data and manual refresh for every history change; live API gives fresh history as soon as the repo is public.
- **Build-time sync / client token:** rejected — couples deploys to GitHub or leaks a credential; a serverless proxy is out of scope.
