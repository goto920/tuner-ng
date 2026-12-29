import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const now = new Date()
const jstParts = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
}).formatToParts(now)

const getPart = (type: string) => jstParts.find(p => p.type === type)?.value || ''
const buildDate = `${getPart('year')}-${getPart('month')}-${getPart('day')} ${getPart('hour')}:${getPart('minute')} JST`

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['tuner-worklet.js'],
      manifest: {
        name: 'Tuner NG - Guitar, Vocal & Drum Tuner',
        short_name: 'Tuner NG',
        description: 'ギター・ボーカル単音チューナー＆将来の拡張向け Web Audio チューナー',
        theme_color: '#020617',
        background_color: '#020617',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,wasm}'],
      },
    }),
  ],
  define: {
    __BUILD_DATE__: JSON.stringify(buildDate),
  },
})
