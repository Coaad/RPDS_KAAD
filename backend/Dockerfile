# ─── Stage 1: Builder ────────────────────────────────────────────────────────
FROM python:3.11-slim AS builder

WORKDIR /build

# Install build deps
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip \
 && pip install --no-cache-dir --prefix=/install -r requirements.txt

# Install PyTorch CPU-only (separate index URL)
RUN pip install --no-cache-dir --prefix=/install \
    torch>=2.1.0 --index-url https://download.pytorch.org/whl/cpu

# ─── Stage 2: Runtime ────────────────────────────────────────────────────────
FROM python:3.11-slim AS runtime

LABEL maintainer="KAAD (King Aksharaditya Deolia)"
LABEL description="RPDS – KAAD Cyber Intelligence Core"

# Non-root user for security
RUN groupadd -r appuser && useradd -r -g appuser appuser

WORKDIR /app

# Copy installed packages from builder
COPY --from=builder /install /usr/local

# Copy application code
COPY . .

# Create required runtime directories and set permissions
RUN mkdir -p /app/backend/data/feedback /app/backend/logs \
 && chown -R appuser:appuser /app

USER appuser

EXPOSE 8000

# Health check so Cloud Run / Docker Compose know the service is up
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/api/v1/health')"

# Uvicorn: single worker per container (scale horizontally via Cloud Run)
CMD ["uvicorn", "main:app", \
     "--host", "0.0.0.0", \
     "--port", "8000", \
     "--workers", "1", \
     "--loop", "uvloop", \
     "--http", "httptools", \
     "--log-level", "warning", \
     "--no-access-log"]
