import { useAuthStore as useSharedAuthStore } from "../../../../../shared/auth/authStore.js";

import {
  loginUser,
  registerUser,
} from "../../../../../shared/auth/auth.api.js";

async function login(credentials) {
  const response = await loginUser(credentials);

  const { user, token } = response ?? {};

  if (!user || !token) {
    throw new Error("Invalid authentication response.");
  }

  useSharedAuthStore.getState().setSession({
    user,
    token,
  });

  return user;
}

async function register(userData) {
  return registerUser(userData);
}

function logout() {
  useSharedAuthStore.getState().clearSession();
}

export function useAuthStore(selector) {
  return useSharedAuthStore((state) =>
    selector({
      user: state.user,
      accessToken: state.token,
      isAuthenticated: Boolean(state.token),
      login,
      register,
      logout,
    })
  );
}