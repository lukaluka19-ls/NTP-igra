import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', '.wrangler/'] },
  js.configs.recommended,
  { files: ['src/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['server/**/*.js'], languageOptions: { globals: { ...globals.serviceworker, WebSocketPair: 'readonly' } } },
  { files: ['tests/**/*.js', 'tools/**/*.js', '*.config.js'], languageOptions: { globals: globals.node } },
  { files: ['tools/preview/**/*.js', 'tools/heads/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['tools/**/*.mjs'], languageOptions: { globals: globals.node } },
];
