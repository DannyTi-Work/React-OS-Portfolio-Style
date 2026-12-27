# Project List — milestone spec

> **Status:** Merged to `main` via PR #9 (merge commit `e3d70bb`, 2026-12-27); 10 tests / 258 checks passing locally and against the live deploy, lint 0 errors, build passing. Live Vercel deploy verified 2026-12-27 (deployment `dpl_HDoczBuDNwFDXZP2fiJHUrPSqSH1`, bundle `/assets/index-CxRk_XML.js`).
>
> **Decisions:** this session's recommended next milestone; all defaults chosen in goal mode (live-first public GitHub data with a private-project snapshot merge).

## Direction

- **Active project:** `react_os_portfolio_style` (React 19 + Vite 6); shipped on `main` (PR #9).
- **Priority lens:** visitor-ready portfolio first.
- **Scope:** one new Application, **Project List**, with two tabs: **Projects** and **Skills**.
- **Size:** focused, mergeable increment (one branch/PR).
- **Definition of done:** build, lint, and `npm test` pass (including a new Playwright suite); docs/README updated; PR merged to `main`; live Vercel deploy verified.

## App identity and entry

- **App id:** `ProjectList`; display name **Project List**; window title `[ Project List ]`.
- **Executable:** desktop icon `public/Assets/Image/Icons/ProjectList_Icon.svg`, label "Project List", positioned below Project Timeline at `top: 525px; left: 25px`.
- **Registry:** append `{ id: "ProjectList", name: "Project List", icon: "./Assets/Image/Icons/ProjectList_Icon.svg" }` after Project Timeline in `src/application/applications.js`; add `ProjectList_Wrapper` to `Desktop.jsx`; wrapper calls `useWrapper("ProjectList")`.
- **Shell integration:** Start menu, Taskbar entries, opening/focusing/restoring follow the existing `OSContext` behavior.

## Data source — hybrid

- **No tokens in the browser.**
- **Live attempt first:** unauthenticated GitHub public repositories for `DannyTi-Work`:
  - `GET https://api.github.com/users/DannyTi-Work/repos?per_page=100&sort=updated` (forks excluded).
  - Per-repository language breakdowns from `https://api.github.com/repos/DannyTi-Work/<repo>/languages`, fetched in parallel; a failed language request falls back to the repo's primary `language`.
  - Only public repositories are visible to unauthenticated requests.
- **Private projects stay listed:** after a successful live request, snapshot entries flagged `isPrivate` that are not in the live response are merged back in, so `React-OS-Portfolio-Style` remains visible while the repository is private. Live entries override snapshot entries by name once a repo is public.
- **Fallback: committed Project List Snapshot** (`src/application/ProjectList/projectListSnapshot.js`) used when live GitHub fails, returns no repositories, is offline, or is rate-limited.
- **Refresh:** `npm run sync:projects` regenerates the snapshot from authenticated `gh api` (`user/repos` + per-repo languages) using the shared normalizer. The in-app **Refresh** button retries the live request.
- **Source indicator:** `[ live ]` or `[ snapshot ]`; omitted while the initial load is in flight.

## Projects tab

- Scrollable, keyboard-focusable region (`role="region"`, labelled, `tabIndex={0}`).
- Project cards show: repository name, optional `private` badge, description, topics when present, language breakdown chips with percentages, star count, last updated date, and links (**GitHub** always; **Live site** when the repo has a homepage). External links use `target="_blank"` + `rel="noreferrer"`.
- Loading state (`Loading projects...`), empty state (`No projects available.`).

## Skills tab

- Aggregates the language breakdowns across the current project list into a ranked skill list (sorted by total bytes, then name).
- Each skill row shows the skill name, project count, overall share percentage, a proportional bar, and the project names contributing it.
- Empty state: `No skills available.`

## Window layout and accessibility

- OS window around 860px wide with the same responsive height clamp as Project Timeline (`min(620px, calc(75vh - 56px))`, `min(460px, calc(75vh - 56px))` min-height) so it stays above the Taskbar.
- Toolbar with accessible tabs (`role="tablist"`, buttons with `role="tab"`, `aria-selected`, `aria-controls`, arrow-key navigation), source marker, and Refresh button.
- Scroll surfaces use `scrollbar-width: thin` and the neutral `--application-scrollbar-thumb-color`; focusable panes use the shared 2px blue-7 inset ring; buttons use the shared focus/link/control tokens.
- Co-located `ProjectList.css`; avoid inner class names ending `_Title`/`_Display`/`_Name`/`_Action`.

## Verification

- New `tests/project-list.spec.js` covering: snapshot fallback (2 snapshot projects, source marker, cards, private badge, links, language chips), tab switching to Skills + aggregated skills, loading state + mocked live repos/languages + live source + refresh, live merge retaining private snapshot entry, accessible tabs/keyboard focus/scroll region, Start menu/Taskbar integration, window fit at 1366×768, no unexpected console/page errors.
- Update affected shell tests for the fifth app (`taskbar`, `project-timeline`, `style-consistency`).
- `npm run lint`, `npm run build`, `npm test`, live smoke check and production verification after merge.

## Out of scope

- Editing GitHub repos or syncing user-owned metadata from the app.
- Private repository access from the browser or server-side proxy / tokens.
- Curated portfolio case studies beyond GitHub repository metadata and description overrides for empty repo descriptions.
- Offline mutation/queueing, project filtering/search, and additional Ideal apps.
