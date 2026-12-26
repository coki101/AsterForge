import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {rollupOptions:{output:{manualChunks(id){if(id.includes("/node_modules/three/"))return "three";if(id.includes("/node_modules/recharts/")||id.includes("/node_modules/d3-"))return "charts";}}}},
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
