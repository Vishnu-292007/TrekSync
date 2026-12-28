import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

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
      "/api": {
        target: "http://localhost:9080",
        changeOrigin: true,
      },
    },
  },
});