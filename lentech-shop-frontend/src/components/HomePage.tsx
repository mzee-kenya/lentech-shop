import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownRight,
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronRight,
  CreditCard,
  Heart,
  Headphones,
  Leaf,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  Truck,
  WalletCards,
} from 'lucide-react'
import ProductCard from './catalogue/ProductCard'
import { api, getApiError } from '../lib/api'
import { useCategories, useProducts } from '../hooks/useCatalog'
import './HomePage.css'

const categories = [
  {
    name: 'Electronics',
    description: 'Everyday tech, made better',
    image:
      'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=720&q=85',
    className: 'category-electronics',
  },
  {
    name: 'Fashion',
    description: 'Find your own kind of style',
    image:
      'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=720&q=85',
    className: 'category-fashion',
  },
  {
    name: 'Home & Living',
    description: 'Make room for good living',
    image:
      'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=720&q=85',
    className: 'category-home',
  },
  {
    name: 'Beauty & Personal Care',
    description: 'A little care goes a long way',
    image:
      'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=720&q=85',
    className: 'category-beauty',
  },
  {
    name: 'Sports & Outdoors',
    description: 'Get out there and feel good',
    image:
      'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=720&q=85',
    className: 'category-sports',
  },
  {
    name: 'Accessories',
    description: 'The details make the day',
    image:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=720&q=85',
    className: 'category-accessories',
  },
]

const benefits = [
  {
    title: 'Shop with confidence',
    description: 'Thoughtful picks and a secure checkout experience, every time.',
    icon: ShieldCheck,
  },
  {
    title: 'Easy from start to finish',
    description: 'A simple, convenient way to find the things that fit your life.',
    icon: PackageCheck,
  },
  {
    title: 'Prices that make sense',
    description: 'Great everyday value, plus fresh finds and offers worth a look.',
    icon: Tag,
  },
  {
    title: 'Real help, when you need it',
    description: 'Our friendly support team is here to make your day a little easier.',
    icon: Headphones,
  },
  {
    title: 'A little bit of everything',
    description: 'Discover electronics, style, home, wellness and plenty more.',
    icon: ShoppingBag,
  },
]

function Newsletter() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await api.post('/newsletter/', { email: email.trim() })
      setIsSubscribed(true)
      setMessage(`You're subscribed at ${email.trim()}.`)
      setEmail('')
    } catch (reason) {
      setError(getApiError(reason, 'We could not subscribe you right now. Please try again.').message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="newsletter-section" aria-labelledby="newsletter-heading">
      <div className="newsletter-inner">
        <div className="newsletter-copy">
          <span className="eyebrow newsletter-eyebrow">
            <Leaf size={15} aria-hidden="true" />
            A little good in your inbox
          </span>
          <h2 id="newsletter-heading">Good things are worth sharing.</h2>
          <p>Get new finds, thoughtful offers and a little inspiration. No noise, just the good stuff.</p>
        </div>
        <form className="newsletter-form" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="newsletter-email">Email address</label>
          <div className="newsletter-input-row">
            <input
              id="newsletter-email"
              type="email"
              name="email"
              placeholder="Your email address"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setIsSubscribed(false)
                setMessage('')
                setError('')
              }}
              required
              aria-describedby="newsletter-message"
            />
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Subscribing…' : 'Subscribe'}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <p
            className={`newsletter-message${isSubscribed ? ' is-success' : ''}`}
            id="newsletter-message"
            aria-live="polite"
          >
            {error || message || 'By subscribing, you agree to receive the occasional Lentech-shop update.'}
          </p>
        </form>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="site-footer" id="footer">
      <div className="footer-main">
        <div className="footer-brand-column">
          <Link className="footer-brand" to="/" aria-label="Lentech-shop, back to top">
            <span className="footer-brand-mark"><ShoppingBag size={19} aria-hidden="true" /></span>
            <span>lentech<span>-shop</span></span>
          </Link>
          <p className="footer-description">
            Good finds, made simple. We bring together everyday essentials and little discoveries
            to make shopping feel a bit more delightful.
          </p>
          <span className="footer-contact-note">Social channels will be announced here.</span>
        </div>
        <div className="footer-link-column">
          <h2>Quick links</h2>
          <Link to="/shop">Shop categories</Link>
          <Link to="/shop?sort=popular">Popular finds</Link>
          <Link to="/about">About Lentech-shop</Link>
          <a href="#our-promise">Why Lentech-shop</a>
          <Link to="/shop?discounted=true">Today&apos;s offers</Link>
        </div>
        <div className="footer-link-column">
          <h2>Customer care</h2>
          <Link to="/contact">Contact us</Link>
          <Link to="/faq">FAQs &amp; help</Link>
          <Link to="/shipping">Shipping &amp; delivery</Link>
          <Link to="/returns">Returns &amp; exchanges</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </div>
        <div className="footer-link-column">
          <h2>Shop categories</h2>
          <Link to="/shop?category=Electronics">Electronics</Link>
          <Link to="/shop?category=Fashion">Fashion</Link>
          <Link to="/shop?category=Home%20%26%20Living">Home &amp; living</Link>
          <Link to="/shop?category=Beauty">Beauty &amp; personal care</Link>
        </div>
        <div className="footer-contact-column">
          <h2>Say hello</h2>
          <p>Company email and phone details will be published when confirmed.</p>
          <p>Kenya · specific location to be confirmed</p>
          <Link to="/contact">Visit the contact page</Link>
          <span className="footer-contact-note">
            <Headphones size={14} aria-hidden="true" />
            Friendly support, Monday to Saturday
          </span>
        </div>
      </div>
      <div className="footer-bottom">
        <p>© {new Date().getFullYear()} Lentech-shop. Made for everyday living.</p>
        <div className="footer-trust">
          <span><ShieldCheck size={14} aria-hidden="true" /> Secure shopping</span>
          <span><WalletCards size={14} aria-hidden="true" /> Easy payments</span>
        </div>
        <div className="footer-payment-icons" aria-label="Payment methods">
          <CreditCard size={16} aria-hidden="true" />
          <span>M-PESA</span>
        </div>
      </div>
    </footer>
  )
}

export default function HomePage() {
  const productsQuery = useProducts()
  const categoriesQuery = useCategories()
  const featuredProducts = (productsQuery.data ?? []).slice(0, 4)
  const categoryAliases: Record<string, string> = {
    'Beauty & Personal Care': 'Beauty',
    'Sports & Outdoors': 'Sports',
  }
  const availableCategories = new Set((categoriesQuery.data ?? []).map((category) => category.name))
  const visibleCategories = categories.filter((category) =>
    availableCategories.has(categoryAliases[category.name] ?? category.name),
  )

  return (
    <>
      <main className="home-page" id="main-content">
        <section className="hero-section" aria-labelledby="hero-heading">
          <img
            className="hero-image"
            src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=2200&q=90"
            alt="A thoughtfully curated selection of shopping finds"
            fetchPriority="high"
            width="2200"
            height="1200"
          />
          <div className="hero-shade" />
          <div className="hero-content">
            <span className="hero-kicker">
              <SparkleIcon />
              A better way to shop
            </span>
            <h1 id="hero-heading">
              Find a little more
              <br />
              <span>good in every day.</span>
            </h1>
            <p>
              From everyday essentials to the unexpected things you&apos;ll love, discover
              thoughtful finds for life in Kenya.
            </p>
            <div className="hero-actions">
              <a className="hero-primary-cta" href="#featured-products">
                Shop now
                <ArrowRight size={17} aria-hidden="true" />
              </a>
              <a className="hero-secondary-cta" href="#shop-categories">
                Explore categories
                <ArrowDownRight size={17} aria-hidden="true" />
              </a>
            </div>
            <div className="hero-proof">
              <div className="hero-avatars" aria-hidden="true">
                <span>W</span><span>A</span><span>M</span>
              </div>
              <p><strong>A growing community</strong><span>shopping a little smarter</span></p>
              <span className="hero-proof-divider" />
              <span className="hero-proof-rating"><Star size={14} fill="currentColor" aria-hidden="true" /> Made for you</span>
            </div>
          </div>
          <div className="hero-side-note" aria-hidden="true">
            <span>GOOD FINDS, MADE SIMPLE</span>
            <span className="hero-side-line" />
            <span>01 — 03</span>
          </div>
          <a className="hero-scroll" href="#shop-categories" aria-label="Scroll to shop categories">
            <span>Scroll to discover</span>
            <ArrowDownRight size={15} aria-hidden="true" />
          </a>
          <div className="hero-image-caption">
            <span className="caption-dot" />
            A little inspiration for your everyday
          </div>
        </section>

        <section className="benefit-strip" aria-label="Shopping benefits">
          <div>
            <ShieldCheck size={19} aria-hidden="true" />
            <span><strong>Shop with confidence</strong><small>Secure &amp; simple</small></span>
          </div>
          <span className="benefit-strip-divider" aria-hidden="true" />
          <div>
            <Truck size={20} aria-hidden="true" />
            <span><strong>Delivery across Kenya</strong><small>Conveniently to your door</small></span>
          </div>
          <span className="benefit-strip-divider" aria-hidden="true" />
          <div>
            <BadgeCheck size={20} aria-hidden="true" />
            <span><strong>Thoughtful everyday value</strong><small>Find something lovely</small></span>
          </div>
        </section>

        <section className="content-section category-section" id="shop-categories" aria-labelledby="category-heading">
          <div className="section-heading">
            <div>
              <span className="eyebrow">A good place to start</span>
              <h2 id="category-heading">Something for every <em>part of life.</em></h2>
            </div>
            <a className="text-link" href="#featured-products">
              Browse all categories <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
          <div className="category-grid">
            {visibleCategories.map((category, index) => (
              <Link
                className={`category-card ${category.className}`}
                to={`/shop?category=${encodeURIComponent(category.name === 'Beauty & Personal Care' ? 'Beauty' : category.name === 'Sports & Outdoors' ? 'Sports' : category.name)}`}
                key={category.name}
              >
                <img
                  src={category.image}
                  alt=""
                  loading="lazy"
                  width="720"
                  height="900"
                />
                <span className="category-image-shade" />
                <span className="category-index">0{index + 1}</span>
                <span className="category-card-copy">
                  <span>{category.description}</span>
                  <strong>{category.name}</strong>
                </span>
                <span className="category-arrow"><ArrowRight size={17} aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
          {categoriesQuery.isLoading && <p className="featured-footnote" role="status">Loading shopping categories…</p>}
          {categoriesQuery.isError && <p className="market-form-error" role="alert">{getApiError(categoriesQuery.error, 'Categories could not be loaded.').message}</p>}
          {!categoriesQuery.isLoading && !categoriesQuery.isError && visibleCategories.length === 0 && (
            <p className="featured-footnote">Categories will appear here as they become available.</p>
          )}
        </section>

        <section className="promo-section" id="offers" aria-labelledby="promo-heading">
          <div className="promo-copy">
            <span className="promo-label"><Tag size={14} aria-hidden="true" /> A little more for less</span>
            <h2 id="promo-heading">Big deals.<br />Better days.</h2>
            <p>Good finds and feel-good prices, all in one place. There&apos;s always something worth discovering.</p>
            <a href="#featured-products" className="promo-cta">
              Find your next favourite <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
          <div className="promo-art" aria-hidden="true">
            <img
              src="https://images.unsplash.com/photo-1607083206968-13611e3d76db?auto=format&fit=crop&w=1100&q=85"
              alt=""
              loading="lazy"
              width="1100"
              height="800"
            />
            <div className="promo-art-shade" />
            <div className="promo-sticker"><span>GOOD</span><strong>things</strong><span>ARE IN STORE</span></div>
            <span className="promo-art-caption">CURATED FOR EVERYDAY LIVING</span>
          </div>
          <span className="promo-sparkle promo-sparkle-one" aria-hidden="true">✳</span>
          <span className="promo-sparkle promo-sparkle-two" aria-hidden="true">✳</span>
        </section>

        <section className="content-section featured-section" id="featured-products" aria-labelledby="featured-heading">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Picked with you in mind</span>
              <h2 id="featured-heading">Good finds, <em>right now.</em></h2>
            </div>
            <a className="text-link" href="#shop-categories">
              Explore more <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
          {productsQuery.isLoading ? (
            <p className="featured-footnote" role="status">Loading good finds…</p>
          ) : productsQuery.isError ? (
            <p className="market-form-error" role="alert">{getApiError(productsQuery.error, 'Products could not be loaded.').message}</p>
          ) : featuredProducts.length ? (
            <div className="products-grid">
              {featuredProducts.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          ) : (
            <p className="featured-footnote">New products will appear here once they are published.</p>
          )}
          <div className="featured-footnote">
            <span><Check size={14} aria-hidden="true" /> Just a few of the finds waiting for you.</span>
            <a href="#shop-categories">See what else is good <ChevronRight size={15} aria-hidden="true" /></a>
          </div>
        </section>

        <section className="promise-section" id="our-promise" aria-labelledby="promise-heading">
          <div className="promise-heading">
            <span className="eyebrow">The Lentech-shop difference</span>
            <h2 id="promise-heading">Shopping should feel <em>good.</em></h2>
            <p>We&apos;re here to make finding what you need feel simple, considered and enjoyable.</p>
          </div>
          <div className="promise-grid">
            {benefits.map(({ title, description, icon: Icon }, index) => (
              <article className="promise-card" key={title}>
                <span className="promise-number">0{index + 1}</span>
                <span className="promise-icon"><Icon size={21} strokeWidth={1.7} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
          <div className="promise-bottom">
            <span className="promise-bottom-mark"><Heart size={17} fill="currentColor" aria-hidden="true" /></span>
            <span>Made for everyday living. <strong>And all the little things in between.</strong></span>
            <a href="#shop-categories">Get to know us <ArrowRight size={15} aria-hidden="true" /></a>
          </div>
        </section>
      </main>
      <Newsletter />
      <Footer />
    </>
  )
}

function SparkleIcon() {
  return <span className="hero-sparkle" aria-hidden="true">✳</span>
}
