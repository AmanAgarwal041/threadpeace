import { defineConfig, rollup } from 'rollup';
import typescript from '@rollup/plugin-typescript';
import nodeResolve from '@rollup/plugin-node-resolve';
import terser from '@rollup/plugin-terser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = process.env.NODE_ENV === 'development';

const WORKER_PREFIX = 'worker:';

function inlineWorker() {
  return {
    name: 'inline-worker',

    async resolveId(source, importer) {
      if (!source.startsWith(WORKER_PREFIX)) return null;
      const workerPath = source.slice(WORKER_PREFIX.length);
      const resolved = await this.resolve(workerPath, importer);
      if (!resolved) throw new Error(`[inline-worker] Cannot resolve ${workerPath}`);
      return WORKER_PREFIX + resolved.id;
    },

    async load(id) {
      if (!id.startsWith(WORKER_PREFIX)) return null;
      const workerFile = id.slice(WORKER_PREFIX.length);

      const bundle = await rollup({
        input: workerFile,
        plugins: [
          nodeResolve(),
          typescript({
            tsconfig: path.join(__dirname, 'tsconfig.json'),
            declaration: false,
            declarationMap: false,
          }),
          terser(),
        ],
        onwarn() {},
      });

      const { output } = await bundle.generate({ format: 'iife', name: '__worker__' });
      const code = output[0].code;
      await bundle.close();

      return `export default ${JSON.stringify(code)};`;
    },
  };
}

export default defineConfig([
  // Main library bundle
  {
    input: 'src/index.ts',
    plugins: [
      inlineWorker(),
      nodeResolve(),
      typescript({ tsconfig: './tsconfig.build.json' }),
      !isDev && terser({ compress: { passes: 2 }, mangle: true }),
    ].filter(Boolean),
    output: [
      {
        file: 'dist/index.mjs',
        format: 'esm',
        sourcemap: true,
      },
      {
        file: 'dist/index.cjs',
        format: 'cjs',
        sourcemap: true,
        exports: 'named',
      },
    ],
  },
  // Snippet subpath export
  {
    input: 'src/scripts/snippet.ts',
    plugins: [
      inlineWorker(),
      nodeResolve(),
      typescript({ tsconfig: './tsconfig.build.json' }),
      !isDev && terser(),
    ].filter(Boolean),
    output: [
      {
        file: 'dist/snippet.mjs',
        format: 'esm',
        sourcemap: true,
      },
    ],
  },
  // Next.js server-safe bundle (ThreadPeaceScript + withThreadPeace)
  // No hooks — safe in server components, _document, and layout.tsx
  {
    input: 'src/integrations/nextjs/index.ts',
    external: ['react', 'react/jsx-runtime', 'react-dom'],
    plugins: [
      inlineWorker(),
      nodeResolve(),
      typescript({ tsconfig: './tsconfig.build.json' }),
      !isDev && terser({ compress: { passes: 2 }, mangle: true }),
    ].filter(Boolean),
    output: [
      { file: 'dist/next.mjs', format: 'esm', sourcemap: true },
      { file: 'dist/next.cjs', format: 'cjs', sourcemap: true, exports: 'named' },
    ],
  },
  // Next.js client-only bundle (useThreadPeace hook) — emits 'use client' at top
  {
    input: 'src/integrations/nextjs/client.ts',
    external: ['react', 'react/jsx-runtime', 'react-dom'],
    onwarn(warning, warn) {
      // 'use client' stripped from source is expected — we re-add it via prepend-use-client plugin
      if (warning.code === 'MODULE_LEVEL_DIRECTIVE') return;
      // Sourcemap is intentionally omitted since we only prepend a single line
      if (warning.code === 'SOURCEMAP_BROKEN') return;
      warn(warning);
    },
    plugins: [
      inlineWorker(), // resolves worker: imports from injectSnippet → executor chain
      nodeResolve(),
      typescript({ tsconfig: './tsconfig.build.json', sourceMap: false, inlineSources: false }),
      !isDev && terser({ compress: { passes: 2 }, mangle: true }),
      // Must run AFTER terser so the string literal isn't stripped
      {
        name: 'prepend-use-client',
        renderChunk(code) {
          return { code: `'use client';\n${code}` };
        },
      },
    ].filter(Boolean),
    output: [
      { file: 'dist/next-client.mjs', format: 'esm', sourcemap: false },
      { file: 'dist/next-client.cjs', format: 'cjs', sourcemap: false, exports: 'named' },
    ],
  },
]);
