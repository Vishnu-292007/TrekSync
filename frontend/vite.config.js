import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],

  resolve: {
    dedupe: ["react", "react-dom"],
  },

  server: {
    proxy: {
      "/api/v1": {
        target: "http://localhost:9080",
        changeOrigin: true,
      },
      "/api/groups": {
        target: "http://localhost:9080",
        changeOrigin: true,
      },
    },
  },
});