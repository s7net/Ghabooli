import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 10)) }, // shown on the support page
  base: '/', // absolute, so /level/5 still finds /assets
  server: { port: 8765, fs: { allow: ['..'] } }, // sign data lives in ../data
});
