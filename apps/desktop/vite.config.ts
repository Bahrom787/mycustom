import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Keep Rust compiler output visible when Vite runs under `tauri dev`.
  clearScreen: false,
  server: {
    // Tauri loads the dev server from a fixed address (see tauri.conf.json).
    port: 1420,
    strictPort: true,
  },
  build: {
    // WebView2 on Windows is evergreen Chromium.
    target: 'chrome120',
  },
  test: {
    environment: 'jsdom',
  },
});
