import { createContext, useContext, useEffect, useState } from 'react'
import { getCurrentUser } from './auth.api.js'
import { refreshAuthSessionFromStorage, useAuthStore } from './authStore.js'

const SessionContext = createContext(false)

export function AuthSessionProvider({ children }) {
  const token = useAuthStore((state) => state.token)
  const setUser = useAuthStore((state) => state.setUser)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const syncSession = () => refreshAuthSessionFromStorage()
    window.addEventListener('focus', syncSession)
    document.addEventListener('visibilitychange', syncSession)
    return () => {
      window.removeEventListener('focus', syncSession)
      document.removeEventListener('visibilitychange', syncSession)
    }
  }, [])

  useEffect(() => {
    let active = true
    if (!token) {
      setReady(true)
      return () => { active = false }
    }

    setReady(false)
    getCurrentUser()
      .then((user) => { if (active) setUser(user) })
      .catch(() => {})
      .finally(() => { if (active) setReady(true) })

    return () => { active = false }
  }, [token, setUser])

  return <SessionContext.Provider value={ready}>{children}</SessionContext.Provider>
}

export function useAuthSessionReady() {
  return useContext(SessionContext)
}
