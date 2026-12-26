# Project List uses live public GitHub data merged with a bundled private-project snapshot

Project List shows GitHub work for `DannyTi-Work` without shipping a token to the browser. It fetches public repositories and per-repo languages from the unauthenticated GitHub API and falls back to a committed snapshot when live data is unavailable. Because `React-OS-Portfolio-Style` is currently private, a successful public response omits it; the loader merges snapshot entries flagged `isPrivate` back into the live list so the portfolio's own project remains visible. Public live entries override matching snapshot entries by repository name.

## Considered Options

- **Live public API only:** rejected while `React-OS-Portfolio-Style` is private — the list would lose the portfolio project on every successful live request.
- **Snapshot only:** rejected — new public repositories and metadata changes would require a manual commit every time.
- **Authenticated API from the browser / server proxy:** rejected — would expose a token or require backend infrastructure outside this static Vite app.
- **Live public API + merge snapshot private entries:** chosen — fresh public data when available, stable private entries while the portfolio repo is private, and a complete snapshot fallback offline/rate-limited.

## Consequences

- Snapshot refresh (`npm run sync:projects`) uses authenticated `gh api` so the snapshot can include private repositories and language breakdowns.
- A private snapshot entry can be stale until the next refresh; once the repository becomes public, live data replaces it automatically.
- No browser tokens are introduced; live requests are limited to public GitHub endpoints.
