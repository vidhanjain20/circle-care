import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    root: 'frontend',
    plugins: [react(), tailwindcss()],
    build: { outDir: '../dist', emptyOutDir: true },
    server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:' + (env.PORT || '3000') } }
  }
})
