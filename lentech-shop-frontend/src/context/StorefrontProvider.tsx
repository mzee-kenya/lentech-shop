import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { StorefrontContext, type StorefrontState } from './storefrontContext'
import { useAuth } from './useAuth'
import { api, getApiError } from '../lib/api'
import { mapApiProduct } from '../lib/catalogApi'

interface ApiCart {
  items: { product: Parameters<typeof mapApiProduct>[0]; quantity: number }[]
}

interface ApiWishlist {
  productIds: string[]
}

function readStoredCart(): Record<string, number> {
  try {
    const stored = localStorage.getItem('lentech-cart')
    if (!stored) return {}
    const value: unknown = JSON.parse(stored)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    return Object.fromEntries(
      Object.entries(value).filter(
        ([id, quantity]) => id && Number.isInteger(quantity) && Number(quantity) > 0,
      ),
    ) as Record<string, number>
  } catch (error) {
    console.warn('Saved cart data could not be read.', error)
    return {}
  }
}

function readStoredWishlist(): string[] {
  try {
    const stored = localStorage.getItem('lentech-wishlist')
    if (!stored) return []
    const value: unknown = JSON.parse(stored)
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
  } catch (error) {
    console.warn('Saved wishlist data could not be read.', error)
    return []
  }
}

export function StorefrontProvider({ children }: { children: ReactNode }) {
  const [cartItems, setCartItems] = useState<Record<string, number>>(readStoredCart)
  const [wishlistIds, setWishlistIds] = useState<string[]>(readStoredWishlist)
  const [cartLoading, setCartLoading] = useState(false)
  const [commerceError, setCommerceError] = useState('')
  const { user, isLoading: authLoading } = useAuth()

  const saveGuestCart = useCallback((items: Record<string, number>) => {
    try {
      localStorage.setItem('lentech-cart', JSON.stringify(items))
    } catch (error) {
      console.warn('Cart changes could not be saved in this browser.', error)
    }
  }, [])

  const saveGuestWishlist = useCallback((items: string[]) => {
    try {
      localStorage.setItem('lentech-wishlist', JSON.stringify(items))
    } catch (error) {
      console.warn('Wishlist changes could not be saved in this browser.', error)
    }
  }, [])

  const updateCart = useCallback((cart: ApiCart) => {
    setCartItems(Object.fromEntries(cart.items.map(({ product, quantity }) => [product.id, quantity])))
  }, [])

  const refreshRemoteCommerce = useCallback(async () => {
    const [cartResponse, wishlistResponse] = await Promise.all([api.get<ApiCart>('/cart/'), api.get<ApiWishlist>('/wishlist/')])
    updateCart(cartResponse.data)
    setWishlistIds(wishlistResponse.data.productIds)
  }, [updateCart])

  useEffect(() => {
    if (authLoading) return
    let active = true
    async function loadCommerce() {
      if (!user) {
        await Promise.resolve()
        if (active) {
          setCartItems(readStoredCart())
          setWishlistIds(readStoredWishlist())
          setCartLoading(false)
        }
        return
      }
      setCartLoading(true)
      setCommerceError('')
      try {
        const cartResponse = await api.get<ApiCart>('/cart/')
        let cart = cartResponse.data
        let serverQuantities = Object.fromEntries(
          cart.items.map(({ product, quantity }) => [product.id, quantity]),
        ) as Record<string, number>
        const guestCart = readStoredCart()
        for (const [productId, guestQuantity] of Object.entries(guestCart)) {
          if (!active) return
          const currentQuantity = serverQuantities[productId]
          const response = currentQuantity
            ? await api.patch<ApiCart>(`/cart/items/${encodeURIComponent(productId)}/`, {
                quantity: currentQuantity + guestQuantity,
              })
            : await api.post<ApiCart>('/cart/items/', { productId, quantity: guestQuantity })
          cart = response.data
          serverQuantities = Object.fromEntries(
            cart.items.map(({ product, quantity }) => [product.id, quantity]),
          ) as Record<string, number>
          const remaining = { ...readStoredCart() }
          delete remaining[productId]
          saveGuestCart(remaining)
        }

        const guestWishlist = readStoredWishlist()
        for (const productId of guestWishlist) {
          if (!active) return
          await api.post('/wishlist/', { productId })
          const remaining = readStoredWishlist().filter((id) => id !== productId)
          saveGuestWishlist(remaining)
        }
        const [currentCart, currentWishlist] = await Promise.all([
          api.get<ApiCart>('/cart/'),
          api.get<ApiWishlist>('/wishlist/'),
        ])
        if (active) {
          updateCart(currentCart.data)
          setWishlistIds(currentWishlist.data.productIds)
        }
      } catch (error) {
        if (active) setCommerceError(getApiError(error, 'Could not load your saved bag and wishlist.').message)
      } finally {
        if (active) setCartLoading(false)
      }
    }

    void loadCommerce()
    return () => {
      active = false
    }
  }, [authLoading, user, saveGuestCart, saveGuestWishlist, updateCart])

  const refreshCommerce = useCallback(async () => {
    if (user) {
      await refreshRemoteCommerce()
      return
    }
    setCartItems(readStoredCart())
    setWishlistIds(readStoredWishlist())
  }, [refreshRemoteCommerce, user])

  const value = useMemo<StorefrontState>(
    () => ({
      cartItems,
      cartCount: Object.values(cartItems).reduce((total, quantity) => total + quantity, 0),
      cartLoading,
      commerceError,
      wishlistIds,
      clearCommerceError: () => setCommerceError(''),
      refreshCommerce,
      addToCart: async (productId, quantity = 1) => {
        if (quantity <= 0) return
        setCommerceError('')
        if (user) {
          try {
            const response = await api.post<ApiCart>('/cart/items/', { productId, quantity })
            updateCart(response.data)
          } catch (error) {
            const apiError = getApiError(error, 'This item could not be added to your bag.')
            setCommerceError(apiError.message)
            throw apiError
          }
          return
        }
        setCartItems((current) => ({
          ...current,
          [productId]: (current[productId] ?? 0) + quantity,
        }))
        const next = readStoredCart()
        next[productId] = (next[productId] ?? 0) + quantity
        saveGuestCart(next)
      },
      setCartQuantity: async (productId, quantity) => {
        setCommerceError('')
        if (user) {
          try {
            if (quantity <= 0) {
              await api.delete(`/cart/items/${encodeURIComponent(productId)}/`)
              const next = { ...cartItems }
              delete next[productId]
              setCartItems(next)
            } else {
              const response = await api.patch<ApiCart>(
                `/cart/items/${encodeURIComponent(productId)}/`,
                { quantity },
              )
              updateCart(response.data)
            }
          } catch (error) {
            const apiError = getApiError(error, 'Your bag could not be updated.')
            setCommerceError(apiError.message)
            throw apiError
          }
          return
        }
        setCartItems((current) => {
          if (quantity <= 0) {
            const next = { ...current }
            delete next[productId]
            saveGuestCart(next)
            return next
          }
          const next = { ...current, [productId]: quantity }
          saveGuestCart(next)
          return next
        })
      },
      removeFromCart: async (productId) => {
        setCommerceError('')
        if (user) {
          try {
            await api.delete(`/cart/items/${encodeURIComponent(productId)}/`)
          } catch (error) {
            const apiError = getApiError(error, 'This item could not be removed from your bag.')
            setCommerceError(apiError.message)
            throw apiError
          }
        }
        setCartItems((current) => {
          const next = { ...current }
          delete next[productId]
          if (!user) saveGuestCart(next)
          return next
        })
      },
      clearCart: async () => {
        if (user) {
          try {
            await api.delete('/cart/clear/')
          } catch (error) {
            const apiError = getApiError(error, 'Your bag could not be cleared.')
            setCommerceError(apiError.message)
            throw apiError
          }
        } else {
          saveGuestCart({})
        }
        setCartItems({})
      },
      toggleWishlist: async (productId) => {
        setCommerceError('')
        const isSaved = wishlistIds.includes(productId)
        if (user) {
          try {
            if (isSaved) {
              await api.delete(`/wishlist/items/${encodeURIComponent(productId)}/`)
              setWishlistIds((current) => current.filter((id) => id !== productId))
            } else {
              await api.post('/wishlist/', { productId })
              const response = await api.get<ApiWishlist>('/wishlist/')
              setWishlistIds(response.data.productIds)
            }
          } catch (error) {
            const apiError = getApiError(error, 'Your wishlist could not be updated.')
            setCommerceError(apiError.message)
            throw apiError
          }
          return
        }
        setWishlistIds((current) =>
          isSaved ? current.filter((id) => id !== productId) : [...current, productId],
        )
        saveGuestWishlist(
          isSaved
            ? wishlistIds.filter((id) => id !== productId)
            : [...wishlistIds, productId],
        )
      },
    }),
    [
      cartItems,
      cartLoading,
      commerceError,
      wishlistIds,
      user,
      refreshCommerce,
      saveGuestCart,
      saveGuestWishlist,
      updateCart,
    ],
  )

  return <StorefrontContext.Provider value={value}>{children}</StorefrontContext.Provider>
}
