import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowRight,
  ChevronDown,
  Headphones,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  Sparkles,
  Truck,
  UserRound,
  X,
} from 'lucide-react'
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import HomePage from './components/HomePage'
import ProductDetailPage from './pages/ProductDetailPage'
import ShopPage from './pages/ShopPage'
import {
  AccountPage,
  AdminDashboardPage,
  AuthenticationPage,
  CartPage,
  CheckoutPage,
  ContactPage,
  DemoProtectedRoute,
  FaqPage,
  InformationPage,
  MarketplaceFooter,
  NotFoundPage,
  OrderConfirmationPage,
  SellerDashboardPage,
  WishlistPage,
} from './pages/MarketplacePages'
import { useStorefront } from './context/useStorefront'
import { useAuth } from './context/useAuth'
import './App.css'

const categories = [
  'Electronics',
  'Fashion',
  'Home & Living',
  'Beauty',
  'Sports',
  'Accessories',
]

const navigationItems = [
  'Home',
  'Shop',
  'New Arrivals',
  'Best Sellers',
  'Deals & Offers',
  'Contact Us',
]

function Brand() {
  return (
    <Link className="brand" to="/" aria-label="Lentech-shop home">
      <span className="brand-mark" aria-hidden="true">
        <ShoppingBag size={21} strokeWidth={1.8} />
        <Sparkles className="brand-mark-sparkle" size={10} strokeWidth={2.2} />
      </span>
      <span className="brand-name">
        lentech<span>-shop</span>
      </span>
    </Link>
  )
}

function SearchBox({
  id,
  value,
  onChange,
  onSubmit,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  return (
    <form className="search-box" role="search" onSubmit={onSubmit}>
      <Search className="search-icon" size={19} aria-hidden="true" />
      <label className="sr-only" htmlFor={id}>
        Search products, brands and categories
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search products, brands and categories..."
      />
      <button className="search-submit" type="submit" aria-label="Search">
        <span>Search</span>
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  )
}

function HeaderAction({
  label,
  detail,
  icon,
  badge,
  onClick,
}: {
  label: string
  detail?: string
  icon: ReactNode
  badge?: number
  onClick: () => void
}) {
  return (
    <button
      className="header-action"
      type="button"
      aria-label={
        badge !== undefined
          ? `${label}, ${badge} ${badge === 1 ? 'item' : 'items'}`
          : detail
            ? `${label}, ${detail}`
            : label
      }
      onClick={onClick}
    >
      <span className="action-icon-wrap">
        {icon}
        {badge !== undefined && (
          <span className="action-badge" aria-hidden="true">
            {badge}
          </span>
        )}
      </span>
      <span className="action-copy">
        <span className="action-label">{label}</span>
        {detail && <span className="action-detail">{detail}</span>}
      </span>
    </button>
  )
}

function Storefront() {
  const [searchValue, setSearchValue] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [mobileCategoriesOpen, setMobileCategoriesOpen] = useState(false)
  const categoriesRef = useRef<HTMLDivElement>(null)
  const catalogueNavigationRef = useRef(0)
  const navigate = useNavigate()
  const location = useLocation()
  const { cartCount, wishlistIds } = useStorefront()
  const { user } = useAuth()
  const accountRoute = user?.role === 'admin' ? '/admin' : user?.role === 'seller' ? '/seller' : '/account'
  const categoryParam = new URLSearchParams(location.search).get('category')
  const activeCategory = categories.find((category) => category === categoryParam) ?? 'All Categories'
  const activeLink =
    location.pathname === '/'
      ? 'Home'
      : location.search.includes('sort=newest')
        ? 'New Arrivals'
        : location.search.includes('sort=popular')
          ? 'Best Sellers'
          : location.search.includes('discounted=true')
            ? 'Deals & Offers'
            : location.pathname === '/shop'
              ? 'Shop'
              : ''

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!categoriesRef.current?.contains(event.target as Node)) {
        setCategoriesOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setCategoriesOpen(false)
        setMobileMenuOpen(false)
        setMobileCategoriesOpen(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  function getCatalogueNavigationKey() {
    catalogueNavigationRef.current += 1
    return catalogueNavigationRef.current
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = searchValue.trim()
    navigate(query ? `/shop?q=${encodeURIComponent(query)}` : '/shop', {
      state: { catalogueNavigation: getCatalogueNavigationKey() },
    })
  }

  function handleHeaderSearchChange(value: string) {
    setSearchValue(value)
  }

  function selectNavigation(item: string) {
    setSearchValue('')
    setMobileMenuOpen(false)
    setMobileCategoriesOpen(false)
    const routes: Record<string, string> = {
      Home: '/',
      Shop: '/shop',
      'New Arrivals': '/shop?sort=newest',
      'Best Sellers': '/shop?sort=popular',
      'Deals & Offers': '/shop?discounted=true',
      'Contact Us': '/contact',
    }
    navigate(routes[item] ?? '/shop', {
      state: { catalogueNavigation: getCatalogueNavigationKey() },
    })
  }

  function selectCategory(category: string) {
    setSearchValue('')
    setCategoriesOpen(false)
    setMobileCategoriesOpen(false)
    setMobileMenuOpen(false)
    navigate(`/shop?category=${encodeURIComponent(category)}`, {
      state: { catalogueNavigation: getCatalogueNavigationKey() },
    })
  }

  return (
    <div className="storefront" id="home">
      <header className="site-header">
        <div className="announcement-bar">
          <div className="announcement-inner">
            <p>
              <Sparkles size={14} aria-hidden="true" />
              <span>Welcome to Lentech-shop — good finds, made simple.</span>
            </p>
            <div className="announcement-perks">
              <span>
                <Truck size={15} aria-hidden="true" />
                Delivery across Kenya
              </span>
              <span className="announcement-divider" aria-hidden="true" />
              <span>
                <Headphones size={15} aria-hidden="true" />
                Here when you need us
              </span>
            </div>
          </div>
        </div>

        <div className="main-header">
          <div className="main-header-inner">
            <button
              className="mobile-menu-toggle"
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X size={23} /> : <Menu size={23} />}
            </button>

            <Brand />

            <div className="desktop-search">
              <SearchBox
                id="store-search-desktop"
                value={searchValue}
                onChange={handleHeaderSearchChange}
                onSubmit={handleSearchSubmit}
              />
            </div>

            <div className="header-actions">
              <HeaderAction
                label={user?.role === 'admin' ? 'Admin' : user?.role === 'seller' ? 'Seller' : 'Account'}
                detail={user ? 'My account' : 'Sign in'}
                icon={<UserRound size={21} strokeWidth={1.8} aria-hidden="true" />}
                onClick={() => navigate(user ? accountRoute : '/signin')}
              />
              <HeaderAction
                label="Wishlist"
                detail={`${wishlistIds.length} saved`}
                icon={<Heart size={21} strokeWidth={1.8} aria-hidden="true" />}
                onClick={() => navigate('/wishlist')}
              />
              <HeaderAction
                label="Your bag"
                detail={`${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
                icon={<ShoppingBag size={21} strokeWidth={1.8} aria-hidden="true" />}
                badge={cartCount}
                onClick={() => navigate('/cart')}
              />
            </div>
          </div>

          <div className="mobile-search">
            <SearchBox
              id="store-search-mobile"
              value={searchValue}
              onChange={handleHeaderSearchChange}
              onSubmit={handleSearchSubmit}
            />
          </div>
        </div>

        <nav className="desktop-navigation" aria-label="Main navigation">
          <div className="desktop-navigation-inner">
            <div className="category-control" ref={categoriesRef}>
              <button
                className={`category-trigger${categoriesOpen ? ' is-open' : ''}`}
                type="button"
                aria-expanded={categoriesOpen}
                aria-controls="category-menu"
                onClick={() => setCategoriesOpen((open) => !open)}
              >
                <Menu size={17} aria-hidden="true" />
                <span>{activeCategory}</span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>
              {categoriesOpen && (
                <div className="category-menu" id="category-menu">
                  <p className="menu-eyebrow">Explore the store</p>
                  {categories.map((category) => (
                    <button
                      type="button"
                      key={category}
                      onClick={() => selectCategory(category)}
                    >
                      {category}
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <span className="navigation-divider" aria-hidden="true" />
            <div className="navigation-links">
              {navigationItems.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={activeLink === item ? 'is-active' : ''}
                  aria-current={activeLink === item ? 'page' : undefined}
                  onClick={() => selectNavigation(item)}
                >
                  {item}
                  {item === 'Deals & Offers' && <span className="deal-dot" aria-hidden="true" />}
                </button>
              ))}
            </div>
          </div>
        </nav>

        <div
          className={`mobile-drawer-backdrop${mobileMenuOpen ? ' is-visible' : ''}`}
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
        <nav
          className={`mobile-drawer${mobileMenuOpen ? ' is-open' : ''}`}
          id="mobile-navigation"
          aria-label="Mobile navigation"
          aria-hidden={!mobileMenuOpen}
          inert={!mobileMenuOpen}
        >
          <div className="drawer-heading">
            <span>Explore Lentech-shop</span>
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
            >
              <X size={20} />
            </button>
          </div>
          <button
            className="mobile-category-trigger"
            type="button"
            aria-expanded={mobileCategoriesOpen}
            onClick={() => setMobileCategoriesOpen((open) => !open)}
          >
            <span>
              <Menu size={18} aria-hidden="true" />
              {activeCategory}
            </span>
            <ChevronDown
              className={mobileCategoriesOpen ? 'is-rotated' : ''}
              size={17}
              aria-hidden="true"
            />
          </button>
          {mobileCategoriesOpen && (
            <div className="mobile-category-list">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category}
                  onClick={() => selectCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          )}
          <div className="mobile-navigation-links">
            {navigationItems.map((item) => (
              <button
                type="button"
                key={item}
                className={activeLink === item ? 'is-active' : ''}
                aria-current={activeLink === item ? 'page' : undefined}
                onClick={() => selectNavigation(item)}
              >
                {item}
                {item === 'Deals & Offers' && <span className="deal-dot" aria-hidden="true" />}
              </button>
            ))}
          </div>
          <div className="drawer-reassurance">
            <Truck size={17} aria-hidden="true" />
            <span>Delivery across Kenya</span>
          </div>
        </nav>
      </header>

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route
          path="/shop"
          element={<ShopPage key={String(location.state?.catalogueNavigation ?? 'default')} />}
        />
        <Route path="/product/:id" element={<ProductDetailPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<DemoProtectedRoute><CheckoutPage /></DemoProtectedRoute>} />
        <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/signin" element={<AuthenticationPage />} />
        <Route path="/register" element={<AuthenticationPage />} />
        <Route path="/forgot-password" element={<AuthenticationPage />} />
        <Route path="/reset-password" element={<AuthenticationPage />} />
        <Route path="/account" element={<DemoProtectedRoute><AccountPage /></DemoProtectedRoute>} />
        <Route path="/about" element={<InformationPage path="/about" />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/shipping" element={<InformationPage path="/shipping" />} />
        <Route path="/returns" element={<InformationPage path="/returns" />} />
        <Route path="/privacy" element={<InformationPage path="/privacy" />} />
        <Route path="/terms" element={<InformationPage path="/terms" />} />
        <Route path="/seller" element={<DemoProtectedRoute role={['customer', 'seller']}><SellerDashboardPage /></DemoProtectedRoute>} />
        <Route path="/admin" element={<DemoProtectedRoute role="admin"><AdminDashboardPage /></DemoProtectedRoute>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      {location.pathname !== '/' && <MarketplaceFooter />}

    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Storefront />
    </BrowserRouter>
  )
}

export default App
