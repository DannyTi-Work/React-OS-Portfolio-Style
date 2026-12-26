# Architecture — Danny's OS Portfolio

## Shell and window pattern
- Entry: `index.html` → `src/main.jsx` → `src/Desktop.jsx` (mounts `OSProvider`, `Taskbar` + `*_Wrapper`s).
- Shell state: `src/context/OSContext.jsx` (`OSProvider` wraps Desktop) holds registered app controllers, opened app ids, and `focusedAppId`. `openAppIds` keeps the order apps were opened (first opened first; reopening after close appends to the end). `src/application/applications.js` is the app catalogue (id, name, icon) used by the Taskbar Start menu and middle entries.
- New app MUST follow: `src/application/<Name>/X_Wrapper.jsx` + `X_App.jsx` + `X_Executable`. See `src/application/Note/Note_Wrapper.jsx`.
- `X_Wrapper` MUST call `useWrapper("<AppId>")` matching an entry in `applications.js`; it returns `{appRef, iconRef, isMounted, onClick_Open/Close/Minimize/Maximize/Focus}`. Render `X_Executable ref={iconRef}` always, `X_App ref={appRef}` only when `isMounted`. App ids are `"Introduction"`, `"Contact"`, `"Note"`, `"ProjectTimeline"`.
- `useWrapper` registers an `activate` controller per app (`closed/minimized → open/restore`, `open → focus`) and reports `isMounted` to `OSContext`; `useControl` reports focus (`reportAppFocused`) and clears it on minimize/close.
- `OpenFunction.js` cancels `CloseFunction.js`'s 300ms unmount timer via the shared `closeTimerRef`; the close timeout only unmounts when `app-control-status` is still `CLOSE` (so reopening during the close animation keeps the app open).
- Window logic lives in `src/hook/`: `useWrapper` composes `useControl` + `useDragAndResize`. `useControl` drives visibility via `app-control-status` data attr (`OPEN/CLOSE/MINIMIZE`).
- `useControl` is called in `useWrapper`, `DraggableApp`, and `ResizableApp` (each takes `appId`); focus listeners use one stable `onClick_Focus` callback so minimize/close remove the exact listener that open added.
- Hook logic in `src/hook/` must follow Rules of Hooks naming (e.g. `useDraggableApp`, `useResizableApp`, `useDraggableIcon`); ESLint enforces `react-hooks/rules-of-hooks`.

## Taskbar
- `src/application/Taskbar/Taskbar.jsx`: brand button toggles the Start menu (lists every app in `applications.js`; closes on app click, outside click, Escape — the document mousedown listener uses capture phase so app drag/resize `stopPropagation` does not leave the menu open).
- Middle area lists opened apps in the order they were opened (first opened first) with the focused app highlighted (`Taskbar_Application_Entry_Active`); clicking calls `activateApp(appId)`.
- Closing an app removes its entry immediately and reopening appends it to the end. Minimizing/closing the focused app hands the highlight to the topmost remaining OPEN app (`findNextFocusedApp` in `OSContext.jsx`), cleared only when none remain.

## Note app
- Persistence: `src/database/Note_DB/Note_DB_Controller.js` owns IndexedDB `DannyOS_DB` v2 (`notes` store keyed by autoIncrement `id`; `noteImages` store keyed by string `id` with a `noteId` index). A single welcome note is seeded in `onupgradeneeded` (oldVersion < 2); deleting all notes does not re-seed. The DB opens lazily via a cached promise; `DB_Initialize.js` no longer exists.
- Images are Blobs in `noteImages`, referenced in markdown as `![alt](note-image:<id>)`. `Note_App.jsx` resolves them with a custom `urlTransform` (react-markdown strips unknown protocols by default) plus a custom `img` component. Deleting a note deletes its images. **Auto-save never sweeps unreferenced images** (an image temporarily cut from markdown must survive); `cleanupOrphanImages()` runs once when Note opens and deletes only images older than 24h that are unreferenced or belong to a missing note. Uploads validate every selected file (`validateNoteImage`, non-images and >10 MB rejected) before storing any, and roll back stored records if a later add fails.
- `Note_App.jsx` opens in Read mode (react-markdown); Edit mode auto-saves on a 450ms debounce and also flushes on blur, note switch, mode toggle, unmount, `visibilitychange` (hidden), and `pagehide`. Every edit additionally mirrors to `localStorage` key `DannyOS_Note_Draft`; on Note open the draft is reconciled into IndexedDB so a reload inside the debounce window keeps the text (the draft is only cleared after a successful write).
- Window height is responsive: `min(700px, calc(75vh - 56px))` so the bottom stays above the Taskbar on 1366×768 and 1440×900 screens. Restored/session rects are clamped in `useSaveRect.js` (`clampRectToViewport` / `clampComponentRect`) against the viewport and Taskbar, and `useWrapper.js` re-clamps an open app on window resize. An untouched blank "Untitled" note is reused rather than creating another when "+ New Note" is clicked again.

## Project Timeline
- `src/application/ProjectTimeline/` (`ProjectTimeline_App.jsx`, `ProjectTimeline_Wrapper.jsx`, `ProjectTimeline.css`, `timelineData.js`, generated `timelineSnapshot.js`); app id `"ProjectTimeline"`, icon `raccoon_light.png` at desktop slot `top: 400px`.
- **Hybrid data source:** `timelineData.js` tries unauthenticated GitHub (`raw.githubusercontent.com/.../main/README.md` + `api.github.com/repos/DannyTi-Work/React-OS-Portfolio-Style/commits?sha=main&per_page=10&page=N`) and falls back to `TIMELINE_SNAPSHOT` when the repo is private, offline, or rate-limited. No browser tokens. `Link: rel="last"` gives live total pages; snapshot fallback is page 1 of 1 with Prev/Next disabled.
- UI: two-column window (Roadmap left, Commits right), README `💡 Ideal` + `✅ Todo List` sections rendered via `react-markdown` + `remark-gfm` (read-only checkboxes), 10 commit entries per page with date/time, message, short SHA link, source marker `[ live ]` / `[ snapshot ]`, bottom pager.
- Snapshot refresh: `npm run sync:timeline` (`scripts/sync-timeline-snapshot.mjs`) reads local `README.md` + the 10 newest commits via `gh api` (needs `gh` auth/private-repo access) and rewrites `timelineSnapshot.js` (10 commits max by design).
- Tests: `tests/project-timeline.spec.js` covers fallback snapshot, mocked live API pagination and query params, live page-2 failure fallback, roadmap checkboxes, commit links, accessible scroll panes, Start menu/Taskbar focus integration, window fit.
- Shared date formatting (`[ DD/MM/YYYY | HH:MM:SS ]` and `[date, time]` parts) lives in `src/util/formatDateTime.js` for Note, Taskbar, and Project Timeline; `timelineData.js` owns the GitHub repo/branch/page-size constants and commit normalization used by the app, snapshot sync script, and tests.

## Styling and gotchas
- Styles: globals in `src/style/` + `Desktop.css`; per-app `<Name>.css` co-located (e.g. `Note.css`). No CSS Modules, no Tailwind.
- `.Global_Application_Setting` matches inner classes by suffix: `[class$="_Title"]`, `[class$="_Display"]`, `[class$="_Name"]`, `[class$="_Action"]`. Never end an inner class name with `_Title` or `_Display` (use e.g. `Note_Read_Heading`, `Note_List_Label`), and use `data-*` attributes for state modifiers (e.g. Note uses `data-sidebar-hidden="true"`) instead of appending another class that breaks the `_Display` suffix.
- `react-markdown` v10: unknown URL schemes (like `note-image:`) are stripped by `defaultUrlTransform`; pass a custom `urlTransform` to preserve them.
- `src/context/ThemeContext.jsx` is empty — do not import/use it. Use `src/context/OSContext.jsx` (`useOS`) for shell/app registry state instead; `useControl` requires `useOS`, so all wrappers must sit under `OSProvider`.
- Never import from `TEMP/` (legacy vanilla-JS prototype) or `dist/` (build output); both are not part of the app. `src/TEMP` is also gitignored.
- No `vite.config.*` — Vite defaults apply.
