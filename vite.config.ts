/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import pkg from './package.json' with { type: 'json' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    rolldownOptions: {
      // The privacy policy is plain HTML, so it can be read without JavaScript and sends no telemetry.
      input: ['index.html', 'privacy.html'],
    },
  },
  server: {
    // In development, forward API calls to the local Spring Boot server so the
    // browser sees one origin and no CORS setup is needed.
    proxy: {
      '/api': {
        target: process.env.API_PROXY_TARGET ?? 'http://localhost:8080',
        changeOrigin: true,
        // Browsers name the page's origin when they change data. The API would see that it isn't its
        // own and refuse the request.
        configure: (proxy) => proxy.on('proxyReq', (request) => request.removeHeader('origin')),
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
})
