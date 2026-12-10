import { useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  CreditCard,
  Heart,
  LockKeyhole,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  UserRound,
  Eye,
  EyeOff,
  Camera,
  MessageCircle,
  Music2,
} from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useStorefront } from '../context/useStorefront'
import { useAuth } from '../context/useAuth'
import { useProducts } from '../hooks/useCatalog'
import { api, getAllPages, getApiError } from '../lib/api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { StoreProduct } from '../data/products'
import PriceDisplay from '../components/catalogue/PriceDisplay'
import './Marketplace.css'

const money = (amount: number) =>
  `KES ${amount.toLocaleString('en-KE', { maximumFractionDigits: 0 })}`

interface CustomerInfo {
  fullName: string
  email: string
  phone: string
}

interface OrderLine {
  productId: string
  name: string
  image: string
  quantity: number
  price: number
}

interface CompletedOrder {
  reference: string
  status: string
  paymentStatus: string
  customer: CustomerInfo
  items: OrderLine[]
  county: string
  town: string
  estate: string
  street: string
  instructions: string
  deliveryMethod: 'standard' | 'express'
  paymentMethod: string
  subtotal: number
  deliveryFee: number
  total: number
  paymentNotice?: string
}

interface ApiOrder {
  reference: string
  status: string
  payment_status: string
  paymentMethod: string
  deliveryMethod: 'standard' | 'express'
  fullName: string
  email: string
  phone: string
  delivery_address: { county: string; town: string; estate: string; street: string }
  delivery_instructions: string
  items: { productId: string; name: string; image: string; quantity: number; unit_price: string }[]
  subtotal: string
  delivery_fee: string
  total: string
  created_at: string
}

interface DeliveryMethod {
  code: 'standard' | 'express'
  label: string
  description: string
  fee: string
}

interface ApiAddress {
  id: number
  label: string
  county: string
  town: string
  estate: string
  street: string
  instructions: string
  is_default: boolean
}

interface ManagedProduct {
  id: number
  slug: string
  name: string
  description: string
  category: string
  price: string
  previous_price: string | null
  stock: number
  sku: string
  status: string
}

interface ApiCategory {
  id: number
  name: string
  display_label: string
  slug: string
  is_active: boolean
}

interface SellerProfile {
  id: number
  businessName: string
  approvalStatus: 'pending' | 'approved' | 'rejected' | 'suspended'
  contactEmail: string
}

interface SellerMetrics {
  productCount: number
  pendingProducts: number
  lowStockCount: number
  unitsSold: number
  grossSales: string
  orderCount: number
}

interface AdminMetrics {
  customers: number
  sellers: number
  pendingSellerApplications: number
  products: number
  pendingProducts: number
  orders: number
  unresolvedPayments: number
  paidSales: string
  categories: number
  unreviewedReviews: number
}

interface SellerRecord {
  id: number
  businessName: string
  approvalStatus: 'pending' | 'approved' | 'rejected' | 'suspended'
  contactEmail: string
  user: { email: string; fullName: string }
}

interface AdminCustomer {
  id: number
  fullName: string
  email: string
  role: string
  date_joined: string
  is_active: boolean
}

function PageIntro({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <header className="market-page-intro">
      <span className="market-eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </header>
  )
}

function EmptyState({
  icon,
  title,
  description,
  action,
  to = '/shop',
}: {
  icon: ReactNode
  title: string
  description: string
  action: string
  to?: string
}) {
  return (
    <div className="market-empty-state">
      <span className="market-empty-icon">{icon}</span>
      <h2>{title}</h2>
      <p>{description}</p>
      <Link className="market-button market-button-primary" to={to}>{action}<ArrowRight size={16} /></Link>
    </div>
  )
}

function StoreBreadcrumb({ current }: { current: string }) {
  return (
    <nav className="market-breadcrumb" aria-label="Breadcrumb">
      <Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">{current}</span>
    </nav>
  )
}

function CartProductRow({
  product,
  quantity,
  onQuantity,
  onRemove,
}: {
  product: StoreProduct
  quantity: number
  onQuantity: (quantity: number) => void
  onRemove: () => void
}) {
  return (
    <article className="market-cart-row">
      <Link className="market-cart-image" to={`/product/${product.id}`}>
        <img src={product.image} alt={product.name} />
      </Link>
      <div className="market-cart-product">
        <span>{product.categoryLabel}</span>
        <h2><Link to={`/product/${product.id}`}>{product.name}</Link></h2>
        <PriceDisplay product={product} />
        <div className="market-quantity-control" aria-label={`Quantity for ${product.name}`}>
          <button type="button" aria-label={`Decrease ${product.name} quantity`} disabled={quantity <= 1} onClick={() => onQuantity(quantity - 1)}><Minus size={15} /></button>
          <output aria-live="polite">{quantity}</output>
          <button type="button" aria-label={`Increase ${product.name} quantity`} disabled={quantity >= product.stock} onClick={() => onQuantity(quantity + 1)}><Plus size={15} /></button>
        </div>
      </div>
      <div className="market-cart-total">
        <strong>{money(product.price * quantity)}</strong>
        <button className="market-icon-button" type="button" aria-label={`Remove ${product.name} from cart`} onClick={onRemove}><Trash2 size={17} /></button>
      </div>
    </article>
  )
}

function CartTotals({
  subtotal,
  delivery = 0,
  label = 'Order summary',
  action,
}: {
  subtotal: number
  delivery?: number
  label?: string
  action?: ReactNode
}) {
  return (
    <aside className="market-summary-card" aria-label={label}>
      <h2>{label}</h2>
      <div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
      <div><span>Delivery</span><strong>{delivery === 0 ? 'Free' : money(delivery)}</strong></div>
      <div className="market-summary-total"><span>Total</span><strong>{money(subtotal + delivery)}</strong></div>
      {action}
      <p><ShieldCheck size={15} /> Delivery options and totals are reconfirmed by the server at checkout.</p>
    </aside>
  )
}

export function CartPage() {
  const { cartItems, setCartQuantity, removeFromCart, cartLoading, commerceError } = useStorefront()
  const productsQuery = useProducts()
  const deliveryQuery = useQuery({
    queryKey: ['delivery-methods'],
    queryFn: () => getAllPages<DeliveryMethod>('/shipping/methods/'),
  })
  const items = Object.entries(cartItems)
    .map(([id, quantity]) => ({ product: productsQuery.data?.find((item) => item.id === id), quantity }))
    .filter((item): item is { product: StoreProduct; quantity: number } => Boolean(item.product))
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const delivery = Number(deliveryQuery.data?.find((method) => method.code === 'standard')?.fee ?? 0)

  return (
    <main className="market-page">
      <div className="market-container">
        <StoreBreadcrumb current="Your bag" />
        <PageIntro eyebrow="Your selection" title="Your shopping bag" description={`${items.reduce((count, item) => count + item.quantity, 0)} items ready when you are.`} />
        {(cartLoading || productsQuery.isLoading) ? (
          <p role="status">Loading your bag…</p>
        ) : productsQuery.isError || deliveryQuery.isError ? (
          <p className="market-form-error" role="alert">
            {getApiError(productsQuery.error ?? deliveryQuery.error, 'Your bag could not be loaded.').message}
          </p>
        ) : !items.length ? (
          <EmptyState icon={<ShoppingBag size={25} />} title="Your bag is waiting for a good find." description="Explore the shop and add something you love. Your saved items will stay here between visits." action="Continue shopping" />
        ) : (
          <div className="market-cart-layout">
            {commerceError && <p className="market-form-error" role="alert">{commerceError}</p>}
            <section className="market-cart-items" aria-label="Items in your shopping bag">
              {items.map(({ product, quantity }) => (
                <CartProductRow
                  key={product.id}
                  product={product}
                  quantity={quantity}
                  onQuantity={(next) => { void setCartQuantity(product.id, next).catch(() => undefined) }}
                  onRemove={() => { void removeFromCart(product.id).catch(() => undefined) }}
                />
              ))}
              <Link className="market-inline-link" to="/shop"><ArrowLeft size={15} /> Continue shopping</Link>
            </section>
            <CartTotals
              subtotal={subtotal}
              delivery={delivery}
              action={<Link className="market-button market-button-primary market-button-full" to="/checkout">Proceed to checkout<ArrowRight size={16} /></Link>}
            />
          </div>
        )}
      </div>
    </main>
  )
}

function OrderItems({ items }: { items: OrderLine[] }) {
  return (
    <div className="market-order-items">
      {items.map((item) => (
        <div className="market-order-line" key={item.productId}>
          <img src={item.image} alt="" />
          <span>{item.name}<small>Qty {item.quantity}</small></span>
          <strong>{money(item.price * item.quantity)}</strong>
        </div>
      ))}
    </div>
  )
}

function mapOrder(order: ApiOrder): CompletedOrder {
  const address = order.delivery_address
  return {
    reference: order.reference,
    status: order.status,
    paymentStatus: order.payment_status,
    customer: { fullName: order.fullName, email: order.email, phone: order.phone },
    items: order.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      image: item.image,
      quantity: item.quantity,
      price: Number(item.unit_price),
    })),
    county: address.county,
    town: address.town,
    estate: address.estate,
    street: address.street,
    instructions: order.delivery_instructions,
    deliveryMethod: order.deliveryMethod,
    paymentMethod: order.paymentMethod,
    subtotal: Number(order.subtotal),
    deliveryFee: Number(order.delivery_fee),
    total: Number(order.total),
  }
}

export function CheckoutPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { cartItems, refreshCommerce, cartLoading } = useStorefront()
  const { user, reloadProfile } = useAuth()
  const productsQuery = useProducts()
  const addressesQuery = useQuery({
    queryKey: ['account', 'addresses'],
    queryFn: () => getAllPages<ApiAddress>('/addresses/'),
    enabled: Boolean(user),
  })
  const deliveryQuery = useQuery({
    queryKey: ['delivery-methods'],
    queryFn: () => getAllPages<DeliveryMethod>('/shipping/methods/'),
  })
  const [deliveryMethod, setDeliveryMethod] = useState<'standard' | 'express'>('standard')
  const [paymentMethod, setPaymentMethod] = useState('M-Pesa')
  const [phoneError, setPhoneError] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const items: OrderLine[] = Object.entries(cartItems)
    .map(([id, quantity]) => {
      const product = productsQuery.data?.find((entry) => entry.id === id)
      return product ? { productId: id, name: product.name, image: product.image, quantity, price: product.price } : null
    })
    .filter((item): item is OrderLine => item !== null)
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const selectedDelivery = deliveryQuery.data?.find((method) => method.code === deliveryMethod)
  const deliveryFee = Number(selectedDelivery?.fee ?? 0)
  const savedAddress = addressesQuery.data?.find((address) => address.is_default) ?? addressesQuery.data?.[0]

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    const form = event.currentTarget
    if (!form.reportValidity()) return
    const values = new FormData(form)
    const phone = String(values.get('phone') ?? '')
    if (phone.replace(/\D/g, '').length < 9) {
      setPhoneError('Enter a valid Kenyan phone number.')
      return
    }
    if (!items.length) {
      setFormError('Your bag is empty. Add an item before checking out.')
      return
    }
    setSubmitting(true)
    try {
      const response = await api.post<ApiOrder>('/orders/', {
        fullName: String(values.get('fullName')),
        email: String(values.get('email')),
        phone,
        county: String(values.get('county')),
        town: String(values.get('town')),
        estate: String(values.get('estate') ?? ''),
        street: String(values.get('street')),
        instructions: String(values.get('instructions') ?? ''),
        deliveryMethod,
        paymentMethod,
      })
      const order = mapOrder(response.data)
      try {
        await reloadProfile()
        await queryClient.invalidateQueries({ queryKey: ['account', 'addresses'] })
      } catch (error) {
        order.paymentNotice = `Your order was created, but your saved checkout details could not be refreshed: ${getApiError(error).message}`
      }
      if (paymentMethod === 'M-Pesa') {
        try {
          const paymentResponse = await api.post<{ customerMessage?: string }>('/payments/mpesa/stk-push/', {
            orderReference: order.reference,
            phone,
          })
          order.paymentNotice = [order.paymentNotice, `${paymentResponse.data.customerMessage ?? 'An M-Pesa payment prompt was requested.'} Your order is not marked paid until the payment is verified.`].filter(Boolean).join(' ')
        } catch (error) {
          order.paymentNotice = [order.paymentNotice, `Your order was created, but the M-Pesa request could not be started: ${getApiError(error).message}`].filter(Boolean).join(' ')
        }
      }
      try {
        await refreshCommerce()
      } catch (error) {
        order.paymentNotice = `${order.paymentNotice ? `${order.paymentNotice} ` : ''}Your order was created, but your bag could not be refreshed: ${getApiError(error).message}`
      }
      try {
        sessionStorage.setItem('lentech-last-order', JSON.stringify(order))
      } catch (error) {
        console.warn('Order confirmation could not be saved for page refresh.', error)
      }
      navigate('/order-confirmation', { state: { order } })
    } catch (error) {
      setFormError(getApiError(error, 'Your order could not be placed. Please check your details and try again.').message)
    } finally {
      setSubmitting(false)
    }
  }

  if (cartLoading || productsQuery.isLoading || deliveryQuery.isLoading || addressesQuery.isLoading) {
    return <main className="market-page"><div className="market-container"><StoreBreadcrumb current="Checkout" /><p role="status">Preparing your checkout…</p></div></main>
  }

  if (productsQuery.isError || deliveryQuery.isError) {
    return <main className="market-page"><div className="market-container"><StoreBreadcrumb current="Checkout" /><p className="market-form-error" role="alert">{getApiError(productsQuery.error ?? deliveryQuery.error, 'Checkout could not be loaded.').message}</p></div></main>
  }

  if (!items.length) {
    return (
      <main className="market-page">
        <div className="market-container">
          <StoreBreadcrumb current="Checkout" />
          <EmptyState icon={<ShoppingBag size={25} />} title="There is nothing to check out yet." description="Add a few good finds to your bag to continue." action="Browse products" />
        </div>
      </main>
    )
  }

  return (
    <main className="market-page">
      <div className="market-container">
        <StoreBreadcrumb current="Checkout" />
        <PageIntro eyebrow="A few details, then you're done" title="Checkout" description="Your order and totals are verified by Lentech-shop before confirmation." />
        <form className="market-checkout-layout" onSubmit={submitOrder}>
          <div className="market-checkout-sections">
            <section className="market-form-card">
              <div className="market-section-heading"><span>01</span><div><h2>Customer information</h2><p>Who should we keep updated?</p></div></div>
              <div className="market-form-grid">
                <label>Full name<input name="fullName" autoComplete="name" required minLength={2} placeholder="Your full name" defaultValue={user?.fullName ?? ''} /></label>
                <label>Email address<input name="email" type="email" autoComplete="email" required readOnly value={user?.email ?? ''} /></label>
                <label>Phone number<input name="phone" type="tel" autoComplete="tel" required placeholder="+254 7XX XXX XXX" defaultValue={user?.phone ?? ''} onChange={() => setPhoneError('')} aria-describedby={phoneError ? 'checkout-phone-error' : undefined} />{phoneError && <small id="checkout-phone-error" className="market-field-error">{phoneError}</small>}</label>
              </div>
              {addressesQuery.isError && <p className="market-form-error" role="alert">{getApiError(addressesQuery.error, 'Your saved address could not be loaded. You can still enter it below.').message}</p>}
            </section>
            <section className="market-form-card">
              <div className="market-section-heading"><span>02</span><div><h2>Delivery address</h2><p>Where should we bring your order?</p></div></div>
              <div className="market-form-grid">
                <label>County<input name="county" autoComplete="address-level1" required placeholder="e.g. Nairobi" defaultValue={savedAddress?.county ?? ''} /></label>
                <label>Town or city<input name="town" autoComplete="address-level2" required placeholder="e.g. Nairobi" defaultValue={savedAddress?.town ?? ''} /></label>
                <label>Estate or area<input name="estate" required placeholder="e.g. Kilimani" defaultValue={savedAddress?.estate ?? ''} /></label>
                <label>Building or street<input name="street" autoComplete="street-address" required placeholder="Street, building and floor" defaultValue={savedAddress?.street ?? ''} /></label>
                <label className="market-form-span">Delivery instructions <span className="market-optional">(optional)</span><textarea name="instructions" rows={3} placeholder="Landmarks or details for the rider" defaultValue={savedAddress?.instructions ?? ''} /></label>
              </div>
            </section>
            <section className="market-form-card">
              <div className="market-section-heading"><span>03</span><div><h2>Delivery method</h2><p>Choose the option that works for you.</p></div></div>
              <div className="market-choice-list">
                {(deliveryQuery.data ?? []).map((method) => (
                  <label className={`market-choice${deliveryMethod === method.code ? ' is-selected' : ''}`} key={method.code}>
                    <input type="radio" name="deliveryMethod" value={method.code} checked={deliveryMethod === method.code} onChange={() => setDeliveryMethod(method.code)} />
                    {method.code === 'standard' ? <Truck size={19} /> : <PackageCheck size={19} />}
                    <span><strong>{method.label}</strong><small>{method.description}</small></span>
                    <b>{money(Number(method.fee))}</b>
                  </label>
                ))}
              </div>
            </section>
            <section className="market-form-card">
              <div className="market-section-heading"><span>04</span><div><h2>Payment method</h2><p>Choose an available payment method.</p></div></div>
              <div className="market-choice-list">
                {[
                  { name: 'M-Pesa', detail: 'Request a secure payment prompt on your phone', icon: <CreditCard size={19} /> },
                  { name: 'Cash on Delivery', detail: 'Pay when your order arrives', icon: <ShoppingBag size={19} /> },
                ].map((method) => (
                  <label className={`market-choice${paymentMethod === method.name ? ' is-selected' : ''}`} key={method.name}>
                    <input type="radio" name="paymentMethod" value={method.name} checked={paymentMethod === method.name} onChange={() => setPaymentMethod(method.name)} />
                    {method.icon}<span><strong>{method.name}</strong><small>{method.detail}</small></span>
                  </label>
                ))}
              </div>
            </section>
            {formError && <p className="market-form-error" role="alert">{formError}</p>}
          </div>
          <aside className="market-summary-card market-checkout-summary">
            <h2>Order summary</h2>
            <OrderItems items={items} />
            <div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
            <div><span>Delivery</span><strong>{money(deliveryFee)}</strong></div>
            <div className="market-summary-total"><span>Total</span><strong>{money(subtotal + deliveryFee)}</strong></div>
            <button className="market-button market-button-primary market-button-full" type="submit" disabled={submitting}>{submitting ? 'Placing order…' : 'Place order'}<ArrowRight size={16} /></button>
            <p><LockKeyhole size={15} /> Your order total is calculated by the server. M-Pesa is not marked paid until verified.</p>
          </aside>
        </form>
      </div>
    </main>
  )
}

function readLastOrder(): CompletedOrder | null {
  try {
    const value = sessionStorage.getItem('lentech-last-order')
    return value ? JSON.parse(value) as CompletedOrder : null
  } catch (error) {
    console.warn('Saved demonstration order could not be read.', error)
    return null
  }
}

export function OrderConfirmationPage() {
  const location = useLocation()
  const { user } = useAuth()
  const orderFromRoute = (location.state as { order?: CompletedOrder } | null)?.order
  const order = orderFromRoute ?? readLastOrder()
  type PaymentState = { paymentStatus: string; payments: { status: string }[] }
  const paymentQuery = useQuery({
    queryKey: ['orders', order?.reference, 'payment'],
    queryFn: async () => {
      if (!order) throw new Error('Order reference is unavailable.')
      return (await api.get<PaymentState>(`/orders/${encodeURIComponent(order.reference)}/payment/`)).data
    },
    enabled: Boolean(user && order?.paymentMethod === 'M-Pesa' && order.paymentStatus === 'pending'),
    refetchInterval: (query) => {
      const state = query.state.data
      const hasActivePayment = state?.payments.some((payment) => ['initiated', 'pending'].includes(payment.status))
      return state?.paymentStatus === 'pending' && hasActivePayment ? 5000 : false
    },
  })

  if (!order) {
    return (
      <main className="market-page"><div className="market-container">
        <EmptyState icon={<CircleHelp size={25} />} title="No recent order to show." description="Place an order to view its confirmation here." action="Continue shopping" />
      </div></main>
    )
  }
  const failedPayment = paymentQuery.data?.payments.length
    && paymentQuery.data.payments.every((payment) => ['failed', 'cancelled'].includes(payment.status))
  const paymentStatus = failedPayment ? 'failed' : paymentQuery.data?.paymentStatus ?? order.paymentStatus
  return (
    <main className="market-page">
      <div className="market-container market-confirmation">
        <div className="market-success-mark"><Check size={31} /></div>
        <span className="market-eyebrow">Order received</span>
        <h1>Thank you, {order.customer.fullName.split(' ')[0]}.</h1>
        <p className="market-confirmation-lead">Your order has been saved. Payment status: {paymentStatus}. An order is not considered paid until payment is verified.</p>
        {paymentStatus === 'pending' && <p className="market-muted" role="status">Waiting for the M-Pesa payment confirmation. This page checks for updates automatically.</p>}
        {paymentQuery.isError && <p className="market-form-error" role="alert">{getApiError(paymentQuery.error, 'Payment status could not be refreshed.').message}</p>}
        {order.paymentNotice && <p className="market-form-error" role="status">{order.paymentNotice}</p>}
        <div className="market-reference">Order reference <strong>{order.reference}</strong></div>
        <div className="market-confirmation-grid">
          <section className="market-form-card"><h2>Items ordered</h2><OrderItems items={order.items} /></section>
          <section className="market-form-card"><h2>Delivery details</h2><p><strong>{order.customer.fullName}</strong><br />{order.customer.email}<br />{order.customer.phone}</p><p>{order.street}<br />{order.estate && `${order.estate}, `}{order.town}<br />{order.county} County</p>{order.instructions && <p>Note: {order.instructions}</p>}<p>{order.deliveryMethod === 'express' ? 'Express' : 'Standard'} delivery · {order.paymentMethod}</p><strong>Total: {money(order.total)}</strong></section>
        </div>
        <Link className="market-button market-button-primary" to="/shop">Continue shopping<ArrowRight size={16} /></Link>
      </div>
    </main>
  )
}

export function WishlistPage() {
  const { wishlistIds, toggleWishlist, addToCart } = useStorefront()
  const productsQuery = useProducts()
  const saved = wishlistIds
    .map((id) => productsQuery.data?.find((product) => product.id === id))
    .filter((item): item is StoreProduct => Boolean(item))
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  async function addSavedProduct(product: StoreProduct) {
    setError('')
    try {
      await addToCart(product.id)
      setNotice(`${product.name} added to your bag.`)
    } catch (reason) {
      setError(getApiError(reason, 'This item could not be added to your bag.').message)
    }
  }

  async function removeSavedProduct(product: StoreProduct) {
    setError('')
    try {
      await toggleWishlist(product.id)
    } catch (reason) {
      setError(getApiError(reason, 'This item could not be removed from your wishlist.').message)
    }
  }

  return (
    <main className="market-page"><div className="market-container">
      <StoreBreadcrumb current="Wishlist" />
      <PageIntro eyebrow="Saved for later" title="Your wishlist" description="Keep the finds you love close by." />
      {notice && <p className="market-success-message" role="status">{notice}</p>}
      {error && <p className="market-form-error" role="alert">{error}</p>}
      {productsQuery.isLoading ? <p role="status">Loading your wishlist…</p> : productsQuery.isError ? <p className="market-form-error" role="alert">{getApiError(productsQuery.error, 'Your wishlist could not be loaded.').message}</p> : !saved.length ? <EmptyState icon={<Heart size={25} />} title="Your wishlist is ready for inspiration." description="Tap the heart on any product to save it here for later." action="Explore products" /> : (
        <div className="market-wishlist-grid">
          {saved.map((product) => (
            <article className="market-wishlist-card" key={product.id}>
              <Link to={`/product/${product.id}`}><img src={product.image} alt={product.name} /></Link>
              <div><span>{product.categoryLabel}</span><h2><Link to={`/product/${product.id}`}>{product.name}</Link></h2><PriceDisplay product={product} />
                <div className="market-wishlist-actions"><button className="market-button market-button-primary" type="button" disabled={!product.stock} onClick={() => void addSavedProduct(product)}>Add to bag</button><button className="market-button market-button-light" type="button" onClick={() => void removeSavedProduct(product)}>Remove</button></div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div></main>
  )
}

export function DemoProtectedRoute({ children, role = 'customer' }: { children: ReactNode; role?: 'customer' | 'seller' | 'admin' | ('customer' | 'seller' | 'admin')[] }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()
  if (isLoading) return <main className="market-page"><div className="market-container"><p role="status">Checking your account…</p></div></main>
  if (!user) {
    return <Navigate to="/signin" replace state={{ from: `${location.pathname}${location.search}` }} />
  }
  const allowedRoles = Array.isArray(role) ? role : [role]
  if (!allowedRoles.includes(user.role)) {
    const homeRoute = user.role === 'admin' ? '/admin' : user.role === 'seller' ? '/seller' : '/account'
    return <Navigate to={homeRoute} replace />
  }
  return children
}

function PasswordInput({ label, name, autoComplete, minLength = 8 }: { label: string; name: string; autoComplete: string; minLength?: number }) {
  const [visible, setVisible] = useState(false)
  return (
    <label className="market-password-field">{label}
      <span><input name={name} type={visible ? 'text' : 'password'} autoComplete={autoComplete} minLength={minLength} required /><button type="button" aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} onClick={() => setVisible((value) => !value)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
    </label>
  )
}

export function AuthenticationPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { signIn, register } = useAuth()
  const mode = location.pathname === '/register' ? 'register' : location.pathname === '/forgot-password' ? 'forgot' : location.pathname === '/reset-password' ? 'reset' : 'signin'
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const heading = { signin: 'Welcome back', register: 'Create your account', forgot: 'Reset your password', reset: 'Choose a new password' }[mode]

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (!form.reportValidity()) return
    const values = new FormData(form)
    setError('')
    if ((mode === 'register' || mode === 'reset') && values.get('password') !== values.get('confirmPassword')) {
      setError('Your passwords do not match.')
      return
    }
    if (mode === 'signin' || mode === 'register') {
      setLoading(true)
      try {
        if (mode === 'signin') {
          await signIn(String(values.get('email')), String(values.get('password')))
        } else {
          await register({
            fullName: String(values.get('fullName')),
            email: String(values.get('email')),
            phone: String(values.get('phone')),
            password: String(values.get('password')),
            confirmPassword: String(values.get('confirmPassword')),
          })
        }
        const from = (location.state as { from?: string } | null)?.from
        navigate(from?.startsWith('/') ? from : '/account', { replace: true })
      } catch (reason) {
        setError(getApiError(reason, mode === 'signin' ? 'Could not sign in.' : 'Could not create your account.').message)
      } finally {
        setLoading(false)
      }
      return
    }
    setLoading(true)
    try {
      if (mode === 'forgot') {
        await api.post('/auth/password-reset/', { email: String(values.get('email')) })
        setMessage('If this email is registered, password-reset instructions have been sent.')
      } else {
        const params = new URLSearchParams(location.search)
        const uid = params.get('uid')
        const token = params.get('token')
        if (!uid || !token) {
          setError('Open the password reset link from your email to choose a new password.')
          return
        }
        await api.post('/auth/password-reset/confirm/', {
          uid,
          token,
          new_password: String(values.get('password')),
        })
        setMessage('Your password has been updated. You can now sign in.')
        navigate('/signin', { replace: true })
      }
    } catch (reason) {
      setError(getApiError(reason, 'This request could not be completed.').message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="market-page market-auth-page"><div className="market-auth-card">
      <span className="market-auth-icon"><UserRound size={23} /></span>
      <span className="market-eyebrow">Lentech-shop account</span>
      <h1>{heading}</h1>
      <p className="market-auth-intro">{mode === 'forgot' || mode === 'reset' ? 'Follow the instructions sent to your registered email address.' : 'Sign in to sync your bag, wishlist and orders across your account.'}</p>
      <form className="market-auth-form" onSubmit={submit}>
        {mode === 'register' && <label>Full name<input name="fullName" autoComplete="name" required minLength={2} /></label>}
        {mode !== 'reset' && <label>Email address<input name="email" type="email" autoComplete="email" required /></label>}
        {mode === 'register' && <label>Phone number<input name="phone" type="tel" autoComplete="tel" required minLength={9} /></label>}
        {(mode === 'signin' || mode === 'register') && <PasswordInput label="Password" name="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />}
        {mode === 'register' && <PasswordInput label="Confirm password" name="confirmPassword" autoComplete="new-password" />}
        {mode === 'reset' && <><PasswordInput label="New password" name="password" autoComplete="new-password" /><PasswordInput label="Confirm new password" name="confirmPassword" autoComplete="new-password" /></>}
        {error && <p className="market-field-error" role="alert">{error}</p>}
        {message && <p className="market-success-message" role="status">{message}</p>}
        <button className="market-button market-button-primary market-button-full" type="submit" disabled={loading}>{loading ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Save new password'}<ArrowRight size={16} /></button>
      </form>
      <div className="market-auth-links">
        {mode === 'signin' && <><Link to="/forgot-password">Forgot password?</Link><span>New here? <Link to="/register">Create an account</Link></span></>}
        {mode === 'register' && <span>Already have an account? <Link to="/signin">Sign in</Link></span>}
        {mode === 'forgot' && <Link to="/signin">Back to sign in</Link>}
        {mode === 'reset' && <Link to="/signin">Back to sign in</Link>}
      </div>
    </div></main>
  )
}

export function AccountPage() {
  const { user, reloadProfile, signOut } = useAuth()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('Overview')
  const [editing, setEditing] = useState(false)
  const [addingAddress, setAddingAddress] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const { wishlistIds } = useStorefront()
  const tabItems = ['Overview', 'Personal information', 'Order history', 'Saved addresses', 'Wishlist', 'Settings']
  const productsQuery = useProducts()
  const savedProducts = wishlistIds.map((id) => productsQuery.data?.find((product) => product.id === id)).filter((item): item is StoreProduct => Boolean(item))
  const addressesQuery = useQuery({
    queryKey: ['account', 'addresses'],
    queryFn: () => getAllPages<ApiAddress>('/addresses/'),
  })
  const ordersQuery = useQuery({
    queryKey: ['account', 'orders'],
    queryFn: () => getAllPages<ApiOrder>('/orders/'),
  })
  if (!user) return <Navigate to="/signin" replace />
  const savedAddresses = addressesQuery.data ?? []

  const updateProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError('')
    try {
      await api.patch('/profile/', {
        fullName: String(form.get('fullName')),
        phone: String(form.get('phone')),
      })
      await reloadProfile()
      setEditing(false)
      setMessage('Your profile has been updated.')
    } catch (reason) {
      setError(getApiError(reason, 'Your profile could not be updated.').message)
    }
  }

  const saveAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError('')
    try {
      await api.post('/addresses/', {
        label: String(form.get('label')),
        street: String(form.get('street')),
        estate: String(form.get('area')),
        town: String(form.get('town')),
        county: String(form.get('county')),
      })
      await queryClient.invalidateQueries({ queryKey: ['account', 'addresses'] })
      setAddingAddress(false)
      setMessage('Your delivery address has been saved.')
    } catch (reason) {
      setError(getApiError(reason, 'Your address could not be saved.').message)
    }
  }

  async function removeAddress(addressId: number) {
    setError('')
    try {
      await api.delete(`/addresses/${addressId}/`)
      await queryClient.invalidateQueries({ queryKey: ['account', 'addresses'] })
    } catch (reason) {
      setError(getApiError(reason, 'Your address could not be removed.').message)
    }
  }

  async function handleSignOut() {
    try {
      await signOut()
    } catch {
      setError('Your local session was cleared, but the server could not confirm sign-out.')
    }
  }
  return (
    <main className="market-page"><div className="market-container">
      <StoreBreadcrumb current="My account" />
      <PageIntro eyebrow="Your Lentech-shop" title={`Hello, ${user.fullName.split(' ')[0]}`} description="Manage your profile, saved finds and order history." />
      <div className="market-dashboard-layout">
        <nav className="market-dashboard-nav" aria-label="Account sections">{tabItems.map((item) => <button key={item} type="button" className={tab === item ? 'is-active' : ''} onClick={() => setTab(item)}>{item}<ArrowRight size={15} /></button>)}<button type="button" onClick={() => void handleSignOut()}>Sign out<ArrowRight size={15} /></button></nav>
        <section className="market-dashboard-panel">
          <div className="market-panel-title"><h2>{tab}</h2><span className="market-demo-tag">Customer account</span></div>
          {message && <p className="market-success-message" role="status">{message}</p>}
          {error && <p className="market-form-error" role="alert">{error}</p>}
          {(tab === 'Overview' || tab === 'Personal information') && (
            editing || tab === 'Personal information' ? <form className="market-form-grid" onSubmit={updateProfile}><label>Full name<input name="fullName" defaultValue={user.fullName} required /></label><label>Email address<input name="email" type="email" value={user.email} readOnly /></label><label>Phone number<input name="phone" defaultValue={user.phone} required /></label><button className="market-button market-button-primary" type="submit">Save changes</button></form> : <><div className="market-overview-cards"><article><PackageCheck /><span>Orders</span><strong>{ordersQuery.data?.length ?? 0}</strong></article><article><Heart /><span>Saved finds</span><strong>{wishlistIds.length}</strong></article></div><div className="market-profile-row"><span><UserRound /> Personal information</span><p>{user.email}<br />{user.phone || 'Add a phone number'}</p><button className="market-button market-button-light" type="button" onClick={() => setEditing(true)}>Edit profile</button></div></>
          )}
          {tab === 'Order history' && (ordersQuery.isLoading ? <p role="status">Loading your orders…</p> : ordersQuery.isError ? <p className="market-form-error" role="alert">{getApiError(ordersQuery.error, 'Your orders could not be loaded.').message}</p> : ordersQuery.data?.length ? <div className="market-table-wrap"><table className="market-table"><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Total</th></tr></thead><tbody>{ordersQuery.data.map((order) => <tr key={order.reference}><td><details className="market-order-details"><summary>{order.reference}</summary><p>{order.items.map((item) => `${item.quantity} × ${item.name}`).join(', ')}</p><small>{order.paymentMethod} · {order.payment_status}</small></details></td><td>{new Date(order.created_at).toLocaleDateString('en-KE')}</td><td><span className="market-status-pill">{order.status}</span></td><td>{money(Number(order.total))}</td></tr>)}</tbody></table></div> : <div className="market-dashboard-empty"><PackageCheck /><h3>No orders yet</h3><Link to="/shop">Explore products</Link></div>)}
          {tab === 'Saved addresses' && <div className="market-address-panel">
            {addressesQuery.isLoading ? <p role="status">Loading saved addresses…</p> : addressesQuery.isError ? <p className="market-form-error" role="alert">{getApiError(addressesQuery.error, 'Your saved addresses could not be loaded.').message}</p> : savedAddresses.length ? <div className="market-address-list">{savedAddresses.map((address) => <article key={address.id}><strong>{address.label}</strong><p>{address.street}<br />{address.estate && `${address.estate}, `}{address.town}<br />{address.county} County</p><button className="market-button market-button-light" type="button" onClick={() => void removeAddress(address.id)}>Remove</button></article>)}</div> : <div className="market-dashboard-empty"><MapPin /><h3>No saved addresses yet</h3><p>Add a delivery address to your account.</p></div>}
            {addingAddress ? <form className="market-form-grid market-address-form" onSubmit={saveAddress}><label>Address label<input name="label" required placeholder="Home, work..." /></label><label>Building or street<input name="street" required /></label><label>Estate or area<input name="area" required /></label><label>Town or city<input name="town" required /></label><label>County<input name="county" required /></label><button className="market-button market-button-primary" type="submit">Save address</button></form> : <button className="market-button market-button-light" type="button" onClick={() => setAddingAddress(true)}><Plus size={15} />Add address</button>}
          </div>}
          {tab === 'Wishlist' && (productsQuery.isLoading ? <p role="status">Loading saved products…</p> : productsQuery.isError ? <p className="market-form-error" role="alert">{getApiError(productsQuery.error, 'Your saved products could not be loaded.').message}</p> : savedProducts.length ? <div className="market-account-wishlist">{savedProducts.map((product) => <Link key={product.id} to={`/product/${product.id}`}><img src={product.image} alt="" /><span>{product.name}<small>{money(product.price)}</small></span></Link>)}</div> : <div className="market-dashboard-empty"><Heart /><h3>No saved finds yet</h3><Link to="/shop">Explore products</Link></div>)}
          {tab === 'Settings' && <div className="market-dashboard-empty"><ShieldCheck /><h3>Account security</h3><p>Your session is protected by expiring access tokens. Use the sign-out control when finished on a shared device.</p><Link to="/forgot-password">Change a forgotten password</Link></div>}
        </section>
      </div>
    </div></main>
  )
}

const contentPages: Record<string, { eyebrow: string; title: string; intro: string; sections: { title: string; body: string }[] }> = {
  '/about': { eyebrow: 'Our story', title: 'Good finds, made simple.', intro: 'Lentech-shop is a Kenyan marketplace built around an easier, more considered way to discover everyday products.', sections: [{ title: 'A simpler way to discover', body: 'We bring a broad mix of everyday categories together so shoppers can explore useful products in one welcoming place.' }, { title: 'Made for everyday living', body: 'Our experience is designed to feel clear, convenient and approachable on the devices people use every day.' }, { title: 'Growing with our community', body: 'The marketplace is being prepared for shoppers, sellers and partners. Availability depends on active catalogue inventory and service configuration.' }] },
  '/shipping': { eyebrow: 'Customer information', title: 'Shipping & delivery', intro: 'Available delivery methods and fees are retrieved from the marketplace service and shown at checkout.', sections: [{ title: 'Delivery options', body: 'Your checkout shows the currently configured delivery options, fees and estimated timeframes. The selected fee is confirmed by the server when an order is placed.' }, { title: 'Delivery locations', body: 'Provide a complete county, town and street address at checkout. Coverage must be confirmed before placing an order.' }, { title: 'Order updates', body: 'Order status is available in your account. Email and delivery-tracking notifications depend on the configured fulfilment services.' }] },
  '/returns': { eyebrow: 'Customer information', title: 'Returns & refunds', intro: 'Please contact support with your order reference to discuss a return or refund.', sections: [{ title: 'Requesting a return', body: 'Return eligibility, condition requirements and timelines must be confirmed with support before returning an item.' }, { title: 'Refunds', body: 'Refunds are subject to payment-provider settlement and marketplace review. Contact support before assuming a payment has been reversed.' }, { title: 'Need help?', body: 'Use the contact form to submit your question. Your message is stored by the marketplace support service.' }] },
  '/privacy': { eyebrow: 'Your information', title: 'Privacy policy', intro: 'This page is a placeholder and is not a substitute for the marketplace’s reviewed privacy notice. Publish the final policy before accepting production customers.', sections: [{ title: 'Information handled by the service', body: 'Account details, delivery addresses, orders, contact messages and newsletter subscriptions are sent to the connected backend when you use those features. Guest cart and wishlist data are stored in this browser.' }, { title: 'Browser session', body: 'Signed-in API access and refresh tokens are stored in session storage in this frontend implementation. This is not an HttpOnly-cookie design and must be reviewed before production launch.' }, { title: 'Policy and retention', body: 'The controller, retention schedule, lawful bases, data-subject rights and any third-party processors must be documented and approved for the actual operating business.' }] },
  '/terms': { eyebrow: 'The details', title: 'Terms & conditions', intro: 'These terms are a placeholder and must be reviewed for the operating marketplace before accepting production transactions.', sections: [{ title: 'Catalogue and availability', body: 'Product prices and stock are supplied by the marketplace service and can change. Order totals and availability are verified by the server during checkout.' }, { title: 'Orders and payment', body: 'An order is not evidence that payment has been completed. M-Pesa payment status is updated only after server-side verification; cash-on-delivery orders follow the configured fulfilment process.' }, { title: 'Final terms', body: 'Publish the final terms, consumer protections, cancellation conditions and dispute process before production launch.' }] },
}

export function InformationPage({ path }: { path: string }) {
  const page = contentPages[path]
  if (!page) return <NotFoundPage />
  return (
    <main className="market-page"><div className="market-container market-copy-page">
      <StoreBreadcrumb current={page.title} />
      <PageIntro eyebrow={page.eyebrow} title={page.title} description={page.intro} />
      <div className="market-copy-sections">
        {page.sections.map((section) => <section key={section.title}><h2>{section.title}</h2><p>{section.body}</p></section>)}
        {path === '/about' && (
          <section>
            <h2>Built by Lentech Software Solution</h2>
            <p>For inquiries, email <a href="mailto:lenox11458@gmail.com">lenox11458@gmail.com</a>.</p>
            <p>GitHub: <a href="https://github.com/mzee-kenya" target="_blank" rel="noreferrer">mzee-kenya</a></p>
          </section>
        )}
      </div>
      <Link className="market-inline-link" to="/shop"><ArrowLeft size={15} /> Back to the shop</Link>
    </div></main>
  )
}

export function ContactPage() {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (!form.reportValidity()) return
    const data = new FormData(form)
    setError('')
    setSubmitting(true)
    try {
      await api.post('/contact/', {
        name: String(data.get('name')),
        email: String(data.get('email')),
        topic: String(data.get('topic')),
        message: String(data.get('message')),
      })
      setMessage('Thanks for your message. It has been received.')
      form.reset()
    } catch (reason) {
      setError(getApiError(reason, 'Your message could not be sent. Please try again.').message)
    } finally {
      setSubmitting(false)
    }
  }
  return (
    <main className="market-page"><div className="market-container">
      <StoreBreadcrumb current="Contact us" />
      <PageIntro eyebrow="We're here to help" title="Let's talk." description="Send your message to the Lentech-shop support team." />
      <div className="market-contact-layout">
        <form className="market-form-card market-contact-form" onSubmit={submit}>
          <h2>Send us a message</h2>
          <label>Your name<input name="name" required autoComplete="name" /></label>
          <label>Email address<input name="email" type="email" required autoComplete="email" /></label>
          <label>How can we help?<select name="topic" defaultValue="General enquiry"><option>General enquiry</option><option>Order question</option><option>Delivery question</option><option>Returns question</option></select></label>
          <label>Message<textarea name="message" rows={5} required minLength={10} /></label>
          {message && <p className="market-success-message" role="status">{message}</p>}
          {error && <p className="market-form-error" role="alert">{error}</p>}
          <button className="market-button market-button-primary" type="submit" disabled={submitting}>{submitting ? 'Sending…' : 'Send message'}<ArrowRight size={16} /></button>
        </form>
        <aside className="market-form-card market-contact-details"><h2>Contact information</h2><p>Verified company contact details will be published here before launch.</p><div><MapPin /><span><strong>Location</strong><small>Kenya — specific address to be confirmed</small></span></div><div><CreditCard /><span><strong>Email and phone</strong><small>Contact details not yet available</small></span></div><div><Heart /><span><strong>Social updates</strong><small>These open the platform homepages; Lentech-shop profiles are not yet confirmed.</small><span className="market-social-links"><a href="https://www.instagram.com/" target="_blank" rel="noreferrer"><Camera size={15} /> Instagram</a><a href="https://www.facebook.com/" target="_blank" rel="noreferrer"><MessageCircle size={15} /> Facebook</a><a href="https://www.tiktok.com/" target="_blank" rel="noreferrer"><Music2 size={15} /> TikTok</a></span></span></div></aside>
      </div>
    </div></main>
  )
}

export function FaqPage() {
  const questions = [
    ['Can I place a real order?', 'Orders are submitted to the Lentech-shop backend. Payment is not complete until the selected payment method is verified.'],
    ['Are these product prices and stock levels live?', 'Catalogue prices and availability come from the connected product API and are checked again by the server during checkout.'],
    ['How does delivery work?', 'Available delivery methods and fees are shown during checkout. Service coverage and delivery time depend on the configured fulfilment operation.'],
    ['Can I create an account?', 'Yes. Registration and sign-in use the connected account service. Do not share your password with anyone.'],
    ['How can I contact support?', 'Use the contact form to send a message to the Lentech-shop support queue.'],
  ]
  return <main className="market-page"><div className="market-container market-copy-page"><StoreBreadcrumb current="FAQs" /><PageIntro eyebrow="A little help" title="Frequently asked questions" description="Answers about shopping with Lentech-shop." /><div className="market-faq-list">{questions.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={18} /></summary><p>{answer}</p></details>)}</div></div></main>
}

function MarketplaceDashboard({ kind }: { kind: 'seller' | 'admin' }) {
  const { user, reloadProfile } = useAuth()
  const queryClient = useQueryClient()
  const [section, setSection] = useState('Overview')
  const [editingProduct, setEditingProduct] = useState<ManagedProduct | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const sellerItems = ['Overview', 'Products', 'Add / edit product', 'Orders', 'Sales overview', 'Inventory']
  const adminItems = ['Overview', 'Customers', 'Sellers', 'Products', 'Orders', 'Categories', 'Sales statistics']
  const items = kind === 'seller' ? sellerItems : adminItems
  const sellerProfileQuery = useQuery({
    queryKey: ['seller', 'profile'],
    queryFn: async () => (await api.get<SellerProfile>('/seller/profile/')).data,
    enabled: kind === 'seller' && user?.role === 'seller',
  })
  const isApprovedSeller = sellerProfileQuery.data?.approvalStatus === 'approved'
  const metricsQuery = useQuery({
    queryKey: [kind, 'metrics'],
    queryFn: async () => (await api.get<SellerMetrics | AdminMetrics>(kind === 'seller' ? '/seller/metrics/' : '/admin/dashboard/')).data,
    enabled: kind === 'admin' || isApprovedSeller,
  })
  const productsQuery = useQuery({
    queryKey: [kind, 'products'],
    queryFn: () => getAllPages<ManagedProduct>(kind === 'seller' ? '/seller/products/' : '/admin/products/'),
    enabled: kind === 'admin' || isApprovedSeller,
  })
  const ordersQuery = useQuery({
    queryKey: [kind, 'orders'],
    queryFn: () => getAllPages<ApiOrder>(kind === 'seller' ? '/seller/orders/' : '/admin/orders/'),
    enabled: kind === 'admin' || isApprovedSeller,
  })
  const customersQuery = useQuery({
    queryKey: ['admin', 'customers'],
    queryFn: () => getAllPages<AdminCustomer>('/admin/customers/'),
    enabled: kind === 'admin',
  })
  const sellersQuery = useQuery({
    queryKey: ['admin', 'sellers'],
    queryFn: () => getAllPages<SellerRecord>('/admin/sellers/'),
    enabled: kind === 'admin',
  })
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => getAllPages<ApiCategory>('/categories/'),
    enabled: kind === 'admin' || kind === 'seller',
  })
  const summary = metricsQuery.data
  const managedProducts = productsQuery.data ?? []
  const orders = ordersQuery.data ?? []

  function startProductForm(product: ManagedProduct | null = null) {
    setEditingProduct(product)
    setError('')
    setSection('Add / edit product')
  }

  async function submitSellerApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (!form.reportValidity()) return
    const values = new FormData(form)
    setError('')
    setSubmitting(true)
    try {
      await api.post('/seller/application/', {
        businessName: String(values.get('businessName')),
        businessDescription: String(values.get('businessDescription') ?? ''),
        contactEmail: String(values.get('contactEmail')),
        contactPhone: String(values.get('contactPhone')),
      })
      await reloadProfile()
      await queryClient.invalidateQueries({ queryKey: ['seller', 'profile'] })
      setNotice('Your seller application has been submitted for review.')
    } catch (reason) {
      setError(getApiError(reason, 'Your seller application could not be submitted.').message)
    } finally {
      setSubmitting(false)
    }
  }

  async function saveSellerProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (!form.reportValidity()) return
    const values = new FormData(form)
    const data = {
      name: String(values.get('name')),
      description: String(values.get('description')),
      category: String(values.get('category')),
      price: String(values.get('price')),
      previous_price: String(values.get('previous_price') ?? '') || null,
      stock: Number(values.get('stock')),
      sku: String(values.get('sku')),
      specifications: [],
    }
    setError('')
    setSubmitting(true)
    try {
      if (editingProduct) {
        await api.patch(`/seller/products/${encodeURIComponent(editingProduct.slug)}/`, data)
      } else {
        await api.post('/seller/products/', data)
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['seller', 'products'] }),
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['seller', 'metrics'] }),
      ])
      setNotice('Product saved. New or updated products are reviewed before appearing in the shop.')
      setEditingProduct(null)
      setSection('Products')
    } catch (reason) {
      setError(getApiError(reason, 'The product could not be saved.').message)
    } finally {
      setSubmitting(false)
    }
  }

  async function updateOrderStatus(order: ApiOrder, status: string) {
    setError('')
    try {
      await api.patch(`/${kind}/orders/${encodeURIComponent(order.reference)}/status/`, { status })
      await queryClient.invalidateQueries({ queryKey: [kind, 'orders'] })
      setNotice(`Order ${order.reference} was updated.`)
    } catch (reason) {
      setError(getApiError(reason, 'The order status could not be updated.').message)
    }
  }

  async function moderateProduct(product: ManagedProduct, status: string) {
    setError('')
    try {
      await api.patch(`/admin/products/${encodeURIComponent(product.slug)}/moderation/`, { status })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      await queryClient.invalidateQueries({ queryKey: ['products'] })
      setNotice(`${product.name} status was updated.`)
    } catch (reason) {
      setError(getApiError(reason, 'The product could not be updated.').message)
    }
  }

  async function updateSellerApproval(seller: SellerRecord, approvalStatus: SellerRecord['approvalStatus']) {
    setError('')
    try {
      await api.patch(`/admin/sellers/${seller.id}/approval/`, { approvalStatus })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'sellers'] })
      setNotice(`${seller.businessName} approval status was updated.`)
    } catch (reason) {
      setError(getApiError(reason, 'The seller status could not be updated.').message)
    }
  }

  async function updateCustomerStatus(customer: AdminCustomer, isActive: boolean) {
    setError('')
    try {
      await api.patch(`/admin/customers/${customer.id}/`, { is_active: isActive })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'customers'] })
      setNotice(`${customer.fullName}'s account status was updated.`)
    } catch (reason) {
      setError(getApiError(reason, 'The customer status could not be updated.').message)
    }
  }

  if (kind === 'seller' && user?.role === 'customer') {
    return (
      <main className="market-page"><div className="market-container">
        <StoreBreadcrumb current="Seller application" />
        <PageIntro eyebrow="Join the marketplace" title="Apply to sell on Lentech-shop" description="Share your business details. Seller access is reviewed and approved before product management is enabled." />
        {notice && <p className="market-success-message" role="status">{notice}</p>}
        {error && <p className="market-form-error" role="alert">{error}</p>}
        <form className="market-form-card market-form-grid" onSubmit={submitSellerApplication}>
          <label>Business name<input name="businessName" required maxLength={180} /></label>
          <label>Contact email<input name="contactEmail" type="email" required defaultValue={user.email} /></label>
          <label>Contact phone<input name="contactPhone" type="tel" required defaultValue={user.phone} /></label>
          <label className="market-form-span">Business description<textarea name="businessDescription" rows={4} maxLength={2000} /></label>
          <button className="market-button market-button-primary" type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit application'}<ArrowRight size={16} /></button>
        </form>
      </div></main>
    )
  }

  if (kind === 'seller' && (sellerProfileQuery.isLoading || !sellerProfileQuery.data)) {
    return <main className="market-page"><div className="market-container"><p role="status">Loading seller account…</p>{sellerProfileQuery.isError && <p className="market-form-error" role="alert">{getApiError(sellerProfileQuery.error, 'Seller profile could not be loaded.').message}</p>}</div></main>
  }

  if (kind === 'seller' && !isApprovedSeller) {
    return <main className="market-page"><div className="market-container">
      <StoreBreadcrumb current="Seller application" />
      <PageIntro eyebrow="Seller account" title="Application under review" description={`Your application for ${sellerProfileQuery.data?.businessName ?? 'seller access'} is ${sellerProfileQuery.data?.approvalStatus ?? 'pending'}. Product and order tools will be available after approval.`} />
    </div></main>
  }

  const requestError = [metricsQuery, productsQuery, ordersQuery, customersQuery, sellersQuery, categoriesQuery].find((query) => query.isError)
  const queryLoading = metricsQuery.isLoading || productsQuery.isLoading || ordersQuery.isLoading
  const sellerMetrics = kind === 'seller' ? summary as SellerMetrics | undefined : undefined
  const adminMetrics = kind === 'admin' ? summary as AdminMetrics | undefined : undefined
  const renderError = requestError ? getApiError(requestError.error, 'Dashboard data could not be loaded.').message : ''
  const productCategoryName = (slug: string) => categoriesQuery.data?.find((category) => category.slug === slug)?.display_label || categoriesQuery.data?.find((category) => category.slug === slug)?.name || slug
  const visibleProducts = section === 'Inventory' ? managedProducts.filter((product) => product.stock <= 5) : managedProducts
  const sectionList = section === 'Products' || section === 'Inventory'
  const title = kind === 'seller' ? 'Seller dashboard' : 'Marketplace admin dashboard'

  return (
    <main className="market-page"><div className="market-container">
      <StoreBreadcrumb current={kind === 'seller' ? 'Seller dashboard' : 'Admin dashboard'} />
      <PageIntro eyebrow="Connected marketplace workspace" title={title} description={kind === 'seller' ? `Manage ${sellerProfileQuery.data?.businessName ?? 'your seller account'} and its marketplace activity.` : 'Review and manage marketplace operations.'} />
      <div className="market-dashboard-layout">
        <nav className="market-dashboard-nav" aria-label={`${kind} dashboard sections`}>{items.map((item) => <button key={item} type="button" className={section === item ? 'is-active' : ''} onClick={() => item === 'Add / edit product' ? startProductForm() : setSection(item)}>{item}<ArrowRight size={15} /></button>)}</nav>
        <section className="market-dashboard-panel">
          <div className="market-panel-title"><h2>{section}</h2><span className="market-demo-tag">Live API data</span></div>
          {notice && <p className="market-success-message" role="status">{notice}</p>}
          {(error || renderError) && <p className="market-form-error" role="alert">{error || renderError}</p>}
          {queryLoading ? <p role="status">Loading marketplace data…</p> : <>
            <div className="market-overview-cards">
              {kind === 'seller' && sellerMetrics && <><article><ShoppingBag /><span>Products listed</span><strong>{sellerMetrics.productCount}</strong></article><article><PackageCheck /><span>Open orders</span><strong>{sellerMetrics.orderCount}</strong></article><article><CreditCard /><span>Gross sales</span><strong>{money(Number(sellerMetrics.grossSales))}</strong></article></>}
              {kind === 'admin' && adminMetrics && <><article><UserRound /><span>Customers</span><strong>{adminMetrics.customers}</strong></article><article><ShoppingBag /><span>Products</span><strong>{adminMetrics.products}</strong></article><article><PackageCheck /><span>Orders</span><strong>{adminMetrics.orders}</strong></article></>}
            </div>
            {section === 'Overview' && <div className="market-overview-cards">
              {kind === 'seller' && sellerMetrics && <><article><PackageCheck /><span>Pending review</span><strong>{sellerMetrics.pendingProducts}</strong></article><article><Truck /><span>Low-stock products</span><strong>{sellerMetrics.lowStockCount}</strong></article><article><ShoppingBag /><span>Units sold</span><strong>{sellerMetrics.unitsSold}</strong></article></>}
              {kind === 'admin' && adminMetrics && <><article><UserRound /><span>Pending sellers</span><strong>{adminMetrics.pendingSellerApplications}</strong></article><article><CreditCard /><span>Paid sales</span><strong>{money(Number(adminMetrics.paidSales))}</strong></article><article><ShieldCheck /><span>Unresolved payments</span><strong>{adminMetrics.unresolvedPayments}</strong></article></>}
            </div>}
            {section === 'Sales overview' && sellerMetrics && <div className="market-dashboard-empty"><CreditCard /><h3>Sales summary</h3><p>{sellerMetrics.unitsSold} units sold across {sellerMetrics.orderCount} orders. Gross sales: {money(Number(sellerMetrics.grossSales))}.</p></div>}
            {section === 'Sales statistics' && adminMetrics && <div className="market-dashboard-empty"><CreditCard /><h3>Marketplace sales</h3><p>Verified paid sales: {money(Number(adminMetrics.paidSales))}. Unreviewed reviews: {adminMetrics.unreviewedReviews}.</p></div>}
            {section === 'Add / edit product' && kind === 'seller' && (
              <form className="market-form-grid market-demo-edit-form" onSubmit={saveSellerProduct}>
                <label>Product name<input name="name" defaultValue={editingProduct?.name ?? ''} required maxLength={180} /></label>
                <label>SKU<input name="sku" defaultValue={editingProduct?.sku ?? ''} required maxLength={64} /></label>
                <label>Price (KES)<input name="price" type="number" min="0.01" step="0.01" defaultValue={editingProduct?.price ?? ''} required /></label>
                <label>Previous price (KES)<input name="previous_price" type="number" min="0.01" step="0.01" defaultValue={editingProduct?.previous_price ?? ''} /></label>
                <label>Category<select name="category" defaultValue={editingProduct?.category ?? ''} required><option value="" disabled>Select category</option>{(categoriesQuery.data ?? []).filter((category) => category.is_active).map((category) => <option key={category.slug} value={category.slug}>{category.display_label || category.name}</option>)}</select></label>
                <label>Available stock<input name="stock" type="number" min="0" defaultValue={editingProduct?.stock ?? 0} required /></label>
                <label className="market-form-span">Description<textarea name="description" rows={4} defaultValue={editingProduct?.description ?? ''} required /></label>
                <div className="market-demo-form-actions"><button className="market-button market-button-primary" type="submit" disabled={submitting}>{submitting ? 'Saving…' : editingProduct ? 'Save product' : 'Submit product'}</button><button className="market-button market-button-light" type="button" onClick={() => { setEditingProduct(null); setSection('Products') }}>Cancel</button></div>
                <p className="market-muted">New and updated listings are submitted for marketplace review before publication.</p>
              </form>
            )}
            {sectionList && <div className="market-dashboard-records">
              {section === 'Products' && kind === 'seller' && <div className="market-record-actions"><span>Your product listings</span><button className="market-button market-button-primary" type="button" onClick={() => startProductForm()}>Add product</button></div>}
              {visibleProducts.map((product) => <div key={product.slug}><span><strong>{product.name}</strong><small>{productCategoryName(product.category)} · {product.stock} in stock · {product.status}</small></span><b>{section === 'Inventory' ? product.stock : money(Number(product.price))}</b>{kind === 'seller' ? <button className="market-record-edit" type="button" aria-label={`Edit ${product.name}`} onClick={() => startProductForm(product)}>Edit</button> : <select aria-label={`Moderate ${product.name}`} value={product.status} onChange={(event) => void moderateProduct(product, event.target.value)}>{['draft', 'pending', 'published', 'archived'].map((status) => <option key={status} value={status}>{status}</option>)}</select>}</div>)}
              {!managedProducts.length && <p>No products are available for this account.</p>}
            </div>}
            {section === 'Orders' && <div className="market-dashboard-records">{orders.map((order) => {
              const transitions: Record<string, string[]> = {
                pending: ['confirmed', 'cancelled'],
                confirmed: ['processing', 'cancelled'],
                processing: ['shipped', 'cancelled'],
                shipped: ['delivered'],
                delivered: [],
                cancelled: [],
              }
              const nextStatuses = kind === 'seller'
                ? (transitions[order.status] ?? []).filter((status) => status !== 'cancelled')
                : (transitions[order.status] ?? []).filter((status) => status !== 'cancelled' || order.payment_status !== 'paid')
              return <div key={order.reference}><span><strong>{order.reference}</strong><small>{order.items.map((item) => `${item.quantity} × ${item.name}`).join(', ')} · payment {order.payment_status}</small></span><b>{money(Number(order.total))} · {order.status}</b>{nextStatuses.length > 0 && <select aria-label={`Update order ${order.reference}`} value="" onChange={(event) => { if (event.target.value) void updateOrderStatus(order, event.target.value) }}><option value="" disabled>Update status</option>{nextStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</select>}</div>
            })}{!orders.length && <p>No orders found.</p>}</div>}
            {section === 'Customers' && <div className="market-dashboard-records">{(customersQuery.data ?? []).map((customer) => <div key={customer.id}><span><strong>{customer.fullName}</strong><small>{customer.email} · joined {new Date(customer.date_joined).toLocaleDateString('en-KE')}</small></span><select aria-label={`Set ${customer.fullName} account status`} value={customer.is_active ? 'active' : 'suspended'} onChange={(event) => void updateCustomerStatus(customer, event.target.value === 'active')}><option value="active">Active</option><option value="suspended">Suspended</option></select></div>)}</div>}
            {section === 'Sellers' && <div className="market-dashboard-records">{(sellersQuery.data ?? []).map((seller) => <div key={seller.id}><span><strong>{seller.businessName}</strong><small>{seller.user.fullName} · {seller.contactEmail}</small></span><select aria-label={`Set ${seller.businessName} approval`} value={seller.approvalStatus} onChange={(event) => void updateSellerApproval(seller, event.target.value as SellerRecord['approvalStatus'])}>{['pending', 'approved', 'rejected', 'suspended'].map((status) => <option key={status}>{status}</option>)}</select></div>)}</div>}
            {section === 'Categories' && <div className="market-dashboard-records">{(categoriesQuery.data ?? []).map((category) => <div key={category.id}><span><strong>{category.display_label || category.name}</strong><small>{category.slug}</small></span><b>{category.is_active ? 'Active' : 'Inactive'}</b></div>)}</div>}
          </>}
        </section>
      </div>
    </div></main>
  )
}

export function SellerDashboardPage() {
  return <MarketplaceDashboard kind="seller" />
}

export function AdminDashboardPage() {
  return <MarketplaceDashboard kind="admin" />
}

export function MarketplaceFooter() {
  return (
    <footer className="market-footer">
      <div className="market-footer-inner">
        <div className="market-footer-brand">
          <Link className="market-footer-logo" to="/"><span><ShoppingBag size={18} /></span>lentech<span>-shop</span></Link>
          <p>Good finds, made simple. Discover thoughtful everyday products for life in Kenya.</p>
        </div>
        <div><h2>Explore</h2><Link to="/shop">Shop all</Link><Link to="/about">About us</Link><Link to="/contact">Contact us</Link><Link to="/faq">FAQs</Link></div>
        <div><h2>Customer care</h2><Link to="/shipping">Shipping &amp; delivery</Link><Link to="/returns">Returns &amp; refunds</Link><Link to="/privacy">Privacy policy</Link><Link to="/terms">Terms &amp; conditions</Link></div>
        <div><h2>Your account</h2><Link to="/account">My account</Link><Link to="/wishlist">Wishlist</Link><Link to="/cart">Shopping bag</Link><Link to="/seller">Seller preview</Link><Link to="/admin">Admin preview</Link></div>
      </div>
      <div className="market-footer-bottom"><span>© {new Date().getFullYear()} Lentech-shop · Good finds, made simple.</span><span>Company contact details will be published when confirmed.</span></div>
    </footer>
  )
}

export function NotFoundPage() {
  return <main className="market-page"><div className="market-container market-not-found"><span className="market-empty-icon"><CircleHelp size={25} /></span><span className="market-eyebrow">404 · Page not found</span><h1>That page isn&apos;t here.</h1><p>The link may have changed, but there are plenty of good finds to discover.</p><Link className="market-button market-button-primary" to="/shop">Return to the shop<ArrowRight size={16} /></Link></div></main>
}
