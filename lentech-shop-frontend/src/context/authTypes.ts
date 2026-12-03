import { createContext } from 'react'
import type { ApiUser } from '../lib/api'

export interface RegistrationData {
  fullName: string
  email: string
  phone: string
  password: string
  confirmPassword: string
}

export interface AuthState {
  user: ApiUser | null
  isLoading: boolean
  signIn: (email: string, password: string) => Promise<void>
  register: (data: RegistrationData) => Promise<void>
  signOut: () => Promise<void>
  reloadProfile: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)
