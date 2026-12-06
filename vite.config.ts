import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Proxies the local Supabase API through the same origin as the app so everything can be exposed via a single tunnel.
const supabaseLocal = 'http://127.0.0.1:55421'
const proxy = {
  '/auth/v1': supabaseLocal,
  '/rest/v1': supabaseLocal,
  '/realtime/v1': { target: supabaseLocal, ws: true },
}

export default defineConfig({
  plugins: [react()],
  server: { host: true, proxy },
  preview: {
    host: true,
    port: 4173,
    strictPort: true,
    allowedHosts: ['.trycloudflare.com', '.ngrok-free.app', '.ngrok.app'],
    proxy,
  },
})
