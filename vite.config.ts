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

/* `import.meta` es de Chrome 64: con él en cualquier trozo, en Chrome 63 la web queda en blanco. */
const sinImportMeta: Plugin = {
  name: 'sin-import-meta',
  enforce: 'post',
  generateBundle: {
    order: 'post',
    handler(_, trozos) {
      for (const c of Object.values(trozos)) {
        if (c.type !== 'chunk') continue;
        c.code = c.code
          .replace(/import\.meta\.resolve/g, '(void 0)')
          .replace(/import\.meta\.url/g, 'new URL("assets/x",document.baseURI).href');
        if (/import\.meta/.test(c.code)) this.error(`Queda import.meta en ${c.fileName}: no arrancaría en Chrome 63.`);
      }
    },
  },
};

export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(version), __BUILD__: JSON.stringify(build) },
  plugins: [archivoDeVersion, sinImportMeta],
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: { target: NAVEGADORES, cssTarget: NAVEGADORES, modulePreload: false, assetsInlineLimit: 0 },
});
