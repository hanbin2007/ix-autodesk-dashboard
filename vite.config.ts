import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// File-change events don't reach the Mac over the SMB share this project usually lives on,
// so the dev server polls there. Set VITE_POLL=1 to force polling anywhere else.
const usePolling = process.cwd().startsWith('/Volumes/') || process.env.VITE_POLL === '1';

export default defineConfig({
  root: fromRoot('./apps/dashboard'),
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@ixa\/ui$/, replacement: fromRoot('./packages/ui/src/index.ts') },
      { find: /^@ixa\/ui\/(.*)$/, replacement: `${fromRoot('./packages/ui/src')}/$1` },
      { find: /^@\/(.*)$/, replacement: `${fromRoot('./apps/dashboard/src')}/$1` },
    ],
  },
  server: {
    host: true,
    port: 5180,
    watch: usePolling ? { usePolling: true, interval: 300 } : undefined,
    fs: { allow: [fromRoot('.')] },
  },
  preview: { host: true, port: 4173 },
  build: {
    outDir: fromRoot('./dist'),
    emptyOutDir: true,
    // The entry chunk is mostly React DOM (about 180 kB gzipped); pages load as their own chunks.
    chunkSizeWarningLimit: 700,
  },
  test: {
    root: fromRoot('.'),
    environment: 'jsdom',
    setupFiles: [fromRoot('./test/setup.ts')],
    include: ['packages/**/*.test.{ts,tsx}', 'apps/**/*.test.{ts,tsx}'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
