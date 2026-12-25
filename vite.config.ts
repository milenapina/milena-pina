import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Porta 8080 e host aberto: é o que a pré-visualização do Lovable espera.
export default defineConfig({
  server: { host: '::', port: 8080 },
  plugins: [react()],
})
