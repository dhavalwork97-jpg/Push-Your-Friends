import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5173,
    host: true,
    proxy: {
      "/matchmake": {
        target: "http://localhost:2567",
        changeOrigin: true,
      },
      // Colyseus room WebSocket endpoint: /<processId>/<roomId>
      "^/[A-Za-z0-9_-]{8,12}/[A-Za-z0-9_-]{8,12}": {
        target: "ws://localhost:2567",
        ws: true,
        changeOrigin: true,
      },
    },
  },
  build: {
    target: "es2022",
  },
});
