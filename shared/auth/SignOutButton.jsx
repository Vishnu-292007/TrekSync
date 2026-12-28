import { LogOut } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from './authStore.js'
import './auth.css'

export default function SignOutButton() {
  const clearSession = useAuthStore((state) => state.clearSession)
  const navigate = useNavigate()

  function signOut() {
    clearSession()
    navigate('/login', { replace: true })
  }

  return <button className="auth-signout" type="button" onClick={signOut}><LogOut size={15} />Sign out</button>
}
