import { defineConfig } from 'vitest/config';
import { rollup } from 'rollup';
import typescript from '@rollup/plugin-typescript';
import nodeResolve from '@rollup/plugin-node-resolve';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER_PREFIX = 'worker:';

// Cache bundled workers so repeated test runs don't re-bundle each time
const workerCache = new Map<string, string>();

function inlineWorkerPlugin(): Plugin {
  return {
    name: 'vite-inline-worker',
    enforce: 'pre',

    async resolveId(source: string, importer?: string) {
      if (!source.startsWith(WORKER_PREFIX)) return null;
      const workerPath = source.slice(WORKER_PREFIX.length);
      const resolved = await this.resolve(workerPath, importer, { skipSelf: true });
      if (!resolved) return null;
      return WORKER_PREFIX + resolved.id;
    },

    async load(id: string) {
      if (!id.startsWith(WORKER_PREFIX)) return null;
      const workerFile = id.slice(WORKER_PREFIX.length);

      if (workerCache.has(workerFile)) {
        return `export default ${JSON.stringify(workerCache.get(workerFile))};`;
      }

      const bundle = await rollup({
        input: workerFile,
        plugins: [
          nodeResolve(),
          typescript({
            tsconfig: path.join(__dirname, 'tsconfig.json'),
            declaration: false,
            declarationMap: false,
          }),
        ],
        onwarn() {},
      });

      const { output } = await bundle.generate({ format: 'iife', name: '__worker__' });
      const code = output[0].code;
      await bundle.close();

      workerCache.set(workerFile, code);
      return `export default ${JSON.stringify(code)};`;
    },
  };
}

export default defineConfig({
  plugins: [inlineWorkerPlugin()],
  test: {
    environment: 'happy-dom',
    pool: 'threads',
    poolOptions: {
      threads: {
        useAtomics: true,
      },
    },
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/workers/**'],
    },
    setupFiles: ['./test/setup.ts'],
    globals: true,
  },
});
