import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "127.0.0.1",
    port: 3000,
    strictPort: true,
    proxy: {
      '/core': {
        target: 'http://127.0.0.1:4190',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (out, req) => {
            if (req.headers.origin === 'http://127.0.0.1:3000' || req.headers.origin === 'http://localhost:3000') {
              out.setHeader('Origin', 'http://127.0.0.1:4190');
            }
          });
        },
      },
    },
  },
});
