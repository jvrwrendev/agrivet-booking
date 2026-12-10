import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    host: true,
    // The project may live on an external/network mount where native file
    // watchers (inotify) do not fire. Polling keeps HMR in sync with disk.
    watch: {
      usePolling: true,
      interval: 300,
    },
    proxy: {
      // Keeps API calls same-origin in dev so the httpOnly session cookie
      // is sent without CORS or SameSite=None complications.
      "/api": {
        target: process.env.VITE_API_TARGET ?? "http://localhost:4000",
        changeOrigin: true,
      },
      "/socket.io": {
        target: process.env.VITE_API_TARGET ?? "http://localhost:4000",
        changeOrigin: true,
        ws: true,
      },
    },
  },
});