# AGENTS.md — web-os-portfolio-style

## Commands
- `npm install` — install deps (`node_modules/` exists; rerun on dep change).
- `npm run dev` — dev server (default `http://localhost:5173`; also in `.vscode/launch.json`).
- `npm run build` then `npm run preview` — production verify (`dist/` is gitignored build output).
- `npm run lint` — runs `eslint .`, but no eslint config file exists at root, so it currently fails. Do not trust lint until config is added.

No test, typecheck, or formatter scripts. No CI workflows.

## Architecture — WebOS window pattern
- Entry: `index.html` → `src/main.jsx` → `src/Desktop.jsx` (mounts `Taskbar` + `*_Wrapper`s).
- New app MUST follow: `src/application/<Name>/X_Wrapper.jsx` + `X_App.jsx` + `X_Executable`. See `src/application/Note/Note_Wrapper.jsx`.
- `X_Wrapper` MUST call `useWrapper()` from `src/hook/useWrapper/useWrapper.js`; it returns `{appRef, iconRef, isMounted, onClick_Open/Close/Minimize/Maximize/Focus}`. Render `X_Executable ref={iconRef}` always, `X_App ref={appRef}` only when `isMounted`.
- Window logic lives in `src/hook/`: `useWrapper` composes `useControl` + `useDragAndResize`. `useControl` drives visibility via `app-control-status` data attr (`OPEN/CLOSE/MINIMIZE`).
- Styles: globals in `src/style/` + `Desktop.css`; per-app `<Name>.css` co-located (e.g. `Note.css`). No CSS Modules, no Tailwind.
- Note persistence: `src/database/Note_DB/Note_DB_Controller.js` owns IndexedDB `DannyOS_DB` v2 (`notes` store keyed by autoIncrement `id`; `noteImages` store keyed by string `id` with a `noteId` index). A single welcome note is seeded in `onupgradeneeded` (oldVersion < 2); deleting all notes does not re-seed.
- Note images are Blobs in `noteImages`, referenced in markdown as `![alt](note-image:<id>)`. `Note_App.jsx` resolves them with a custom `urlTransform` (react-markdown strips unknown protocols by default) plus a custom `img` component. Deleting a note deletes its images; saving a note sweeps images it no longer references.
- `Note_App.jsx` opens in Read mode (react-markdown); Edit mode auto-saves on a 450ms debounce and flushes on note switch / mode toggle / unmount.

## Gotchas
- No `vite.config.*` — Vite defaults apply.
- `src/context/ThemeContext.jsx` is empty — do not import/use it.
- `Note_DB_Controller.js` opens the DB lazily via a cached promise; `DB_Initialize.js` no longer exists. Seed/welcome logic lives in `onupgradeneeded`.
- `.Global_Application_Setting` matches inner classes by suffix: `[class$="_Title"]`, `[class$="_Display"]`, `[class$="_Name"]`, `[class$="_Action"]`. Never end an inner class name with `_Title` or `_Display` (use e.g. `Note_Read_Heading`, `Note_List_Label`) or it inherits title-bar/display styling.
- `react-markdown` v10: unknown URL schemes (like `note-image:`) are stripped by `defaultUrlTransform`; pass a custom `urlTransform` to preserve them.
- Never import from `TEMP/` (legacy vanilla-JS prototype) or `dist/` (build output); both are not part of the app. `src/TEMP` is also gitignored.
