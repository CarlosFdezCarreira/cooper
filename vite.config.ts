import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

export default defineConfig({
  plugins: [preact()],
  build: {
    target: "es2022",
    cssMinify: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          hls: ["hls.js"]
        }
      }
    }
  },
  server: {
    port: 5173,
    proxy: {
      "/jf": {
        target: process.env.JELLYFIN_UPSTREAM || "http://localhost:8096",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/jf/, "")
      }
    }
  }
});
