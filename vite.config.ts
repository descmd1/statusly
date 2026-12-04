import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Where `npm run dev` forwards /api. Defaults to a backend on this machine; set
  // API_PROXY_TARGET (e.g. in .env.development.local) to use a deployed one instead.
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.API_PROXY_TARGET || 'http://localhost:3000';
  const proxy = { target, changeOrigin: true, secure: true };

  return {
    plugins: [react()],
    server: {
      port: 5173,
      host: true,
      proxy: { '/api': proxy, '/files': proxy },
    },
  };
});
