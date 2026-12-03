#!/bin/sh
set -e

python manage.py migrate --noinput
python manage.py collectstatic --noinput
exec gunicorn --bind "0.0.0.0:${PORT:-8000}" --timeout 600 --workers 1 wsgi:application
