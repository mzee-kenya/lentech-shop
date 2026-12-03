import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { AuthContext, type AuthState, type RegistrationData } from './authTypes'
import {
  api,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  getApiError,
  saveTokens,
  type ApiUser,
} from '../lib/api'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const reloadProfile = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null)
      return
    }
    const response = await api.get<ApiUser>('/profile/')
    setUser(response.data)
  }, [])

  const signOut = useCallback(async () => {
    const refresh = getRefreshToken()
    try {
      if (refresh) await api.post('/auth/logout/', { refresh })
    } finally {
      clearTokens()
      setUser(null)
      window.dispatchEvent(new Event('lentech-auth-change'))
    }
  }, [])

  useEffect(() => {
    let active = true
    const onExpired = () => {
      setUser(null)
      setIsLoading(false)
      window.dispatchEvent(new Event('lentech-auth-change'))
    }
    window.addEventListener('lentech-auth-expired', onExpired)
    async function restoreSession() {
      try {
        if (getAccessToken()) await reloadProfile()
      } catch {
        clearTokens()
        if (active) setUser(null)
      } finally {
        if (active) setIsLoading(false)
      }
    }
    void restoreSession()
    return () => {
      active = false
      window.removeEventListener('lentech-auth-expired', onExpired)
    }
  }, [reloadProfile])

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const response = await api.post<{ access: string; refresh: string; user: ApiUser }>(
        '/auth/token/',
        { email, password },
      )
      saveTokens(response.data)
      setUser(response.data.user)
      window.dispatchEvent(new Event('lentech-auth-change'))
    } catch (error) {
      throw getApiError(error, 'Could not sign in. Check your email and password.')
    }
  }, [])

  const register = useCallback(async (data: RegistrationData) => {
    try {
      await api.post('/auth/register/', data)
      await api.post('/auth/token/', { email: data.email, password: data.password }).then(({ data: tokens }) => {
        saveTokens(tokens)
        setUser(tokens.user)
      })
      window.dispatchEvent(new Event('lentech-auth-change'))
    } catch (error) {
      throw getApiError(error, 'Could not create your account.')
    }
  }, [])

  const value = useMemo<AuthState>(
    () => ({ user, isLoading, signIn, register, signOut, reloadProfile }),
    [user, isLoading, signIn, register, signOut, reloadProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
