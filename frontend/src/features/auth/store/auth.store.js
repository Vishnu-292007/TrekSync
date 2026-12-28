import { create } from "zustand";

import {
  loginUser,
  registerUser,
} from "../api/auth.api.js";

export const useAuthStore = create((set) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,

  login: async (credentials) => {
    const response = await loginUser(credentials);

    const { user, token } = response.data;

    if (!user || !token) {
      throw new Error("Invalid authentication response.");
    }

    set({
      user,
      accessToken: token,
      isAuthenticated: true,
    });

    return user;
  },

  register: async (userData) => {
    return registerUser(userData);
  },

  logout: () => {
    set({
      user: null,
      accessToken: null,
      isAuthenticated: false,
    });
  },
}));