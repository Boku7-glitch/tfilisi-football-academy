import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Unit tests: `npm test` (runs once) or `npm run test:watch`.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'server-only': fileURLToPath(new URL('./tests/stubs/server-only.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
