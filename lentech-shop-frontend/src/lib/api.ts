import axios, {
  AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios'

const apiBaseUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '')

if (import.meta.env.PROD && !apiBaseUrl) {
  throw new Error('VITE_API_URL must be configured for a production build.')
}

export const api = axios.create({
  baseURL: apiBaseUrl || 'http://127.0.0.1:8000/api/v1',
  headers: { Accept: 'application/json' },
  timeout: 20_000,
})

const ACCESS_TOKEN_KEY = 'lentech-access-token'
const REFRESH_TOKEN_KEY = 'lentech-refresh-token'

export interface ApiUser {
  id: number
  email: string
  fullName: string
  phone: string
  role: 'customer' | 'seller' | 'admin'
}

interface TokenResponse {
  access: string
  refresh?: string
}

interface RetriableRequest extends InternalAxiosRequestConfig {
  _retriedAfterRefresh?: boolean
}

export function getAccessToken() {
  return sessionStorage.getItem(ACCESS_TOKEN_KEY)
}

export function getRefreshToken() {
  return sessionStorage.getItem(REFRESH_TOKEN_KEY)
}

export function saveTokens(tokens: TokenResponse) {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, tokens.access)
  if (tokens.refresh) sessionStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh)
}

export function clearTokens() {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY)
  sessionStorage.removeItem(REFRESH_TOKEN_KEY)
}

function notifyAuthenticationExpired() {
  clearTokens()
  window.dispatchEvent(new Event('lentech-auth-expired'))
}

let refreshRequest: Promise<string> | null = null

api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as RetriableRequest | undefined
    const requestUrl = request?.url ?? ''
    const isAuthRequest = /\/auth\/(token|token\/refresh|register|logout)\/?$/.test(requestUrl)
    if (error.response?.status !== 401 || !request || request._retriedAfterRefresh || isAuthRequest) {
      return Promise.reject(error)
    }

    const refresh = getRefreshToken()
    if (!refresh) {
      notifyAuthenticationExpired()
      return Promise.reject(error)
    }

    request._retriedAfterRefresh = true
    try {
      refreshRequest ??= axios
        .post<TokenResponse>(`${api.defaults.baseURL}/auth/token/refresh/`, { refresh }, { timeout: 20_000 })
        .then(({ data }) => {
          saveTokens(data)
          return data.access
        })
        .finally(() => {
          refreshRequest = null
        })
      const access = await refreshRequest
      request.headers.Authorization = `Bearer ${access}`
      return api(request)
    } catch (refreshError) {
      notifyAuthenticationExpired()
      return Promise.reject(refreshError)
    }
  },
)

export class ApiRequestError extends Error {
  readonly status?: number
  readonly fields?: unknown

  constructor(message: string, status?: number, fields?: unknown) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.fields = fields
  }
}

function firstFieldError(fields: unknown): string | undefined {
  if (typeof fields === 'string') return fields
  if (Array.isArray(fields)) {
    for (const field of fields) {
      const message = firstFieldError(field)
      if (message) return message
    }
    return undefined
  }
  if (fields && typeof fields === 'object') {
    for (const field of Object.values(fields)) {
      const message = firstFieldError(field)
      if (message) return message
    }
  }
  return undefined
}

export function getApiError(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (axios.isAxiosError(error)) {
    const payload = error.response?.data as {
      error?: { detail?: string; fields?: unknown }
      detail?: string
    } | undefined
    const detail = payload?.error?.detail ?? payload?.detail
    const fieldError = firstFieldError(payload?.error?.fields)
    return new ApiRequestError(
      fieldError && (!detail || detail === 'The request could not be completed.')
        ? fieldError
        : detail ?? fieldError ?? fallback,
      error.response?.status,
      payload?.error?.fields,
    )
  }
  if (error instanceof Error) return new ApiRequestError(error.message)
  return new ApiRequestError(fallback)
}

export interface PaginatedResponse<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export async function getAllPages<T>(endpoint: string, params?: Record<string, string>) {
  const results: T[] = []
  let url: string | null = endpoint
  let firstPage = true
  let pageCount = 0
  while (url && pageCount < 100) {
    const response: import('axios').AxiosResponse<PaginatedResponse<T> | T[]> = await api.get<PaginatedResponse<T> | T[]>(url, {
      params: firstPage ? params : undefined,
    })
    const body: PaginatedResponse<T> | T[] = response.data
    if (Array.isArray(body)) return body
    results.push(...body.results)
    url = body.next
    firstPage = false
    pageCount += 1
  }
  if (url) throw new ApiRequestError('The catalogue has too many pages to load safely.')
  return results
}
