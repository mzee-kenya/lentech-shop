from __future__ import annotations

from urllib.parse import parse_qs, unquote, urlsplit

from django.core.exceptions import ImproperlyConfigured


def postgres_database_config(
    database_url: str, sslmode: str | None = None
) -> dict[str, object]:
    parsed = urlsplit(database_url)
    if parsed.scheme not in {"postgres", "postgresql"} or not parsed.hostname:
        raise ImproperlyConfigured(
            "DATABASE_URL must be a PostgreSQL URL with a hostname."
        )

    database_name = unquote(parsed.path.lstrip("/"))
    if not database_name:
        raise ImproperlyConfigured(
            "DATABASE_URL must include a PostgreSQL database name."
        )

    try:
        port = parsed.port or 5432
    except ValueError as exc:
        raise ImproperlyConfigured(
            "DATABASE_URL contains an invalid PostgreSQL port."
        ) from exc

    query = parse_qs(parsed.query)
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": database_name,
        "USER": unquote(parsed.username or ""),
        "PASSWORD": unquote(parsed.password or ""),
        "HOST": parsed.hostname,
        "PORT": str(port),
        "CONN_MAX_AGE": 60,
        "OPTIONS": {
            "sslmode": sslmode or query.get("sslmode", ["require"])[0],
        },
    }
