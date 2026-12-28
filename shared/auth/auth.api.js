import api from './axios.js'

export async function loginUser(credentials) {
  const response = await api.post('/api/v1/users/login', credentials)
  return response.data.data
}

export async function registerUser(details) {
  const response = await api.post('/api/v1/users/register', details)
  return response.data.data
}

export async function getCurrentUser() {
  const response = await api.get('/api/v1/users/profile')
  return response.data.data
}
