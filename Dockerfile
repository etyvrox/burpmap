# ─── Stage 1: Build React frontend ──────────────────────────────────────────
FROM node:20-alpine AS frontend-builder

WORKDIR /build
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm install --frozen-lockfile 2>/dev/null || npm install

COPY frontend/ ./
RUN npm run build
# Output goes to /build/../static (see vite.config.js outDir: '../static')
# which resolves to /static relative to the project root

# ─── Stage 2: Final runtime image ────────────────────────────────────────────
FROM python:3.11-slim

# Install nginx
RUN apt-get update \
    && apt-get install -y --no-install-recommends nginx \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Python dependencies
COPY backend/requirements.txt ./backend/
RUN pip install --no-cache-dir -r backend/requirements.txt

# Backend source
COPY backend/ ./backend/

# Built frontend static files (from stage 1)
# vite builds to ../static relative to frontend dir = /build/../static = /static
COPY --from=frontend-builder /static ./static

# Nginx config
COPY nginx.conf /etc/nginx/nginx.conf

# Startup script
COPY start.sh /start.sh
RUN chmod +x /start.sh

# Data directory for SQLite persistence
VOLUME ["/data"]

# Single port exposed
EXPOSE 8080

CMD ["/start.sh"]
