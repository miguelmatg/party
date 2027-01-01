import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/* Chrome 63 y Safari 12: con eso entran las teles Samsung desde 2019. */
const NAVEGADORES = ['chrome63', 'safari12'];

const version: string = JSON.parse(readFileSync(new URL('.release-please-manifest.json', import.meta.url), 'utf8'))['.'];
const build = `${version}-${(process.env.COMMIT ?? 'local').slice(0, 7)}`;

/** version.json dice cuál es la última publicada (ver src/version.ts). */
const archivoDeVersion: Plugin = {
  name: 'archivo-de-version',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: `${JSON.stringify({ version, build })}\n` });
  },
};

export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(version), __BUILD__: JSON.stringify(build) },
  plugins: [archivoDeVersion],
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: { target: NAVEGADORES, cssTarget: NAVEGADORES, modulePreload: false, assetsInlineLimit: 0 },
});
