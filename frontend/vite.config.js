import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],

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
