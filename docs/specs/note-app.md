# Note App — milestone spec

> **Status:** Shipped in PR #1 (merge commit `4626465`, 2026-12-26); live deploy verified 2026-12-26 at https://react-os-portfolio-style.vercel.app/ (see `docs/DEVELOPMENT.md`). Verified with Playwright checks locally and on the live site.

Decisions from the grill-with-docs session (2026-12-26) plus the agreed flaw fixes and code-review fixes. Every item below was confirmed by the user.

## Direction

- **Active project:** `react_os_portfolio_style` (React 19 + Vite 6), not the vanilla `WebOS_Portfolio`.
- **Priority lens:** visitor-ready portfolio first.
- **Branch:** `16-note-application` ships **Note only** (plus base housekeeping). Other features wait for their own branches.
- **Size:** focused, mergeable increment for one or two working sessions.
- **Definition of done:** merged to `main` via GitHub PR and verified on the live Vercel site.
- **Landing:** PR from `16-note-application` → `main`, merge commit (not squash).

## Note app scope (settled)

### Functionality

- **Persistence:** IndexedDB-backed notes in `DannyOS_DB` (v2), replacing the old `Note_DB_Controller.js` stubs and the removed `DB_Initialize.js` demo. Stores: `notes` (id, title, content, createdAt, updatedAt) and `noteImages`. Legacy `TestUser` store dropped on upgrade.
- **CRUD:** create, read, update, delete.
- **Seed:** on first database creation only (oldVersion < 2), insert one short welcome note (explains the app and that notes stay in the browser). If the visitor deletes every note, the list stays empty — no re-seed.
- **Create:** one click on New Note creates an "Untitled" note, selects it, and opens Edit mode with the title ready to type. Clicking New Note while on an untouched blank "Untitled" note reuses it instead of creating another.
- **Sidebar list:** note title and date/time, highlight the current note.
- **Sidebar collapse:** collapses fully; the expand/collapse toggle lives in the Note window title bar next to minimize/maximize/close. Collapse state is visual only (not persisted).
- **Content pane:** opens in **Read mode** by default (rendered markdown via `react-markdown`); an Edit/Read toggle switches into editing.
- **Auto-save:** debounced on change in Edit mode (~450ms); no Save button. The note's displayed date/time updates on save. Pending edits flush on blur, note switch, mode toggle, unmount, `visibilitychange` hidden, and `pagehide`; edits are also mirrored to a `localStorage` draft reconciled into IndexedDB when Note next opens so a reload inside the debounce window keeps the text.
- **Images:** uploaded in Edit mode. Stored as Blobs in a dedicated IndexedDB object store (`noteImages`); the note markdown holds a short reference (`![alt](note-image:<id>)`) that the renderer resolves. Images are owned by the note: deleting the note deletes its image records. Auto-save must **not** sweep unreferenced images (an image temporarily cut from markdown must survive); old orphans (>24h, unreferenced or note missing) are cleaned when Note opens. Uploads reject non-images and files over 10 MB with clear error messages in the banner. Rendered inline in Read mode only — no click behavior, no Popup.
- **Delete:** unified selection flow — a "Select" button toggles selection mode with checkboxes on note rows; "Delete (n)" and "Cancel" actions appear; confirmation dialog before deleting. Covers single and bulk delete. No per-row trash icon.
- **Window height:** responsive — `min(700px, calc(75vh - 56px))` so the Note window stays above the Taskbar on 1366×768, 1440×900, and 1920×1080 viewports.

### Deferred / out of scope for this branch

- Taskbar placeholder text "Opened app will show here..." removal.
- Popup window component / click-image popup.
- Weather, Start menu, open-app taskbar list, toast notifications, boot animation, login screen, Project Timeline app, Project List app, Pokédex/game/OS settings ideas.

## Housekeeping (already done in base commit `9117b70`)

- `.gitattributes` (`* text=auto eol=lf`), line ending normalization, `AGENTS.md` committed, `.ai-memory/` ignored.

## Technical notes

- `react-markdown` dependency; tests in `tests/{note-full,note-edges,fixes}.spec.js`; CI/lint guardrails added in PR #3 (see `docs/DEVELOPMENT.md`).
- Vercel live deploy verified 2026-12-26 on `main` (`16510df`, PR #7): https://react-os-portfolio-style.vercel.app/ serves the current build and `npm run smoke:live` passes.

## Open questions

None.
