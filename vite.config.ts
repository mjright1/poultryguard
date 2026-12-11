import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const requestedBase = env.VITE_BASE_PATH?.trim();
  const base = requestedBase ? `/${requestedBase.replace(/^\/+|\/+$/g, '')}/` : '/';

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['poultryguard-icon.svg', 'poultryguard-icon-192.png', 'poultryguard-icon-512.png'],
        manifest: {
          id: './',
          name: 'FLOCKORA · The Intelligent Poultry Ecosystem',
          short_name: 'FLOCKORA',
          description: 'The Intelligent Poultry Ecosystem — Connect • Innovate • Thrive.',
          start_url: './',
          scope: './',
          display: 'standalone',
          background_color: '#f5f7f2',
          theme_color: '#2f7d4a',
          icons: [
            {
              src: 'poultryguard-icon-192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: 'poultryguard-icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{css,html,js,png,svg,webmanifest,woff2}'],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/@fluentui/react-icons')) return 'fluent-icons';
            if (id.includes('node_modules/@fluentui')) return 'fluent-ui';
            if (id.includes('node_modules/react-router')) return 'router';
            if (id.includes('node_modules/motion')) return 'motion';
            return undefined;
          },
        },
      },
    },
    server: { host: true, allowedHosts: true, strictPort: false },
    test: {
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      globals: true,
      include: ['src/**/*.test.{ts,tsx}'],
      testTimeout: 30000,
      maxWorkers: 2,
    },
  };
});
