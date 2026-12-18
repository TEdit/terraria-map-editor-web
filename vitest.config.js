import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      'terraria-world-file/browser': fileURLToPath(new URL('./terraria-world-file-ts/src/platform/browser.ts', import.meta.url)),
      'terraria-world-file': fileURLToPath(new URL('./terraria-world-file-ts/src/index.ts', import.meta.url))
    }
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        '**/*.test.{js,jsx}',
        '__mocks__/'
      ]
    }
  }
});
