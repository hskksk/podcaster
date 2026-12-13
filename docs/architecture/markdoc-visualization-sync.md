# Visualization workspace synchronization

The workspace copy of `@hskksk/markdoc-react` mirrors the declarative visualization stack in [hskksk/markdoc-react #33–#37](https://github.com/hskksk/markdoc-react/pulls). The synced source is commit `919f47e440c870ed59dda6a0374e3b1212479b4c` (PR #37 head, the top of the stack).

## Upstream status (unconfirmed)

PRs #33–#37 are still drafts: none has a review and their `check` / `build-and-deploy` jobs are failing (for example `visualization-catalog.test.ts` → `The URL must be of scheme file`). Treat this workspace copy as an integration snapshot, not a released or confirmed source. Keep this stack in draft and do not merge it until upstream is finalized and green, then re-sync the final heads and re-run the verification below.

## Synchronization rules

- The engine source under `src/graphics`, `src/model`, `src/section-visual`, `src/visualization`, and their components, tags, config, and CSS is a verbatim copy of upstream. Do not fix common algorithms here; send fixes upstream and re-sync instead.
- Keep the workspace-only differences: the treemap `api` split, the minimap exports in `server.ts`, the treemap heading matcher, the existing Node/TypeScript/vitest versions, and the current build/tsconfig settings.
- The authoring catalog fixture is copied to `src/test/fixtures/sample-visualizations.md` because the workspace does not vendor upstream `demo/`. The catalog test runs under the Node environment so `readFileSync(new URL(…))` receives a `file:` URL; mirror that annotation upstream.
- The public/private boundary is unchanged. Never copy garden or private note bodies into this public repository; fixtures use synthetic, non-factual data.

## Verification state

Package build and all 59 package tests pass. The `server` / `section-visual` entrypoints load in plain Node without React DOM, and `typecheck:web`, `markdoc:check-config`, and `section-visuals:check` pass. Content-dependent juken checks (`markdoc:check-juken`, `juken:check-history-map`) need the private `hskksk/knowledges` checkout via `CONTENT_ROOT`, which is unavailable here, so they are not verified.

See [integration design](markdoc-declarative-visualization.md).
