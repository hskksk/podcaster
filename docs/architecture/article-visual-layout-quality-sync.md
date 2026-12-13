# Article Visual layout

Graph routing, hierarchy, label wrapping, and responsive rules come from markdoc-react `main`. See [workspace synchronization](markdoc-visualization-sync.md) for the tracked revision and the files that stay workspace-specific.

Container queries in `article-visual-board.css` cover a narrow rail (`max-width: 16rem` and `27rem`) and article width (`min-width: 34rem`). Dark theme uses `html.dark` variables in `apps/web/app/globals.css`, selected through `SectionVisual`'s `theme`.

The inline slot (`SectionVisualSlot`) is the live path. `.article-section-visual-rail` is `display: none` in `apps/web/app/globals.css`, so the sidecar is not visible until that rule is removed.
