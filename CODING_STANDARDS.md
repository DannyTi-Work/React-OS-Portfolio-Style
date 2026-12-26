# Coding standards — reviewer judgement calls

Mechanical correctness/style is enforced by `npm run lint`, `npm run build`, and `npm test` (CI). The rules below are the project's judgement calls for code review; repo docs and specs override them.

- **State modifiers on suffix-styled elements:** use a `data-*` attribute, never an extra class token that breaks the `[class$="_Display"]` / `[class$="_Title"]` contract (e.g. Note uses `data-sidebar-hidden="true"`).
- **One owner for cross-module concepts:** export shared constants/helpers from the module that owns them (e.g. control-status values, app catalogue) instead of repeating string literals or parsers across files. The `note-image:` scheme/parser is the canonical example of a concept that should have one owner when next touched.
- **One pipeline per concern:** route open/close/focus through the wrapper/controller path and route autosave writes/flushes/draft clearing through `persistNote`; avoid parallel paths that drift (cancel timers in one shared helper).
- **Component boundaries:** when a component owns multiple independent responsibilities (clock vs Start menu vs opened-app entries; storage/draft/image upload vs Note rendering), extract focused hooks/components. Treat ~300+ lines or unrelated change reasons as a prompt to split.
- **Hook naming:** any helper that calls React hooks must start with `use` and only be called unconditionally (`useDraggableApp`, `useResizableApp`, `useDraggableIcon`); ESLint enforces this.
- **Tests are part of the change:** new/changed behavior needs coverage in `tests/*.spec.js` (Playwright Test via `npm test`). Keep tests portable: repo- or `os.tmpdir()`-relative fixtures; no machine-specific absolute paths; let `playwright.config.js` manage the preview server lifecycle.
- **Docs move with code:** architecture/behavior changes update `docs/ARCHITECTURE.md` and the relevant `docs/specs/*.md`; domain vocabulary updates `docs/GLOSSARY.md`; decisions with real trade-offs get an ADR in `docs/adr/`. A stale doc line is a review finding (review checks AGENTS.md/ARCHITECTURE.md against the diff).
- **Boundaries:** no imports from `TEMP/` or `dist/`; no CSS Modules or Tailwind; no `ThemeContext` (use `OSContext` for shell state).
