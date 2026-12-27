import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import queryClient from './lib/queryClient'
import { AuthSessionProvider } from '../../../shared/auth/AuthSession.jsx'
import { registerAuthQueryClient } from '../../../shared/auth/authCacheRegistry.js'
import './index.css'
import App from './App.jsx'

registerAuthQueryClient(queryClient)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthSessionProvider>
        <App />
      </AuthSessionProvider>
    </QueryClientProvider>
  </StrictMode>,
)
