import { defineConfig } from 'vite';

// a classic script instead of a module, so dist/index.html also opens straight from disk
const openableFromDisk = () => ({
  name: 'openable-from-disk',
  transformIndexHtml: {
    order: 'post',
    handler: (html, context) => context.bundle
      ? html.replaceAll(' crossorigin', '').replace('type="module"', 'defer')
      : html,
  },
});

export default defineConfig({
  base: './',
  plugins: [openableFromDisk()],
  build: {
    cssCodeSplit: false,
    modulePreload: { polyfill: false },
    rolldownOptions: { output: { format: 'iife' } },
  },
});
