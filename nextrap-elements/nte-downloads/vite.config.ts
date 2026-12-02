/// <reference types='vitest' />
import { nxCopyAssetsPlugin } from '@nx/vite/plugins/nx-copy-assets.plugin';
import { nxViteTsPaths } from '@nx/vite/plugins/nx-tsconfig-paths.plugin';
import * as path from 'path';
import { defineConfig } from 'vite';
import { tjDemoViewerPlugin } from '@trunkjs/vite-demo-viewer';
import dts from 'vite-plugin-dts';

const projectName = 'nte-downloads';
const dirName = `nextrap-elements/nte-downloads`;

export default defineConfig(() => ({
  server: {
    port: 4000,
    host: '0.0.0.0',
    hmr: true,
  },
  root: __dirname,
  cacheDir: `../../node_modules/.vite/${dirName}`,
  css: {
    devSourcemap: true,
  },
  esbuild: {
    sourcemap: true,
  },
  plugins: [
    nxViteTsPaths(),
    tjDemoViewerPlugin({ include: ['demo/**/*.demo.ts'] }),
    nxCopyAssetsPlugin(['*.md', 'package.json', '*.scss', 'src/**/*.scss', 'web-types.json', '.agents/**/*']),
    {
      name: 'watch-md-reload',
      handleHotUpdate({ file, server }) {
        if (file.endsWith('.md')) {
          server.ws.send({ type: 'full-reload' });
        }
      },
    },
    dts({
      entryRoot: '.',
      aliasesExclude: [/@nextrap\/.*/],
      tsconfigPath: path.join(__dirname, 'tsconfig.lib.json'),
    }),
  ],
  // Uncomment this if you are using workers.
  // worker: {
  //  plugins: [ nxViteTsPaths() ],
  // },
  // Configuration for building your library.
  // See: https://vitejs.dev/guide/build.html#library-mode
  build: {
    reportsDirectory: `../../coverage/${dirName}`,
    emptyOutDir: true,
    reportCompressedSize: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
    lib: {
      // Could also be a dictionary or array of multiple entry points.
      entry: 'index.ts',
      name: projectName,
      fileName: 'index',
      // Change this to the formats you want to support.
      // Don't forget to update your package.json as well.
      formats: ['es' as const],
    },
    rollupOptions: {
      // External packages that should not be bundled into your library. IMPORTANT!
      external: (id) => !id.startsWith('.') && !path.isAbsolute(id),
    },
  },
  test: {
    passWithNoTests: true,
    watch: false,
    globals: true,
    environment: 'jsdom',
    include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: `../../coverage/${dirName}`,
      provider: 'v8' as const,
    },
  },
}));
