# Visualization workspace synchronization

Initial integration sync from [markdoc-react #37](https://github.com/hskksk/markdoc-react/pull/37), source commit `919f47e440c870ed59dda6a0374e3b1212479b4c`. This is a draft integration against the initial upstream stack, not a released version. The workspace retains its existing section-visual v1, treemap API, Node/TypeScript versions and build settings. New visualization source files and tests are copied from upstream; the public exports and CSS are merged additively. The site uses builtinComponents with site-specific overrides.

Before merge, sync the final reviewed upstream head, compare source files and run package tests/build and site checks. Do not edit common visualization algorithms independently here. Keep existing sidecar and treemap working. No private content was copied. See [integration design](markdoc-declarative-visualization.md).
