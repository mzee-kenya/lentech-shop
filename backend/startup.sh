#!/bin/bash
APP_DIR=$(find /tmp -name manage.py | head -1 | xargs dirname)
export PYTHONPATH=$APP_DIR:$PYTHONPATH
cd $APP_DIR
python manage.py migrate --noinput
python manage.py collectstatic --noinput
python manage.py createsuperuser --noinput
gunicorn --bind=0.0.0.0:8000 --timeout 600 --workers 1 wsgi:application