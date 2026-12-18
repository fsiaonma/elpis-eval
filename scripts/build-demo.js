/**
 * Builds the static GitHub Pages site into ./dist-demo:
 * - Official website from ./docs/ at the root (/)
 * - Standalone read-only Vue demo app at ./dist-demo/demo/ (/demo/)
 */
const fs = require('fs');
const path = require('path');
const { build } = require('vite');
const vuePlugin = require('@vitejs/plugin-vue');

const vue = vuePlugin.default || vuePlugin;
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'dist-demo');
const DOCS_DIR = path.join(ROOT, 'docs');
const DEMO_OUT_DIR = path.join(OUT_DIR, 'demo');

async function main() {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Copy website files from docs/ (index.html, site/, assets/, .nojekyll, etc.).
  fs.cpSync(DOCS_DIR, OUT_DIR, {
    recursive: true,
    filter: (src) => path.basename(src) !== '.DS_Store',
  });
  fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '');

  // Build the interactive read-only demo app under dist-demo/demo/.
  await build({
    configFile: false,
    root: path.join(ROOT, 'demo'),
    base: './',
    plugins: [vue()],
    css: {
      preprocessorOptions: {
        less: {},
      },
    },
    resolve: {
      extensions: ['.js', '.vue', '.less', '.css'],
      alias: {
        '$elpisCommon/curl.js': path.join(ROOT, 'demo/mock-curl.js'),
      },
    },
    build: {
      outDir: DEMO_OUT_DIR,
      emptyOutDir: true,
      sourcemap: false,
    },
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
