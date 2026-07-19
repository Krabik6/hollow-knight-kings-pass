import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: 'assets',
  server: {
    port: Number(process.env.PORT) || 5173,
    strictPort: false,
  },
});
