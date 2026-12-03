import { createContext } from 'react'

export interface StorefrontState {
  cartCount: number
  cartItems: Record<string, number>
  cartLoading: boolean
  commerceError: string
  wishlistIds: string[]
  clearCommerceError: () => void
  refreshCommerce: () => Promise<void>
  addToCart: (productId: string, quantity?: number) => Promise<void>
  setCartQuantity: (productId: string, quantity: number) => Promise<void>
  removeFromCart: (productId: string) => Promise<void>
  clearCart: () => Promise<void>
  toggleWishlist: (productId: string) => Promise<void>
}

export const StorefrontContext = createContext<StorefrontState | null>(null)
