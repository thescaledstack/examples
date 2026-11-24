#!/bin/sh
# Self-signed certificate for local rehearsal only. On a VPS use certbot (Let's Encrypt).
set -e
mkdir -p "$(dirname "$0")/certs"
openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=app.localhost" \
  -addext "subjectAltName=DNS:app.localhost,DNS:call.localhost" \
  -keyout "$(dirname "$0")/certs/privkey.pem" -out "$(dirname "$0")/certs/fullchain.pem" 2>/dev/null
echo "wrote nginx/certs/{fullchain,privkey}.pem"
