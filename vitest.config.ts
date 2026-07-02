import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))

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
  },
})
