
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],

  resolve: {
    dedupe: [
      "react",
      "react-dom",
      "react-router-dom",
      "axios",
      "zustand",
      "lucide-react",
      "@tanstack/react-query",
    ],
  },

  server: {
    proxy: {
      "/social/socket.io": {
        target: "http://localhost:9080",
        ws: true,
      },
      "/location/socket.io": {
        target: "http://localhost:9080",
        ws: true,
      },
      "/api": {
        target: "http://localhost:9080",
        changeOrigin: true,
      },
    },
  },
});
