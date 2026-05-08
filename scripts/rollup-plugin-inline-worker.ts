import type { Plugin } from 'rollup';
import { rollup } from 'rollup';
import typescript from '@rollup/plugin-typescript';
import nodeResolve from '@rollup/plugin-node-resolve';
import terser from '@rollup/plugin-terser';

const PREFIX = 'worker:';

export function inlineWorker(): Plugin {
  return {
    name: 'inline-worker',

    async resolveId(source, importer) {
      if (!source.startsWith(PREFIX)) return null;
      const workerPath = source.slice(PREFIX.length);
      const resolved = await this.resolve(workerPath, importer);
      if (!resolved) throw new Error(`[inline-worker] Cannot resolve ${workerPath}`);
      return PREFIX + resolved.id;
    },

    async load(id) {
      if (!id.startsWith(PREFIX)) return null;
      const workerFile = id.slice(PREFIX.length);

      const bundle = await rollup({
        input: workerFile,
        plugins: [
          nodeResolve(),
          typescript({ tsconfig: './tsconfig.json', declaration: false, declarationMap: false }),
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
