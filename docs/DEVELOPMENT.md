# Development, auth, CI, and deployment

## GitHub auth and CLI
- `gh` CLI is installed at `~/.local/bin/gh` (`v2.108.0`). `~/.local/bin` is not always on PATH for agent shells; call it by full path or add it to PATH.
- Authenticated as `DannyTi-Work`. As of 2026-12-26 the gh keyring token and the saved project tokens `GITHUB_WRITE_TOKEN` / `GITHUB_PR_TOKEN` return `401 Bad credentials`; the valid token is `GITHUB_WORKFLOW_TOKEN` in OpenChamber's project secret store. For gh use `GH_TOKEN="$GITHUB_WORKFLOW_TOKEN"`; for git push/fetch use it via `GIT_ASKPASS` (or refresh the invalid tokens).
- Token scopes: Contents write + Pull requests write are enough for push/PR/merge. **Creating or editing `.github/workflows/*` also needs `workflow` permission** (classic PAT: `repo` + `workflow`; fine-grained: Contents + Pull requests + Workflows read/write). If `git push` says "refusing to allow a Personal Access Token to create or update workflow", add a token with workflow scope, or commit workflow files through GitHub Desktop / the GitHub web UI.
- Saved tokens live in OpenChamber's project secret store (`GITHUB_WRITE_TOKEN`, `GITHUB_PR_TOKEN`, `GITHUB_WORKFLOW_TOKEN` etc.); names only are recorded here.

## CI
- `.github/workflows/ci.yml` runs on pushes/PRs to `main`: `npm ci` → `npm run lint` → `npm run build` → `npx playwright install --with-deps chromium` → `npm test`.
- **Status:** active on `main` — the workflow file is tracked and runs on pushes/PRs. Editing `.github/workflows/*` still requires a token with `workflow` scope (see GitHub auth above); the valid workflow-scoped token is `GITHUB_WORKFLOW_TOKEN`.

## Local checks
- `npm run lint` — ESLint 9 flat config (`eslint.config.js`): currently 0 errors, 10 `react-hooks/exhaustive-deps` warnings.
- `npm test` — Playwright Test (`playwright.config.js`) builds, starts `vite preview` on `127.0.0.1:4173`, and runs `tests/*.spec.js` (`note-full`, `note-edges`, `fixes`, `taskbar`, `project-timeline` ×3, `project-list` ×2, `style-consistency`; 10 tests, 258 checks). First run on a machine: `npx playwright install chromium`.
- `npm run build` — production Vite build (`dist/` ignored).
- `npm run smoke:live` — fetches https://react-os-portfolio-style.vercel.app/ and checks the JS bundle contains the Note + Taskbar + Project List markers and no old placeholder. Not part of CI.
- To run the full suite against the live deployment: `APP_URL=https://react-os-portfolio-style.vercel.app/ npx playwright test`.
- `npm run sync:timeline` — regenerates `src/application/ProjectTimeline/timelineSnapshot.js` from local `README.md` + the 10 newest GitHub commits (`gh api`; requires authenticated `gh` for the private repo). Optional branch/ref argument (or `TIMELINE_REF`) targets a non-main branch.
- `npm run sync:projects` — regenerates `src/application/ProjectList/projectListSnapshot.js` from DannyTi-Work's GitHub repositories and language breakdowns (`gh api`; requires authenticated `gh`, including private repositories). Both sync scripts use `scripts/gh-cli.mjs`.

## Cross-OS node_modules
This repo lives on a shared drive (`/mnt/D_DRIVE`). If Vite fails with `Cannot find module @rollup/rollup-linux-x64-gnu` (or an esbuild platform binary), `node_modules` was installed from Windows: remove `node_modules` and run `npm install` on the current OS.

## Deployment (live)
- **Vercel project:** `react-os-portfolio-style` under team `danny-s-team7` (project id `prj_dXacWacZDZsDoRTzzAJCbSFhVTSc`), Git-connected to `DannyTi-Work/React-OS-Portfolio-Style`, production branch `main`, Vite preset, build `npm run build`, output `dist`. No `vercel.json` needed.
- **Live URL:** https://react-os-portfolio-style.vercel.app/ — verified 2026-12-27 on `main` `e3d70bb` (deployment `dpl_HDoczBuDNwFDXZP2fiJHUrPSqSH1`, state READY, bundle `/assets/index-CxRk_XML.js`).
- **Verification:** 2026-12-27 post-merge: `npm run smoke:live` passed (Project List bundle served), and `APP_URL=https://react-os-portfolio-style.vercel.app/ npx playwright test` passed 10 tests / 258 checks against the live deploy; main CI workflow passed.
- **Vercel CLI / MCP:** `~/.local/bin/vercel` (v69.10.0), logged in as `dannyti-work`; `vercel project ls` shows `react-os-portfolio-style`. Vercel MCP tools are also available.
- **Legacy domain:** https://os-portfolio-style.vercel.app/ belongs to the old Vercel project and still serves the legacy build (`/assets/index-CPJKCJUD.js`); it is not connected to this repo. Use the new URL unless the old project/domain is migrated separately.
