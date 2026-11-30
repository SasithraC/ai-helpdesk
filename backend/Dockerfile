# ---- Build stage ----
FROM python:3.11-slim AS builder

WORKDIR /app

# Install system deps for psycopg2
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# ---- Runtime stage ----
FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends libpq5 \
    && rm -rf /var/lib/apt/lists/*

# Copy installed packages from builder
COPY --from=builder /usr/local/lib/python3.11/site-packages /usr/local/lib/python3.11/site-packages
COPY --from=builder /usr/local/bin /usr/local/bin

# Copy application source
COPY . .

EXPOSE 8000

# Azure App Service sets PORT env var – honour it
# Seed demo users/tickets/runbooks (idempotent), then start the API
CMD ["sh", "-c", "python seed.py || echo \"WARNING: seeding failed\"; exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]

