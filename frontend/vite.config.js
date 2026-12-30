<<<<<<< HEAD
import { defineConfig, loadEnv } from "vite";
=======

import { defineConfig } from "vite";
>>>>>>> 83a4d72721af56481f596fcc888d24dbdf8b8358
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react(), tailwindcss()],

<<<<<<< HEAD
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
          target: env.VITE_DEV_API_PROXY_TARGET || "http://127.0.0.1:9080",
          changeOrigin: true,
        },
=======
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
>>>>>>> 83a4d72721af56481f596fcc888d24dbdf8b8358
      },
    },
  };
});
