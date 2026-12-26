# Development, auth, CI, and deployment

## GitHub auth and CLI
- `gh` CLI is installed at `~/.local/bin/gh` (`v2.108.0`). `~/.local/bin` is not always on PATH for agent shells; call it by full path or add it to PATH.
- Authenticated as `DannyTi-Work` (keyring) and `gh auth setup-git` configured the git credential helper, so `git fetch/push` and `gh pr ...` work without custom askpass scripts.
- Token scopes currently stored for the project: Contents write + Pull requests write (fine-grained) — enough for push/PR/merge. **Creating or editing `.github/workflows/*` also needs `workflow` permission** (classic PAT: `repo` + `workflow`; fine-grained: Contents + Pull requests + Workflows read/write). If `git push` says "refusing to allow a Personal Access Token to create or update workflow", add a token with workflow scope, or commit workflow files through GitHub Desktop / the GitHub web UI.
- Saved tokens live in OpenChamber's project secret store (`GITHUB_WRITE_TOKEN`, `GITHUB_PR_TOKEN`, `GITHUB_WORKFLOW_TOKEN` etc.); names only are recorded here.

## CI
- `.github/workflows/ci.yml` runs on pushes/PRs to `main`: `npm ci` → `npm run lint` → `npm run build` → `npx playwright install --with-deps chromium` → `npm test`.
- **Status:** active on `main` — the workflow file is tracked and runs on pushes/PRs. Editing `.github/workflows/*` still requires a token with `workflow` scope (see GitHub auth above); a workflow-scoped token is saved in OpenChamber's project secret store as `GITHUB_WORKFLOW_TOKEN`.

## Local checks
- `npm run lint` — ESLint 9 flat config (`eslint.config.js`): currently 0 errors, 10 `react-hooks/exhaustive-deps` warnings.
- `npm test` — Playwright Test (`playwright.config.js`) builds, starts `vite preview` on `127.0.0.1:4173`, and runs `tests/*.spec.js` (`note-full`, `note-edges`, `fixes`, `taskbar`, `project-timeline` ×3, `style-consistency`; 8 tests, 212 checks). First run on a machine: `npx playwright install chromium`.
- `npm run build` — production Vite build (`dist/` ignored).
- `npm run smoke:live` — fetches the deployed site and checks the JS bundle contains the Note + Taskbar markers and no old placeholder. It is expected to FAIL until Vercel is relinked; not part of CI.
- `npm run sync:timeline` — regenerates `src/application/ProjectTimeline/timelineSnapshot.js` from local `README.md` + the 10 newest GitHub commits (`gh api`; requires authenticated `gh` for the private repo).

## Cross-OS node_modules
This repo lives on a shared drive (`/mnt/D_DRIVE`). If Vite fails with `Cannot find module @rollup/rollup-linux-x64-gnu` (or an esbuild platform binary), `node_modules` was installed from Windows: remove `node_modules` and run `npm install` on the current OS.

## Deployment (pending)
Vercel must be relinked to `DannyTi-Work/React-OS-Portfolio-Style` (currently https://os-portfolio-style.vercel.app/ still serves the old build):
1. Vercel → Project → Settings → Git → connect `DannyTi-Work/React-OS-Portfolio-Style` (or import it as project `os-portfolio-style` to keep the domain).
2. Framework preset Vite; build command `npm run build`; output `dist`; production branch `main`.
3. Deploy; run `npm run smoke:live` and smoke-test the live Note + Taskbar.
