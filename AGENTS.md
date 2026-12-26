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

## Gotchas
- No `vite.config.*` — Vite defaults apply.
- `src/context/ThemeContext.jsx` is empty — do not import/use it.
- `DB_Initialize()` in `src/database/DB_Initialize.js` is called as a render side-effect in `Desktop.jsx`, not in `useEffect`. IndexedDB `DannyOS_DB` / store `TestUser` v1 is demo code with hardcoded `readDataById/update/delete(id=1)` calls. `src/database/Note_DB/Note_DB_Controller.js` is TODO stubs only.
- Never import from `TEMP/` (legacy vanilla-JS prototype) or `dist/` (build output); both are not part of the app. `src/TEMP` is also gitignored.
