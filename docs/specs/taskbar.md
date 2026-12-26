# Taskbar — milestone spec

> **Status:** Shipped in PR #2 (merge commit `9a03759`, 2026-12-26). Verified locally with 51 Taskbar checks + 82 Note regression checks; live deploy verified 2026-12-26 at https://react-os-portfolio-style.vercel.app/ (see `docs/DEVELOPMENT.md`).
>
> **Amendment:** Middle Taskbar shows opened apps in the order they were turned on (first opened first), not the catalogue order. Closing an app removes its entry immediately; reopening appends it to the end.

Decisions from the grill-with-docs session (2026-12-26). All confirmed by the user ("all yes").

## Direction

- **Active project:** `react_os_portfolio_style`; branch `17-taskbar-application` (renamed from `taskbar` per user) created from `main` (`4626465`, Note app merged via PR #1).
- **Priority lens:** visitor-ready portfolio first.
- **Scope this milestone:** Taskbar only; new branch → PR → merge commit to `main`. Vercel live verification was deferred at merge and completed 2026-12-26 once Vercel was connected (see `docs/DEVELOPMENT.md`).
- **Size:** focused, mergeable increment.
- **Definition of done:** build passes, Playwright checks cover Taskbar behavior, code review clean/no blocking findings, PR merged to `main`.

## Taskbar scope (settled)

### 1. Start menu (left side of Taskbar)
- Trigger: clicking the `DANNY'S OS` logo/brand in the Taskbar opens a menu above the Taskbar.
- Contents: lists all available current apps — Introduction, Contact, Note — with icon + name. No extra items (no settings/search/power) for now.
- Clicking an app opens/focuses it and closes the menu.
- Clicking outside the menu or pressing Escape closes it.
- Registry-driven so future apps can be added easily.

### 2. Click behavior for app entries (Start menu or middle Taskbar)
- Closed / not mounted → open the app.
- Minimized → restore it.
- Already open → focus / raise to front.
- No toggle-minimize on second click.
- Closing an app removes it from the middle Taskbar list until opened again; minimized apps stay listed.

### 3. Middle Taskbar (opened apps)
- Replaces the placeholder "Opened app will show here...".
- Lists every opened app (including minimized ones) in the order they were turned on — first opened first; closing removes the entry; reopening appends it to the end.
- Highlights the focused/topmost app's entry.
- Clicking an entry focuses/restores that app.
- Apps not yet opened do not show.

### 4. Out of scope / deferred
- Right-side weather API (location permission + external API) and calendar/weather popup — later branch.
- Extra Start menu items (settings, search, power).
- Note optional refactors from code review (tracked in `PENDING.md`).

## Implementation notes

- Shell state lives in `src/context/OSContext.jsx` (`OSProvider` wraps Desktop in `Desktop.jsx`): app controllers keyed by app id, `openAppIds` in opening order, `focusedAppId`. Catalogue of id/name/icon is `src/application/applications.js`.
- `useWrapper("<AppId>")` registers an `activate` controller (closed/minimized → `onClick_Open`; open → `onClick_Focus`) and reports `isMounted`. `useControl` reports/clears focus; open/close update `openAppIds` (close removes immediately; reopen appends to the end).
- `clearFocusedApp` hands highlight to `findNextFocusedApp` (highest z-index among apps with `app-control-status="OPEN"`), null only when none remain.
- Start menu outside-click uses a capture-phase document listener so drag/resize `stopPropagation()` doesn't keep the menu open. Close timer (`closeTimerRef`) is cancelled by reopen and only unmounts when status is still `CLOSE`.
- Future apps register by adding an entry to `applications.js` and calling `useWrapper("<id>")`.
- Tests: `tests/taskbar.spec.js` (51 checks); spec review/tech debt tracked in `.ai-memory/PENDING.md`.

## Open questions

None — frontier empty as of 2026-12-26.
