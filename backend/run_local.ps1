$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$python = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
if (-not (Test-Path -LiteralPath $python)) {
    $launcher = Get-Command py -ErrorAction SilentlyContinue
    if ($launcher) {
        & $launcher.Source -3 -m venv .venv
    } else {
        & python -m venv .venv
    }
    if ($LASTEXITCODE -ne 0) {
        throw "Could not create the backend virtual environment."
    }

    & $python -m pip install -r requirements.txt
    if ($LASTEXITCODE -ne 0) {
        throw "Could not install backend requirements."
    }
}

& $python -c "import django, rest_framework, corsheaders, django_filters, drf_spectacular, cloudinary, rest_framework_simplejwt, PIL, dotenv, requests, psycopg"
if ($LASTEXITCODE -ne 0) {
    & $python -m pip install -r requirements.txt
    if ($LASTEXITCODE -ne 0) {
        throw "Could not install backend requirements."
    }
}

if (-not $env:DJANGO_DEBUG) {
    $env:DJANGO_DEBUG = "true"
}
if (-not $env:DJANGO_SECRET_KEY) {
    $env:DJANGO_SECRET_KEY = (& $python -c "import secrets; print(secrets.token_urlsafe(48))").Trim()
}
if (-not $env:DB_ENGINE) {
    $env:DB_ENGINE = "sqlite"
}

& $python manage.py migrate --noinput
if ($LASTEXITCODE -ne 0) {
    throw "Database migration failed; the backend was not started."
}

& $python manage.py runserver 127.0.0.1:8000
