import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 8765, fs: { allow: ['..'] } }, // sign data lives in ../data
});
