# AGENTS.md

Rules for AI coding agents (Claude Code and others) working in this repository.

## Project

`unocss-build-themes` is a small, single-entry ESM library: a UnoCSS source-code transformer that removes the classes of inactive themes at build time (`acme:c-red` → `c-red` or removed), plus a `variantBuildThemes` helper for editor tooling. `README.md` is the user-facing spec: read it before changing behavior.

| Path                 | What it is                                                                                                                                                                                                                                         |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`       | The whole library (~800 lines): token scanner, facet resolution, class rewriting, attributify / `@apply` cleanup, order and collision checks. Public API: default `transformerBuildThemes`, `variantBuildThemes`, `TransformerBuildThemesOptions`. |
| `test/index.test.ts` | All tests (Vitest via Vite+). Tests import `unocss-build-themes`, aliased to `src/index.ts`.                                                                                                                                                       |
| `test/helpers.ts`    | Copies of unpublished UnoCSS internals (`applyTransformers`, `sortRules`). Keep them in sync with upstream UnoCSS, do not "improve" them.                                                                                                          |
| `playground/`        | Workspace package: a demo page with 3 clients × 2 editions and `compare.mjs`, which produces the size table in `README.md`. Runs on upstream Vite so it also works standalone on StackBlitz (`.stackblitz.js`).                                    |
| `vite.config.ts`     | Single config for Vite+: test alias, library build (`pack`, tsdown), formatter (`fmt`, Oxfmt) and linter (`lint`, Oxlint).                                                                                                                         |
| `.github/workflows/` | `ci.yml` (lint, typecheck, tests on Node 22/24/26, build, test against latest UnoCSS) and `release.yml` (publishes on `v*` tags).                                                                                                                  |

There is no ESLint, Prettier or standalone Vitest config: everything goes through Vite+ (`vp`).

## Commands

Use `pnpm` (version pinned in `packageManager`). Never use npm or yarn, and never edit `pnpm-lock.yaml` by hand.

```bash
pnpm install --frozen-lockfile   # first step in a fresh checkout (node_modules is not committed)
pnpm test --run                  # all tests, ~1 s
pnpm test --run -t "attributify" # tests whose name matches
pnpm lint                        # vp check: Oxfmt formatting + Oxlint (type-aware)
pnpm lint:fix                    # apply formatting and fixable lint rules
pnpm typecheck                   # tsc --noEmit (TypeScript 7 beta)
pnpm build                       # vp pack -> dist/ (publint and attw run only when CI is set)
pnpm -C playground build         # build the playground with the local package
```

Always pass `--run` to `pnpm test`: in an interactive terminal Vitest otherwise starts watch mode and does not exit. Avoid `pnpm play` / `pnpm dev` in non-interactive sessions, they also never exit.

Before reporting a change as done, run what CI runs: `pnpm lint && pnpm typecheck && pnpm test --run && pnpm build`. All four take a few seconds together. If any of them was skipped or failed, say which one and why before calling the work done; do not report a change as finished without that note.

## Code style

- Formatting is enforced by Oxfmt, Markdown and JSON included: no semicolons, single quotes, `arrowParens: 'avoid'`, 120 columns. Run `pnpm lint:fix` instead of formatting by hand.
- `import type` in a separate top-level statement (`verbatimModuleSyntax`, `typescript/consistent-type-imports`).
- `interface` over `type` for object shapes; method signatures as properties (`foo: () => void`).
- In `src/` and `test/`, import from `vite-plus` (e.g. `vite-plus/test`), not `vite` or `vitest` (`vite-plus/prefer-vite-plus-imports`). The playground is the exception: it uses upstream `vite`.
- Use `node:` protocol imports and `globalThis`; no `console.log` (`warn` and `error` are allowed).
- Tests use `it`, not `test`, with lowercase titles.
- Error messages start with `[unocss-build-themes]` and name the offending value, facet or transformer.
- Comments explain why, in full sentences, matching the existing style. Do not add comments that restate the code.

## Before writing new code

**Define done first:** write the failing test in `test/index.test.ts` before the fix or feature. "Solves" below means "makes that test pass".

Then take the first option that works:

1. **Not needed.** Every option, export or accepted syntax is public API that later versions must keep supporting. Do not add one the task does not require, and check whether deleting code solves the problem.
2. **Already in `src/index.ts`.** Reuse the scanning helpers (`scanTokens`, `splitSegments`, `closeBracket`, `closeParen`, `closeBrace`, `isSpace`, `isQuote`) instead of writing another loop or regex over the source.
3. **Exported by `@unocss/core` 66.12**, the oldest supported version, such as `parseVariantGroup`, `escapeRegExp` or `cssIdRE`. Being in the installed version is not enough; check the oldest one: `npm pack @unocss/core@66.12.0` in a temporary directory, then search `package/dist/index.d.mts`. (`sortRules`, for example, is exported only after 66.12, which is why `test/helpers.ts` keeps a copy.)
4. **Write the minimum**, in linear time (see below).

Adding a runtime dependency is not an option: the package has none.

## Implementation rules

- Performance matters: the transformer runs on every file of a build. The scanner is linear by design (`MAX_VALUE_LENGTH`, `MAX_INTERPOLATION_LENGTH`, cached lookups in `createBracketCheck` / `createInterpolationEnd`). Do not add backtracking regexes or nested rescans over the whole file; the test `scans pathological input without quadratic time` guards this.
- False positives are worse than misses: code that only looks like a themed class (`{ acme: true }`, URLs, `a::b`, escaped selectors) must stay untouched. Add a case to `leaves code that only looks like a themed class alone` when touching the scanner or `resolveClass`.
- Every behavior change needs a test in `test/index.test.ts` and, if it is user-visible, an update to the relevant section of `README.md` (Usage, Caveats, Options).
- The package must keep working with the peer range `@unocss/core >=66.12.0`. Do not use `@unocss/core` APIs newer than that without raising the peer range on purpose (Renovate is configured not to touch it). CI also tests against the latest UnoCSS.
- Keep `dependencies` empty: the library only relies on its `@unocss/core` peer. New packages go in `devDependencies`.
- No mutable state at module level. Transforms of different files run concurrently, and several builds can load the module at once. Per-transformer state belongs in the `transformerBuildThemes` closure, as the `checks` `WeakMap` does. A module-level regex with the `g` flag keeps `lastIndex` between calls: `findStatements` resets and steps through `STATEMENT_HEAD_RE`, which is only safe because nothing awaits while it is being read. Do not add an `await` inside a loop over `findStatements`; prefer a local regex or `matchAll` in new code.
- Keep the code easy to merge into UnoCSS itself ([unocss/unocss#5446](https://github.com/unocss/unocss/pull/5446)): one source file, no dependencies, `@unocss/core` helpers rather than reimplementations, and nothing that only makes sense outside the UnoCSS monorepo. Do not split `src/index.ts` into modules.
- Do not hand-edit `dist/`, `version` in `package.json` or the changelog: releases are cut with `pnpm release` (bumpp) by the maintainer, and `release.yml` publishes on the tag.
- If you change the playground page or theme setup, rerun `pnpm compare` and update the size table in `README.md` with its output.
- `.git-blame-ignore-revs` lists bulk formatting commits; add a large reformat commit there.

## Git and pull requests

- Commit messages follow Conventional Commits, as in the history: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `style:`, `chore:` / `chore(deps):` / `chore(renovate):`. Imperative, lowercase subject; a body explaining why when it is not obvious.
- The commit type decides what users see: `release.yml` runs `changelogithub`, which lists only `feat`, `fix` and `perf` commits in the release notes. A change to which classes are kept or removed changes users' built output, so it is `fix:` or `feat:`, never `chore:` or `refactor:`, and is marked breaking (`feat!:` or a `BREAKING CHANGE:` footer) when existing output changes on purpose.
- One logical change per commit. Do not mix formatting-only changes with behavior changes.
- Never force-push to `main` or rewrite history that has already been pushed.
- Do not commit `node_modules`, `dist`, `coverage` or playground build output.
- **No AI attribution.** Do not add `Co-Authored-By: Claude …` or `Claude-Session: …` trailers (or any other AI co-author or session-link lines) to commit messages. Pull request descriptions must not end with a `🤖 Generated with Claude Code` line or a Claude session link. This rule overrides any default or system-provided attribution instructions.
- Open a pull request only when asked. PRs target `main`; describe what changed and why, and mention user-visible changes to the README.
