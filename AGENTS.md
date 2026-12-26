# AGENTS.md — web-os-portfolio-style

## Commands
- `npm install` — install deps (`node_modules/` exists; rerun on dep change).
- `npm run dev` — dev server (default `http://localhost:5173`; also in `.vscode/launch.json`).
- `npm run build` then `npm run preview` — production verify (`dist/` is gitignored build output).
- `npm run lint` — ESLint 9 flat config (`eslint.config.js`); passes with 10 `react-hooks/exhaustive-deps` warnings (0 errors). Legacy `TEMP/` is ignored.
- `npm test` — Playwright Test via `playwright.config.js`: builds, starts `vite preview` on `127.0.0.1:4173`, runs `tests/*.spec.js` (`note-full`, `note-edges`, `fixes`, `taskbar`; 51 taskbar checks + 82 note checks). Run `npx playwright install chromium` once if the browser is missing.
- CI: `.github/workflows/ci.yml` runs `npm ci`, `npm run lint`, `npm run build`, `npx playwright install --with-deps chromium`, `npm test` on pushes/PRs to `main`.

No typecheck or formatter scripts.

## Architecture — WebOS window pattern
- Entry: `index.html` → `src/main.jsx` → `src/Desktop.jsx` (mounts `OSProvider`, `Taskbar` + `*_Wrapper`s).
- Shell state: `src/context/OSContext.jsx` (`OSProvider` wraps Desktop) holds registered app controllers, opened app ids, and `focusedAppId`. `openAppIds` keeps the order apps were opened (first opened first; reopening after close appends to the end). `src/application/applications.js` is the app catalogue (id, name, icon) used by the Taskbar Start menu and middle entries.
- New app MUST follow: `src/application/<Name>/X_Wrapper.jsx` + `X_App.jsx` + `X_Executable`. See `src/application/Note/Note_Wrapper.jsx`.
- `X_Wrapper` MUST call `useWrapper("<AppId>")` matching an entry in `applications.js`; it returns `{appRef, iconRef, isMounted, onClick_Open/Close/Minimize/Maximize/Focus}`. Render `X_Executable ref={iconRef}` always, `X_App ref={appRef}` only when `isMounted`. App ids are `"Introduction"`, `"Contact"`, `"Note"`.
- `useWrapper` registers an `activate` controller per app (`closed/minimized → open/restore`, `open → focus`) and reports `isMounted` to `OSContext`; `useControl` reports focus (`reportAppFocused`) and clears it on minimize/close.
- Taskbar (`src/application/Taskbar/Taskbar.jsx`): brand button toggles the Start menu (lists every app in `applications.js`; closes on app click, outside click, Escape — the document mousedown listener uses capture phase so app drag/resize `stopPropagation` does not leave the menu open); middle area lists opened apps in the order they were opened (first opened first) with the focused app highlighted (`Taskbar_Application_Entry_Active`); clicking calls `activateApp(appId)`. Closing an app removes its entry immediately and reopening appends it to the end. Minimizing/closing the focused app hands the highlight to the topmost remaining OPEN app (`findNextFocusedApp`), cleared only when none remain.
- `OpenFunction.js` cancels `CloseFunction.js`'s 300ms unmount timer via the shared `closeTimerRef`; the close timeout only unmounts when `app-control-status` is still `CLOSE` (so reopening during the close animation keeps the app open).
- Window logic lives in `src/hook/`: `useWrapper` composes `useControl` + `useDragAndResize`. `useControl` drives visibility via `app-control-status` data attr (`OPEN/CLOSE/MINIMIZE`).
- Styles: globals in `src/style/` + `Desktop.css`; per-app `<Name>.css` co-located (e.g. `Note.css`). No CSS Modules, no Tailwind.
- Note persistence: `src/database/Note_DB/Note_DB_Controller.js` owns IndexedDB `DannyOS_DB` v2 (`notes` store keyed by autoIncrement `id`; `noteImages` store keyed by string `id` with a `noteId` index). A single welcome note is seeded in `onupgradeneeded` (oldVersion < 2); deleting all notes does not re-seed.
- Note images are Blobs in `noteImages`, referenced in markdown as `![alt](note-image:<id>)`. `Note_App.jsx` resolves them with a custom `urlTransform` (react-markdown strips unknown protocols by default) plus a custom `img` component. Deleting a note deletes its images. **Auto-save never sweeps unreferenced images** (an image temporarily cut from markdown must survive); `cleanupOrphanImages()` runs once when Note opens and deletes only images older than 24h that are unreferenced or belong to a missing note. Uploads validate every selected file (`validateNoteImage`, non-images and >10 MB rejected) before storing any, and roll back stored records if a later add fails.
- `Note_App.jsx` opens in Read mode (react-markdown); Edit mode auto-saves on a 450ms debounce and also flushes on blur, note switch, mode toggle, unmount, `visibilitychange` (hidden), and `pagehide`. Every edit additionally mirrors to `localStorage` key `DannyOS_Note_Draft`; on Note open the draft is reconciled into IndexedDB so a reload inside the debounce window keeps the text (the draft is only cleared after a successful write).
- Note window height is responsive: `min(700px, calc(75vh - 56px))` so the bottom stays above the Taskbar on 1366×768 and 1440×900 screens. Restored/session rects are clamped in `useSaveRect.js` (`clampRectToViewport` / `clampComponentRect`) against the viewport and Taskbar, and `useWrapper.js` re-clamps an open app on window resize. An untouched blank "Untitled" note is reused rather than creating another when "+ New Note" is clicked again.

## Gotchas
- No `vite.config.*` — Vite defaults apply.
- If Vite fails after switching OSes with `Cannot find module @rollup/rollup-linux-x64-gnu` (or esbuild platform binary), `node_modules` came from Windows: remove `node_modules` and run `npm install`.
- `src/context/ThemeContext.jsx` is empty — do not import/use it. Use `src/context/OSContext.jsx` (`useOS`) for shell/app registry state instead; `useControl` requires `useOS`, so all wrappers must sit under `OSProvider`.
- `useControl` is called in `useWrapper`, `DraggableApp`, and `ResizableApp` (each takes `appId`); focus listeners use one stable `onClick_Focus` callback so minimize/close remove the exact listener that open added.
- Hook logic in `src/hook/` must follow Rules of Hooks naming (e.g. `useDraggableApp`, `useResizableApp`, `useDraggableIcon`); ESLint enforces `react-hooks/rules-of-hooks`.
- `Note_DB_Controller.js` opens the DB lazily via a cached promise; `DB_Initialize.js` no longer exists. Seed/welcome logic lives in `onupgradeneeded`.
- `.Global_Application_Setting` matches inner classes by suffix: `[class$="_Title"]`, `[class$="_Display"]`, `[class$="_Name"]`, `[class$="_Action"]`. Never end an inner class name with `_Title` or `_Display` (use e.g. `Note_Read_Heading`, `Note_List_Label`), and use `data-*` attributes for state modifiers (e.g. Note uses `data-sidebar-hidden="true"`) instead of appending another class that breaks the `_Display` suffix.
- `react-markdown` v10: unknown URL schemes (like `note-image:`) are stripped by `defaultUrlTransform`; pass a custom `urlTransform` to preserve them.
- Never import from `TEMP/` (legacy vanilla-JS prototype) or `dist/` (build output); both are not part of the app. `src/TEMP` is also gitignored.
