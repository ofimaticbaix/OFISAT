import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'OFISAT',
        short_name: 'OFISAT',
        description: 'Gestión moderna de servicios técnicos',
        theme_color: '#ea580c',
        background_color: '#fefcf8',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        // Excluir chunks por-ruta del precache — se cachean en runtime.
        globPatterns: ['**/*.{js,css,html,ico,svg}'],
        navigateFallbackDenylist: [/^\/api\//],
        // Aplicar el SW nuevo en cuanto se instale, sin esperar a que el
        // usuario cierre todas las pestañas. Imprescindible para que un
        // deploy llegue al instante: sin esto los usuarios ven el bundle
        // viejo aunque `registerType: 'autoUpdate'` esté activo.
        skipWaiting: true,
        clientsClaim: true,
        // Purga precaches de versiones anteriores (ahorra espacio en
        // disco del cliente y evita que assets stale persistan).
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
