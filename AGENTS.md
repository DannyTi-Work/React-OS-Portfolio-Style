# AGENTS.md — web-os-portfolio-style

## Commands
- `npm install` — install deps (`node_modules/` exists; rerun on dep change).
- `npm run dev` — dev server (default `http://localhost:5173`; also in `.vscode/launch.json`).
- `npm run build` then `npm run preview` — production verify (`dist/` is gitignored build output).
- `npm run lint` — ESLint 9 flat config (`eslint.config.js`); currently passes with 0 errors, 10 `react-hooks/exhaustive-deps` warnings.
- `npm test` — Playwright Test via `playwright.config.js`: builds, starts `vite preview` on `127.0.0.1:4173`, runs `tests/*.spec.js` (7 spec files / 10 tests: note-full, note-edges, fixes, taskbar, project-timeline ×3, project-list ×2, style-consistency; 257 checks). Run `npx playwright install chromium` once if the browser is missing.
- `npm run smoke:live` — checks the deployed site at https://react-os-portfolio-style.vercel.app/ serves the current Note + Taskbar + Project List bundle.
- `npm run sync:timeline` / `npm run sync:projects` — regenerate bundled fallback snapshots (requires authenticated `gh`; shared helper in `scripts/gh-cli.mjs`).
- CI: `.github/workflows/ci.yml` runs `npm ci`, lint, build, Playwright chromium install, `npm test` on pushes/PRs to `main`.

## Read before changing
- `docs/ARCHITECTURE.md` — window/app shell pattern, Taskbar, Note persistence, styling gotchas.
- `docs/DEVELOPMENT.md` — GitHub auth/gh CLI + token scopes, CI workflow status, cross-OS `node_modules`, Vercel deployment/smoke.
- `CODING_STANDARDS.md` — reviewer judgement calls (lint handles mechanical style).
- `docs/GLOSSARY.md` — domain vocabulary; `docs/adr/` — decisions; `docs/specs/` — agreed feature specs.
- `docs/DEVELOPMENT.md` also covers the cross-OS `node_modules` fix (remove `node_modules` and run `npm install` if Rollup/esbuild native module is missing).

No typecheck or formatter scripts.
