import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthSessionProvider } from "../../shared/auth/AuthSession.jsx";
import { registerAuthQueryClient } from "../../shared/auth/authCacheRegistry.js";
import router from "./app/router.jsx";
import "./index.css";
import "./web-app.css";

const queryClient = new QueryClient();
registerAuthQueryClient(queryClient);

ReactDOM.createRoot(
  document.getElementById("root")
).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthSessionProvider>
        <RouterProvider router={router} />
      </AuthSessionProvider>
    </QueryClientProvider>
  </React.StrictMode>
);
