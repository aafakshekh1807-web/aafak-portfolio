import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/api': `http://localhost:${process.env.PORT ?? 4000}` } },
  // The server build carries its own copy of React, so production needs no client packages.
  ssr: { noExternal: true as const },
  // Fonts stay separate files: the server's security policy does not allow data: fonts.
  build: { target: isSsrBuild ? 'node22' : 'es2022', copyPublicDir: !isSsrBuild, assetsInlineLimit: (file: string) => (file.endsWith('.woff2') ? false : undefined), sourcemap: false, chunkSizeWarningLimit: 900 },
}));
