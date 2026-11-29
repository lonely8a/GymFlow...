import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    // PWA: el socio puede instalar la app y mostrar su QR desde el celular (tesis, 2.2.1)
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'GymFlow',
        short_name: 'GymFlow',
        description: 'Gestión de membresías, pagos y acceso para gimnasios',
        theme_color: '#0f172a',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: { navigateFallbackDenylist: [/^\/api/] },
    }),
  ],
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
