import { defineConfig } from 'rollup';
import type { Plugin } from 'rollup';
import typescript from '@rollup/plugin-typescript';
import nodeResolve from '@rollup/plugin-node-resolve';
import terser from '@rollup/plugin-terser';
import { rollup } from 'rollup';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = process.env.NODE_ENV === 'development';

const WORKER_PREFIX = 'worker:';

function inlineWorker(): Plugin {
  return {
    name: 'inline-worker',

    async resolveId(source: string, importer: string | undefined) {
      if (!source.startsWith(WORKER_PREFIX)) return null;
      const workerPath = source.slice(WORKER_PREFIX.length);
      const resolved = await this.resolve(workerPath, importer);
      if (!resolved) throw new Error(`[inline-worker] Cannot resolve ${workerPath}`);
      return WORKER_PREFIX + resolved.id;
    },

    async load(id: string) {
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
]);
