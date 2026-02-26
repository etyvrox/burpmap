#!/bin/bash
set -e

# Ensure data directory exists
mkdir -p /data

echo "Starting BurpMap..."

# Start uvicorn API server in background
cd /app/backend
uvicorn main:app --host 127.0.0.1 --port 8000 --workers 1 &
UVICORN_PID=$!

echo "API server started (PID: $UVICORN_PID)"

# Start nginx in foreground
exec nginx -g 'daemon off;'
