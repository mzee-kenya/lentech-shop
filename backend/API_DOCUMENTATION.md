# Lentech-shop API

Versioned JSON REST API. Interactive schema: `/api/docs/`; OpenAPI document: `/api/schema/`.

## Conventions

- Base URL: `/api/v1/`
- Protected routes use `Authorization: Bearer <access-token>`.
- Access tokens expire after 10 minutes; refresh tokens expire after 1 day.
- List endpoints use DRF pagination with `count`, `next`, `previous` and `results`.
- Money is KES and is returned as decimal strings. The server recalculates cart/order totals and does not trust client-supplied prices.
- Validation and handled API errors use `{ "error": { "code": "...", "detail": "...", "fields": {} } }`.
- Customer, seller and administrator access is enforced by the API; client-side role state is not authorization.

## Authentication and customer profile

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register/` | Public | Create a customer account |
| POST | `/auth/token/` | Public | Sign in and receive access/refresh tokens and user profile |
| POST | `/auth/token/refresh/` | Public | Refresh the access token |
| POST | `/auth/logout/` | Customer | Blacklist a refresh token |
| POST | `/auth/password-reset/` | Public | Request reset instructions; response does not reveal whether the email exists |
| POST | `/auth/password-reset/confirm/` | Public | Set a new password with reset token and UID |
| POST | `/auth/password/change/` | Customer | Change password |
| GET, PATCH | `/profile/` | Customer | Read or update the signed-in profile |
| GET, POST | `/addresses/` | Customer | List or save delivery addresses |
| GET, PATCH, PUT, DELETE | `/addresses/{id}/` | Address owner | Read, update or delete an address |

Example registration:

```json
{
  "email": "shopper@example.com",
  "fullName": "Demo Shopper",
  "phone": "+254712345678",
  "password": "choose-a-strong-password",
  "confirmPassword": "choose-a-strong-password"
}
```

## Product catalogue and reviews

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/categories/` | Public | Active categories |
| GET | `/products/` | Public | Search, filter, sort and paginate products |
| GET | `/products/{slug}/` | Public | Product details |
| GET | `/products/featured/` | Public | Featured products |
| GET | `/products/new-arrivals/` | Public | Newest products |
| GET | `/products/best-sellers/` | Public | Popular products |
| GET | `/products/{slug}/related/` | Public | Related products |
| GET | `/products/{slug}/reviews/` | Public | Approved product reviews |
| POST | `/products/{slug}/reviews/create/` | Customer | Submit one review for a product |

Supported product-list query parameters:

| Parameter | Meaning |
|---|---|
| `q` | Search product name, description and category |
| `category` | Category name or slug; repeat to select multiple |
| `minPrice`, `maxPrice` | Inclusive price bounds |
| `minRating` | Minimum approved-review rating |
| `inStock=true` | Only products with stock |
| `discounted=true` | Only products with an active previous-price discount |
| `sort` | `popular`, `newest`, `price-asc`, `price-desc` or `rating` |
| `page` | Page number |

Product IDs in API responses are slugs and can be used as product route IDs in the frontend.

## Cart, wishlist and orders

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/cart/` | Customer | Read cart and server-computed totals |
| GET, POST | `/cart/items/` | Customer | List items or add a product |
| PATCH, DELETE | `/cart/items/{product_slug}/` | Customer | Change quantity or remove an item |
| DELETE | `/cart/clear/` | Customer | Empty cart |
| GET, POST | `/wishlist/` | Customer | Read wishlist or save a product |
| GET, DELETE | `/wishlist/items/{product_slug}/` | Customer | Check saved state or remove a product |
| GET | `/shipping/methods/` | Public | Read delivery options and configured fees |
| GET, POST | `/orders/` | Customer | List own order history or create an order from the cart |
| GET | `/orders/{reference}/` | Owner or administrator | Read an order |
| POST | `/orders/{reference}/cancel/` | Order owner | Cancel an eligible unpaid pending order |
| GET | `/orders/{reference}/payment/` | Order owner | Read payment status |

Example checkout payload:

```json
{
  "fullName": "Demo Shopper",
  "email": "shopper@example.com",
  "phone": "+254712345678",
  "county": "Nairobi",
  "town": "Nairobi",
  "estate": "Kilimani",
  "street": "Example Street",
  "instructions": "Call on arrival",
  "deliveryMethod": "standard",
  "paymentMethod": "Cash on Delivery"
}
```

Checkout accepts `M-Pesa` or `Cash on Delivery`. Stock is checked and decremented transactionally; order items snapshot the product name, image, price and category at the time of purchase. Failed checkout leaves the cart and stock unchanged.

## Payments

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/payments/mpesa/stk-push/` | Order owner | Initiate a Daraja STK Push for an M-Pesa order |
| POST | `/payments/mpesa/callback/` | Safaricom callback | Authenticate, verify and process a Daraja result |

M-Pesa does not report paid status based on browser state. The callback is authenticated by the configured secret and a successful result is verified against the Daraja transaction query before marking an order paid. Until real sandbox/production credentials and callback configuration are supplied, initiation returns a service-unavailable response. No card payment endpoint exists.

## Seller

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/seller/application/` | Customer | Apply to become a seller |
| GET, PATCH | `/seller/profile/` | Seller | Read profile; approved sellers may update details |
| GET, POST | `/seller/products/` | Approved seller | List own products or submit a product for review |
| GET, PATCH, PUT, DELETE | `/seller/products/{slug}/` | Owning approved seller | Manage an own product |
| GET | `/seller/orders/` | Approved seller | List orders containing own products |
| PATCH | `/seller/orders/{reference}/status/` | Approved seller | Advance eligible fulfillment status |
| GET | `/seller/metrics/` | Approved seller | Read seller inventory and sales metrics |

Products from sellers are not publicly visible until both the product is published and the seller is approved.

## Administrator

All `/admin/...` API routes below require an active staff administrator.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/admin/dashboard/` | Marketplace overview and metrics |
| GET | `/admin/customers/` | List customers |
| PATCH | `/admin/customers/{id}/` | Activate or deactivate a customer |
| GET | `/admin/sellers/` | List seller applications |
| PATCH | `/admin/sellers/{id}/approval/` | Update seller approval |
| GET | `/admin/products/` | List products for moderation |
| PATCH | `/admin/products/{slug}/moderation/` | Update product publication state |
| PATCH | `/admin/reviews/{id}/moderation/` | Approve or reject a review |
| GET | `/admin/orders/` | List orders |
| PATCH | `/admin/orders/{reference}/status/` | Apply an allowed order-state transition |
| GET | `/admin/contact-messages/` | Read submitted contact messages |
| GET | `/admin/newsletter/` | List newsletter subscribers |

## Contact and newsletter

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/contact/` | Public, throttled | Submit a contact message |
| POST | `/newsletter/` | Public, throttled | Subscribe an email |
| POST | `/newsletter/unsubscribe/` | Public, throttled | Unsubscribe an email |

Email delivery uses Django's console backend in development. Configure SMTP for deployment. Contact and newsletter endpoints are rate-limited.
