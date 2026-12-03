# Lentech-shop API

Django REST Framework API for the Lentech-shop marketplace. This service is located beside `lentech-shop-frontend`; it does not modify or include the React application.

## Requirements

- Python 3.12 or newer
- PostgreSQL for deployment (SQLite is supported for local development and tests)

## Local setup

From this directory, create and activate a virtual environment, then install the pinned dependencies:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

The backend has its own `.venv`; do not reuse or move the frontend's Python environment. For a first-run local setup that creates the backend environment, installs dependencies, migrates SQLite and starts the server, run this from the backend folder:

```powershell
.\run_local.ps1
```

The script uses process-local development settings (`DEBUG=true`, a generated local-only secret and SQLite) when those variables are not already set. It does not write credentials to source files.

For a quick local start, set these values in `.env`:

```dotenv
DJANGO_DEBUG=true
DJANGO_SECRET_KEY=replace-with-a-long-random-local-secret
DB_ENGINE=sqlite
```

Then initialize the database and start Django:

```powershell
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

The API base URL is `http://127.0.0.1:8000/api/v1/`. Interactive OpenAPI documentation is available at `http://127.0.0.1:8000/api/docs/`; the schema is served at `/api/schema/`.

For deployment, configure PostgreSQL, a unique secret key, `DJANGO_DEBUG=false`, allowed hosts, frontend origins, email settings, media storage and payment credentials through environment variables. Never commit `.env` or production credentials.

## Tests and checks

```powershell
$env:DB_ENGINE = "sqlite"
$env:DJANGO_DEBUG = "true"
$env:DJANGO_SECRET_KEY = "local-test-secret-key-at-least-thirty-two-characters"
python manage.py test
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py spectacular --validate
```

## Integration notes

- Prices and totals are calculated by the API using `Decimal`; DRF sends money values as decimal strings.
- Product and order lists use standard DRF pagination (`count`, `next`, `previous`, `results`).
- Customer account, cart, wishlist, checkout, contact, and newsletter interfaces are connected to the API. Cart, wishlist, addresses, orders, and profile endpoints require an authenticated customer token.
- Seller and administrator endpoints enforce server-side roles and approval state. Their connected dashboards cover seller applications, product/order management, customer/seller status, moderation, and metrics; category editing remains in Django admin.
- Card payments are not implemented. Checkout supports M-Pesa and Cash on Delivery only.
- M-Pesa sandbox STK Push uses Daraja OAuth, the process-request and STK-query APIs, and a server-verified callback. Configure the Daraja app credentials, shortcode, passkey, publicly reachable HTTPS callback URL, and a unique `MPESA_CALLBACK_SECRET` in the backend environment before testing. Do not commit credentials; redact callback query strings from proxy/access logs. Production Daraja requires explicitly setting `MPESA_ENVIRONMENT=production`.
- The local catalogue is empty until categories and published products are created. Use Django admin or the authorized product workflows; do not treat frontend demonstration data as inventory.
- The frontend stores JWTs in `sessionStorage`, which must be reviewed before production launch in favor of an agreed production-safe session design.
- See [FRONTEND_INTEGRATION.md](./FRONTEND_INTEGRATION.md) for setup, current limitations, and production requirements.
