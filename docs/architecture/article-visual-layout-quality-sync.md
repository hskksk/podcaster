# Article Visual layout quality — workspace sync

Sync the renderer-only fixes from [markdoc-react #38](https://github.com/hskksk/markdoc-react/pull/38) at `bf22d23f6281b112c68133de43a82f9a24187157`. Before merging, refresh from the final upstream head and verify the existing inline and sidecar rendering paths. No schema change, content migration, or private content copy. Existing renderer and CSS matched the upstream parent byte-for-byte before this sync. Regression fixture is synthetic public data.

Review at narrow sidecar widths and full article width, light and dark. Confirm exact flow edges, tree depth, interaction self-loops, long Japanese labels, and alignment. Run workspace tests/build and site typecheck/preview. This initial sync is not a released or fully verified version.
