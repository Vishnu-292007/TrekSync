import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { clearUserQueryCaches } from './authCacheRegistry.js'

const storageKey = 'treksync.auth.v1'
const cookieStorage = {
  getItem(name) {
    if (typeof document === 'undefined') return null
    const prefix = `${encodeURIComponent(name)}=`
    const entry = document.cookie.split('; ').find((cookie) => cookie.startsWith(prefix))
    return entry ? decodeURIComponent(entry.slice(prefix.length)) : null
  },
  setItem(name, value) {
    if (typeof document === 'undefined') return
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Path=/; SameSite=Lax${secure}`
  },
  removeItem(name) {
    if (typeof document === 'undefined') return
    document.cookie = `${encodeURIComponent(name)}=; Path=/; Max-Age=0; SameSite=Lax`
  },
}

export const useAuthStore = create(persist((set, get) => ({
  token: null,
  user: null,
  setSession: ({ token, user }) => {
    const previousId = get().user?._id
    if (previousId && previousId !== user?._id) clearUserQueryCaches()
    set({ token, user })
  },
  setUser: (user) => set({ user }),
  clearSession: () => {
    clearUserQueryCaches()
    set({ token: null, user: null })
  },
}), {
  name: storageKey,
  storage: createJSONStorage(() => cookieStorage),
  partialize: ({ token }) => ({ token }),
}))

export function refreshAuthSessionFromStorage() {
  let persistedToken = null
  try {
    const raw = cookieStorage.getItem(storageKey)
    persistedToken = raw ? JSON.parse(raw)?.state?.token ?? null : null
  } catch {
    persistedToken = null
  }

  const currentToken = useAuthStore.getState().token
  if (persistedToken !== currentToken) {
    clearUserQueryCaches()
    useAuthStore.setState({ token: persistedToken, user: null })
  }
}
