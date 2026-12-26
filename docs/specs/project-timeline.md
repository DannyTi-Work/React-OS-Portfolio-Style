# Project Timeline — milestone spec

> **Status:** Implemented on branch `20-project-timeline` (2026-12-26); review fixes applied. Snapshot fallback, mocked live pagination, and live-failure fallback suites in `tests/project-timeline.spec.js` pass (8 tests / 212 checks total). Live deploy verified 2026-12-26 at https://react-os-portfolio-style.vercel.app/.
> **Amendment (Q5):** the bundled fallback `Timeline Snapshot` holds only the **10 newest commits**; fallback shows page 1 of 1 (pager disabled) until the repo is public and live paging works.

Decisions from the grill-with-docs session (2026-12-26). Confirmed by the user.

## Direction

- **Active project:** `react_os_portfolio_style` (React 19 + Vite 6), branch `20-project-timeline`.
- **Priority lens:** visitor-ready portfolio first.
- **Scope:** Project Timeline only, as its own fourth Application. Project List/Skills is out of scope (later branch), as are weather/calendar, Popup, etc.
- **Size:** focused, mergeable increment (1–2 sessions).
- **Definition of done:** build/lint/`npm test` pass (including a new Project Timeline Playwright suite), code review clean, PR merged to `main`.

## App identity and entry

- **App id:** `ProjectTimeline`; display name **Project Timeline**; window title `[ Project Timeline ]`.
- **Executable:** desktop icon using `public/Assets/Image/Icons/raccoon_light.png`, label "Project Timeline", positioned below Note at `top: 400px; left: 25px`.
- **Registry:** append `{ id: "ProjectTimeline", name: "Project Timeline", icon: "./Assets/Image/Icons/raccoon_light.png" }` after Note in `src/application/applications.js`; add `ProjectTimeline_Wrapper` to `Desktop.jsx`; wrapper calls `useWrapper("ProjectTimeline")`.
- **Shell integration:** Start menu and Taskbar automatically include it; clicking opens/focuses/restores per existing `OSContext` behavior.

## Data source — hybrid (live first, snapshot fallback)

- **No tokens in the browser.**
- **Live attempt first:** unauthenticated GitHub data for `DannyTi-Work/React-OS-Portfolio-Style` (`main` branch):
  - README raw content.
  - Commits API with `per_page=10&page=N` (newest first); read the `Link` header (`rel="last"`) for total pages.
  - Works only once the repo is public; when private/offline/rate-limited the request fails and the app falls back.
- **Fallback: committed Timeline Snapshot** bundled in the repo:
  - README content (the `💡 Ideal` and `✅ Todo List` sections).
  - **Only the 10 newest commits** (date/time, message, SHA). Fallback shows page 1 of 1; Prev/Next are disabled.
- **Refresh:** snapshot is regenerated manually from the repo's README + `gh api` commits when updating (script/tooling optional; snapshot values are committed).
- **Source indicator:** show whether data is live or from the snapshot (e.g. `[ live ]` / `[ snapshot ]`).

## Roadmap / content

- Render only the README's `## 💡 Ideal` and `## ✅ Todo List` sections as markdown, checkboxes intact (read-only task list) via `remark-gfm` added to `react-markdown`.
- Include heading labels for the sections (e.g. `[ Roadmap ]` pane containing `Ideal` + `Todo List`).

## Commits

- Newest first, **10 commits per page**.
- Each commit row: date/time, commit message, short SHA link to the GitHub commit URL (`target="_blank"`, `rel="noreferrer"`).
- Pager at the bottom of the commits pane: **Prev** / **Next** + `Page N of M`; disabled at the boundaries; in snapshot fallback `Page 1 of 1` with both disabled.
- Loading and failure states are handled gracefully (fallback to snapshot on live failure).

## Window layout

- Two-column OS window, ~**860px wide** (with a reasonable min-width), responsive height clamp like Note (`min(640px, calc(75vh - 56px))`, min-height clamp) so it stays above the Taskbar on common laptop screens.
- **Left:** Roadmap pane (Ideas + Todo, scrollable). **Right:** Commits timeline pane with the pager anchored at the bottom.
- Co-located `ProjectTimeline.css` matches existing OS look (borders/accent colors, accessibly scrollable panes, no CSS Modules/Tailwind, avoid inner class names ending `_Title`/`_Display`).

## Out of scope

- Project List / Skills tab or app (next branch).
- Editing README/todos from the app.
- Repo public/private toggle, legacy-domain Vercel relink.
- API tokens/secrets in browser; serverless proxy.

## Verification

- New `tests/project-timeline.spec.js` covering: opening via icon/Start menu, snapshot fallback state + page 1/1 disabled pager, mocked live API path with `sha=main&per_page=10&page=N` query checks + 10-per-page Prev/Next + page indicator, live page-2 failure fallback to snapshot, README checklist rendering, commit time/message/SHA link, accessible keyboard-focusable scroll panes, Taskbar focus integration, no unexpected console errors.
- `npm test`: 8 tests / 212 checks pass (including 35 Project Timeline checks: snapshot fallback, mocked live pagination/query params, live-failure fallback, accessible scroll panes, roadmap checkboxes, links, taskbar focus integration, window fit); `npm run lint` 0 errors; `npm run build` pass.
- Update: `README.md` Project Timeline items checked; `docs/ARCHITECTURE.md`; `docs/GLOSSARY.md`; ADR 0003.

## Open questions

None — frontier empty as of 2026-12-26.
