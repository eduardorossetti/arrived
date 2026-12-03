import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Encaminha a API do Supabase local pelo mesmo endereço do app, para expor tudo por um único túnel.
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
