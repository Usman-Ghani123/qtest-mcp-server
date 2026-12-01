# Audit vulns + directory quality gaps

- [x] Bump `@modelcontextprotocol/sdk` 1.29.0 → ^1.32.2 (4 high advisories, fixed > 1.31.0)
- [x] Bump `zod` 3.25.76 → ^4.6.7 (GHSA-mrhx-c7xc-m3w5, no 3.x fix)
- [x] Bump `vitest` 1.6.1 → ^5.1.2 (GHSA-5xrq-8626-4rwp, dev only)
- [x] Bump `tsx` → ^4.23.15 (pulls patched esbuild 0.28.2)
- [x] Drop `@rollup/rollup-win32-x64-msvc` pin (vite 8 uses rolldown; pin was also shipped via optionalDependencies)
- [x] `npm audit fix` for transitive deps (hono, body-parser, cross-spawn, etc.)
- [x] Add title + all four annotation hints to every tool (`READ_ONLY` / `CREATE` / `DESTRUCTIVE` presets in `src/server.ts`)
- [x] Server-level test that references every tool ID (`tests/server.test.ts`)
- [x] Unit tests for `list_test_case_fields` and `update_test_case_properties`

## Review
- `npm audit`: 0 vulnerabilities (prod and dev).
- `npx tsc --noEmit`: clean.
- `npm test`: 13 files, 93 tests pass (was 10 files, 60 tests).
- `npm run build` + stdio smoke test of `dist/index.js`: 11 tools listed, each with all four boolean hints; server reports version 0.1.4.
