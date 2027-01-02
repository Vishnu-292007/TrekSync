import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const proxyTarget =
    env.VITE_DEV_API_PROXY_TARGET || "http://127.0.0.1:9080";

  return {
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
          target: proxyTarget,
          ws: true,
        },
        "/location/socket.io": {
          target: proxyTarget,
          ws: true,
        },
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
  };
});