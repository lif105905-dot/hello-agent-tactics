# Hello-Agent Tactics Engineering & Regression Gate Rules

1. Every optimization or feature change MUST add corresponding regression test(s) under `src/engine/__tests__/` and append their exact full test names (and updated `minTestCount`) to `tests/regression-manifest.json`.
2. Deleting, weakening, tampering with, or skipping (`skip`, `only`, `todo`, `xit`, `xdescribe`, `skipIf`, `runIf`) any existing regression test or removing entries from `tests/regression-manifest.json` is strictly forbidden.
3. No commit, push, or GitHub Pages deployment is permitted unless `npm run verify` passes completely with 0 failures, 0 skipped tests, intact WebP assets under the 1.2 MB budget, clean TypeScript check, and clean Vite build.
4. Both the local `.githooks/pre-push` hook and `.github/workflows/deploy.yml` enforce `npm run verify`. Never bypass them with `--no-verify`.
