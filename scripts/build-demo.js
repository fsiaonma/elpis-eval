/**
 * Builds the standalone read-only static demo site into ./dist-demo
 * for GitHub Pages (or any static file host).
 */
const path = require('path');
const { build } = require('vite');
const vuePlugin = require('@vitejs/plugin-vue');

const vue = vuePlugin.default || vuePlugin;
const ROOT = path.resolve(__dirname, '..');

async function main() {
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
      outDir: path.join(ROOT, 'dist-demo'),
      emptyOutDir: true,
      sourcemap: false,
    },
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
