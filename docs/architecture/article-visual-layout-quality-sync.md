# Article Visual layout quality — workspace sync

Renderer-only sync from [markdoc-react #38](https://github.com/hskksk/markdoc-react/pull/38) at
`bf22d23f6281b112c68133de43a82f9a24187157` (final head). The following workspace files are
byte-identical to that revision:

- `packages/markdoc-react/src/article-visual-board.css`
- `packages/markdoc-react/src/section-visual/ArticleVisualView.tsx`
- `packages/markdoc-react/src/section-visual/GraphDiagram.tsx`
- `packages/markdoc-react/src/section-visual/graphLayout.ts`
- `packages/markdoc-react/src/__tests__/article-visual-layout.test.tsx`
- `packages/markdoc-react/src/test/fixtures/sample-layout-regressions.md`
  (synthetic public fixture; the upstream copy lives under `demo/src/`)

No renderer behavior is changed outside the upstream patch. No schema change, content migration, or
private content copy.

## Verification status

Automated checks on this branch, with the parent-gap fixes listed below:

| Command | Result |
| --- | --- |
| `pnpm --filter @hskksk/markdoc-react test` | pass — 11 files / 64 tests |
| `pnpm markdoc:build` | pass |
| `pnpm typecheck:web` | pass (requires the restored `pnpm-lock.yaml`) |

The geometry tests cover the exact edge set and endpoints, intermediate-node clearance, CJK label
wrapping that preserves every character, four-level hierarchy rendering, and a genuine
self-message plus unique SVG marker IDs across figures.

Layout and theme coverage is structural, not pixel-level:

- Container queries in `article-visual-board.css` target narrow rails (`max-width: 16rem`,
  `max-width: 27rem`) and article width (`min-width: 34rem`).
- Dark theme comes from ancestor `html.dark` variable overrides in `apps/web/app/globals.css`,
  selected through `SectionVisual`'s `theme`.
- The inline slot (`SectionVisualSlot`) is the active path. The sidecar rail
  (`.article-section-visual-rail`) is currently `display: none` in `apps/web/app/globals.css`, so it
  cannot be observed in the live site until the rail is re-enabled.

Browser visual QA at inline and sidecar widths, light and dark, and long Japanese labels is still
pending. The sidecar path can only be checked by temporarily re-enabling the rail or by rendering
the component in a width harness; the workspace repo has no such harness.

Local content-backed preview is blocked: `pnpm knowledge:checkout` needs a
`KNOWLEDGE_GITHUB_TOKEN` with read access to `hskksk/knowledges`, which this environment does not
have. The Vercel preview is the authoritative preview.

## Gaps carried from parent #412

These are inherited by this stack and were required for the checks above; they are not renderer
changes:

- `pnpm-lock.yaml` had been reset to `main` while `apps/web/package.json` added `cytoscape`,
  `echarts`, `vega`, `vega-lite`, and `vega-embed`. Frozen-lockfile installs therefore failed
  (visible as the failing Vercel deployments). The file is restored byte-for-byte to the
  `feat/visualization-02-adapters` content.
- `visualization-catalog.test.ts` read its fixture through `new URL(..., import.meta.url)` under
  jsdom. It now runs with `// @vitest-environment node`, matching upstream base `7d00789`.

Parent #412 still owns the authoring and validation work described in its own PR (Keystatic
wrappers, round-trip confirmation, production editing gate).

## Upstream #38 open items

- Upstream CI `check` fails because the generated `userscript/github-markdoc.user.js` is stale
  (`git diff --exit-code` leaves a diff).
- Upstream `build-and-deploy` fails preparing the `gh-pages` branch (local changes would be
  overwritten).
- Browser visual QA and the final upstream merge remain open; upstream #38 is still a draft with an
  unstable merge state.

Until those close upstream, this workspace sync stays in draft. Refresh from the upstream head
again if #38 changes before merge.
