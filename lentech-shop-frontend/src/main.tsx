import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './context/AuthContext'
import { StorefrontProvider } from './context/StorefrontProvider'
import { queryClient } from './lib/queryClient'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StorefrontProvider>
          <App />
        </StorefrontProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
