# Visualization workspace synchronization

`packages/markdoc-react` tracks [markdoc-react](https://github.com/hskksk/markdoc-react) `main` at `cfe9545cb8529016afa8bc7dbe90c4fe886ded40` (visualization engines through the process model). Renderer, schema, graphics, model, process, and tests are copied from that revision. Do not change those algorithms independently in this repo.

Workspace differences that stay here:

- `src/server.ts` also exports `extractMinimapOutline` and the minimap types. Site and section-visual scripts import them from `@hskksk/markdoc-react/server`.
- `parseTreemapDocument` and `flattenTreemapNodes` are the typed wrappers in `src/treemap/api.ts`. Upstream re-exports the untyped legacy mount.
- `src/test/setup.ts` implements `IntersectionObserver.scrollMargin` for this repo's TypeScript DOM lib.
- The package keeps this repo's TypeScript, tsup declaration emit, and Node engine. It does not build the GitHub userscript.
- `styles.css` inlines `article-visual-board.css` into `dist/markdoc.css`.
- The public catalog fixture used by `visualization-catalog.test.ts` lives at `packages/markdoc-react/demo/src/sample-visualizations.md`.
- Process tests import `packages/markdoc-react/docs/design/business-process/examples/order-process.v1.json`, the same relative path as upstream.

The site registers `builtinComponents` and overrides Heading, Callout, PodcastPlayer, and SectionVisualSlot. Text extraction and `markdoc:check-visuals` treat `process` the same way as `visual`, `graphics`, and `model`. The Keystatic map includes a `process` wrapper. Sidecar and treemap behavior stays. No private garden content is copied. See [integration design](markdoc-declarative-visualization.md).
