import { defineConfig } from 'tsup'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    server: 'src/server.ts',
    'section-visual-server': 'src/section-visual/section-visual-server.ts',
    'process-server': 'src/process/server.ts',
  },
  format: ['esm'],
  target: 'es2022',
  dts: false,
  clean: true,
  sourcemap: true,
  treeshake: true,
  external: ['react', 'react-dom', '@markdoc/markdoc'],
})
