import api from "../../../lib/axios.js";

export async function registerUser(userData) {
  const response = await api.post(
    "/api/v1/users/register",
    userData
  );

  return response.data;
}

export async function loginUser(credentials) {
  const response = await api.post(
    "/api/v1/users/login",
    credentials
  );

  return response.data;
}

export async function getUserProfile(accessToken) {
  const response = await api.get(
    "/api/v1/users/profile",
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  return response.data;
}