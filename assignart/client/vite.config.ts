import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/api': `http://localhost:${process.env.PORT ?? 4000}` } },
  // Fonts stay separate files: the server's security policy does not allow data: fonts.
  build: { target: 'es2022', assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined), sourcemap: false, chunkSizeWarningLimit: 900 },
});
