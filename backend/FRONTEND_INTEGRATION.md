# Frontend/backend integration status

The React application in `lentech-shop-frontend/` uses the Django REST API in this directory. The frontend API base URL includes the version prefix, for example `http://127.0.0.1:8000/api/v1`.

## Connected customer flows

- Product/category pages load from paginated catalogue endpoints. The client maps decimal strings to display numbers and follows all result pages.
- Guest cart and wishlist state is stored in the browser. After sign-in, guest selections are merged into the authenticated server cart and wishlist.
- Authenticated cart and wishlist changes use the commerce API.
- Registration, login, refresh, logout, profile, saved addresses, and password reset use the accounts API. Reset email links target `FRONTEND_URL`.
- Checkout requires a customer account. The server creates orders, checks stock, recalculates totals and delivery fees, and returns the persisted order for confirmation/history.
- M-Pesa initiation is attempted after order creation. A failed initiation does not undo the order or indicate that the order was paid.
- Contact and newsletter forms submit to the API.
- Seller applications, approved-seller product management/order status, and admin metrics/customer/seller/product/order views use their role-protected API endpoints.

## Current limitations

- Category management and product image upload are not exposed in the seller/admin dashboard UI. Categories can be read but must currently be managed through Django admin.
- The current local API has no published catalogue products (`GET /api/v1/products/` returns an empty list). Create real categories/products through Django admin or the authorized product workflows before the storefront can display inventory.
- Product ratings, images, delivery fees, payment state, seller approvals, and order fulfillment depend on the configured backend data and services.
- Card payments are not supported. The checkout only offers M-Pesa and Cash on Delivery.
- This repository has not been deployed to production. No live domain, database, SMTP, media storage, or Daraja credentials were provided or tested.
- The frontend stores access and refresh JWTs in `sessionStorage`. That is not an HttpOnly-cookie design and remains exposed to same-origin script execution. Review and replace this session strategy before production launch.
- Privacy, returns, delivery, and terms pages contain launch placeholders that require business/legal review.

## Local frontend configuration

Copy the frontend `.env.example` to `.env.local` and set:

```dotenv
VITE_API_URL=http://127.0.0.1:8000/api/v1
```

Production builds fail if `VITE_API_URL` is absent. Set it to the deployed HTTPS API base URL, including `/api/v1`, in the frontend hosting environment. Configure Django `FRONTEND_ORIGINS` to include the exact HTTPS storefront origin and `FRONTEND_URL` to the storefront origin used for password-reset links. The frontend host must rewrite application routes to `index.html`.

## Production setup requirements

1. Deploy Django with PostgreSQL, a unique secret key, `DJANGO_DEBUG=false`, and correct `DJANGO_ALLOWED_HOSTS`.
2. Set `FRONTEND_ORIGINS` and `FRONTEND_URL` to the deployed storefront origin.
3. Configure SMTP before enabling account recovery and support workflows.
4. Configure durable media storage for product/category images.
5. Confirm real catalogue, seller, delivery, returns, and privacy data.
6. Configure Daraja app credentials, shortcode/passkey, a publicly reachable HTTPS callback URL, and a unique callback secret before sandbox tests. Keep secrets outside source control and redact callback query strings in proxy/access logs. The backend verifies successful callbacks using the Daraja STK Query API. Set `MPESA_ENVIRONMENT=production` only when explicitly moving to live Daraja.
7. Deploy the frontend with its HTTPS `VITE_API_URL`, SPA route fallback, and an agreed production-safe authentication storage strategy.

## Validation

Frontend:

```powershell
npm run lint
npm run build
```

Backend:

```powershell
$env:DB_ENGINE = "sqlite"
$env:DJANGO_DEBUG = "true"
$env:DJANGO_SECRET_KEY = "local-test-secret-key-at-least-thirty-two-characters"
python manage.py test
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py spectacular --validate
```

Money is stored/calculated using `Decimal` in the backend. Do not trust client-calculated prices or totals. API lists use standard DRF pagination; frontend `getAllPages` consumes both paginated and unpaginated list responses.
