import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: '0.0.0.0' },
  build: {
    target: ['es2020', 'chrome91', 'edge91'],
    sourcemap: false,
    minify: 'esbuild',
    cssMinify: true,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/functions'],
          qrcode: ['qrcode'],
          jspdf: ['jspdf'],
          exceljs: ['exceljs'],
        },
      },
    },
  },
});
