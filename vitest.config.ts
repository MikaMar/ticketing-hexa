import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@domain': resolve(__dirname, './domain'),
      '@adapters': resolve(__dirname, './adapters'),
      '@bootstrap': resolve(__dirname, './bootstrap'),
    },
  },
  test: {
    globals: true,
    env: {
      // bootstrap/shared.ts requires DATABASE_URL at import time to build the
      // Drizzle client. pg's Pool connects lazily, so this never needs to be
      // reachable: no route test exercises the production `bootstrap` singleton,
      // they all build their own use cases with explicit repositories.
      DATABASE_URL: 'postgres://user:password@localhost:5432/ticketing_test',
    },
  },
});
