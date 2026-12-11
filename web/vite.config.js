import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/', // absolute, so /level/5 still finds /assets
  server: { port: 8765, fs: { allow: ['..'] } }, // sign data lives in ../data
});
