import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
      '/register': 'http://localhost:5000',
      '/login': 'http://localhost:5000',
      '/add-product': 'http://localhost:5000',
      '/select-product': 'http://localhost:5000',
      '/select-one': 'http://localhost:5000',
      '/update-product': 'http://localhost:5000',
      '/delete-product': 'http://localhost:5000',
      '/in': 'http://localhost:5000',
      '/out': 'http://localhost:5000',
    },
  },
})
