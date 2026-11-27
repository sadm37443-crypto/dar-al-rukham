#!/usr/bin/env bash
# Build command for Render / Railway / any PaaS
set -o errexit
pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate --noinput
