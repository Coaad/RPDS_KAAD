#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# RDPS-KAAD — Google Cloud Run Deployment Script
# Architect: KAAD (King Aksharaditya Deolia)
# Usage:
#   chmod +x deploy/cloud_run_deploy.sh
#   ./deploy/cloud_run_deploy.sh [PROJECT_ID] [REGION]
# ─────────────────────────────────────────────────────────────────────────────

set -euo pipefail

# ── Config ───────────────────────────────────────────────────────────────────
PROJECT_ID="${1:-YOUR_GCP_PROJECT_ID}"
REGION="${2:-us-central1}"
SERVICE_NAME="rdps-kaad-api"
IMAGE_NAME="rdps-kaad-backend"
ARTIFACT_REGISTRY="gcr.io/${PROJECT_ID}/${IMAGE_NAME}"
TAG="$(date +%Y%m%d-%H%M%S)"

echo "═══════════════════════════════════════════════════"
echo "  RDPS-KAAD Cloud Run Deployment"
echo "  Project : ${PROJECT_ID}"
echo "  Region  : ${REGION}"
echo "  Image   : ${ARTIFACT_REGISTRY}:${TAG}"
echo "═══════════════════════════════════════════════════"

# ── 1. Authenticate and set project ──────────────────────────────────────────
gcloud config set project "${PROJECT_ID}"

# ── 2. Enable required APIs ───────────────────────────────────────────────────
echo "[1/5] Enabling Cloud APIs..."
gcloud services enable \
    run.googleapis.com \
    containerregistry.googleapis.com \
    cloudbuild.googleapis.com \
    --quiet

# ── 3. Build & push container image ──────────────────────────────────────────
echo "[2/5] Building container image..."
gcloud builds submit ./backend \
    --tag "${ARTIFACT_REGISTRY}:${TAG}" \
    --timeout=900 \
    --quiet

# Tag as latest
gcloud container images add-tag \
    "${ARTIFACT_REGISTRY}:${TAG}" \
    "${ARTIFACT_REGISTRY}:latest" \
    --quiet

# ── 4. Deploy to Cloud Run ────────────────────────────────────────────────────
echo "[3/5] Deploying to Cloud Run..."
gcloud run deploy "${SERVICE_NAME}" \
    --image "${ARTIFACT_REGISTRY}:${TAG}" \
    --platform managed \
    --region "${REGION}" \
    --allow-unauthenticated \
    --port 8000 \
    --cpu 1 \
    --memory 2Gi \
    --concurrency 80 \
    --max-instances 20 \
    --min-instances 1 \
    --timeout 30 \
    --set-env-vars "PYTHONUNBUFFERED=1" \
    --quiet

# ── 5. Retrieve service URL and health-check ─────────────────────────────────
echo "[4/5] Retrieving service URL..."
SERVICE_URL=$(gcloud run services describe "${SERVICE_NAME}" \
    --platform managed \
    --region "${REGION}" \
    --format "value(status.url)")

echo "[5/5] Health checking ${SERVICE_URL}/api/v1/health ..."
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "${SERVICE_URL}/api/v1/health")

if [ "${HTTP_STATUS}" -eq 200 ]; then
    echo "✅ Deployment successful!"
    echo "   API URL : ${SERVICE_URL}"
    echo "   Docs    : ${SERVICE_URL}/docs"
    echo "   Health  : ${SERVICE_URL}/api/v1/health"
else
    echo "⚠️  Health check returned HTTP ${HTTP_STATUS}. Check Cloud Run logs."
    exit 1
fi
