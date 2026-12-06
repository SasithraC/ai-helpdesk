#!/bin/bash
# =============================================================================
# AI Helpdesk -> Azure, using only free-tier services
#
#   Frontend + Backend : Azure Container Apps (consumption plan, scales to zero,
#                        covered by the monthly free grant)
#   Docker images      : GitHub Container Registry (ghcr.io, free) - built by
#                        .github/workflows/deploy-azure.yml on every push
#   Database           : SQLite inside the backend container (default, free;
#                        demo data is re-seeded whenever the app restarts)
#                        or USE_POSTGRES=1 for PostgreSQL Flexible Server B1ms
#                        (free-trial subscriptions are often refused this SKU)
#   LLM / Vector DB    : Groq + Pinecone (already external, free tiers)
#
# Before running:
#   1. az login
#   2. Push to GitHub once so the images exist (they must be public on ghcr.io)
#   3. Only with USE_POSTGRES=1: export PG_PASSWORD='...' (upper, lower, number, symbol)
#
# Usage (Git Bash, from the repo root):
#   bash azure-deploy.sh [resource-group] [location]
#   bash azure-deploy.sh rg-ai-helpdesk southeastasia
# =============================================================================

set -euo pipefail
export MSYS_NO_PATHCONV=1   # stop Git Bash from rewriting /subscriptions/... paths

# ------------ CONFIGURATION ---------------------------------------------------
RESOURCE_GROUP="${1:-rg-ai-helpdesk}"
LOCATION="${2:-southeastasia}"
USE_POSTGRES="${USE_POSTGRES:-0}"
GITHUB_OWNER="${GITHUB_OWNER:-sasithrac}"          # lowercase GitHub user/org
CAE_NAME="cae-helpdesk"                             # Container Apps environment
BACKEND_APP="helpdesk-backend"
FRONTEND_APP="helpdesk-frontend"
PG_SERVER="pg-helpdesk-$(head /dev/urandom | tr -dc 'a-z0-9' | head -c 6)"
PG_ADMIN="helpdeskadmin"
PG_DB="helpdesk_db"
if [ "$USE_POSTGRES" = 1 ]; then
  PG_PASSWORD="${PG_PASSWORD:?Set PG_PASSWORD first, e.g. export PG_PASSWORD='MyStr0ng#Pass'}"
fi
JWT_SECRET="${JWT_SECRET:-$(openssl rand -hex 32)}"

BACKEND_IMAGE="ghcr.io/${GITHUB_OWNER}/ai-helpdesk-backend:latest"
FRONTEND_IMAGE="ghcr.io/${GITHUB_OWNER}/ai-helpdesk-frontend:latest"

# AI / Pinecone keys: taken from backend/.env unless already exported
if [ -f backend/.env ]; then
  while IFS='=' read -r key value; do
    key="${key//$'\r'/}"; value="${value//$'\r'/}"
    case "$key" in
      AI_API_KEY|AI_MODEL|PINECONE_API_KEY|PINECONE_INDEX_NAME)
        if [ -z "${!key:-}" ]; then export "$key=$value"; fi ;;
    esac
  done < <(grep -E '^[A-Z_]+=' backend/.env)
fi
AI_API_KEY="${AI_API_KEY:?AI_API_KEY missing (backend/.env)}"
PINECONE_API_KEY="${PINECONE_API_KEY:?PINECONE_API_KEY missing (backend/.env)}"
AI_MODEL="${AI_MODEL:-openai/gpt-oss-120b}"
PINECONE_INDEX_NAME="${PINECONE_INDEX_NAME:-it-helpdesk-runbooks}"
# -----------------------------------------------------------------------------

# az on Windows prints \r\n; strip it from values we capture
azv() { az "$@" | tr -d '\r'; }

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  AI Helpdesk -> Azure (free tier)  |  $RESOURCE_GROUP  |  $LOCATION"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# 0. Pre-flight: logged in, and images are public on ghcr.io
SUBSCRIPTION=$(azv account show --query name -o tsv) || { echo "Run 'az login' first."; exit 1; }
echo "Subscription: $SUBSCRIPTION"

check_image_public() {
  local repo="$1" token
  token=$(curl -s "https://ghcr.io/token?scope=repository:${GITHUB_OWNER}/${repo}:pull" | sed -E 's/.*"token":"([^"]+)".*/\1/')
  curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $token" \
    -H "Accept: application/vnd.oci.image.index.v1+json,application/vnd.docker.distribution.manifest.v2+json" \
    "https://ghcr.io/v2/${GITHUB_OWNER}/${repo}/manifests/latest"
}
for repo in ai-helpdesk-backend ai-helpdesk-frontend; do
  if [ "$(check_image_public $repo)" != "200" ]; then
    echo "ERROR: ghcr.io/${GITHUB_OWNER}/${repo} is missing or private."
    echo "       Push to main (GitHub Actions builds it), then set the package to Public."
    exit 1
  fi
done
echo "Images on ghcr.io are public ✔"

# 1. Providers + CLI extension (one-time per subscription)
echo "[1/6] Registering resource providers..."
az extension add --name containerapp --upgrade --only-show-errors
PROVIDERS="Microsoft.App"
[ "$USE_POSTGRES" = 1 ] && PROVIDERS="$PROVIDERS Microsoft.DBforPostgreSQL"
for ns in $PROVIDERS; do
  az provider register --namespace "$ns" --wait
done

# 2. Resource group
echo "[2/6] Resource group: $RESOURCE_GROUP"
az group create --name "$RESOURCE_GROUP" --location "$LOCATION" -o none

# 3. Database
if [ "$USE_POSTGRES" != 1 ]; then
  echo "[3/6] Database: SQLite inside the backend container"
  DATABASE_URL="sqlite:///./helpdesk.db"
  PG_HOST="(SQLite in container)"
else
echo "[3/6] PostgreSQL server: $PG_SERVER (takes ~5-10 min)"
az postgres flexible-server create \
  --resource-group "$RESOURCE_GROUP" \
  --name "$PG_SERVER" \
  --location "$LOCATION" \
  --admin-user "$PG_ADMIN" \
  --admin-password "$PG_PASSWORD" \
  --tier Burstable --sku-name Standard_B1ms \
  --storage-size 32 --version 16 \
  --public-access 0.0.0.0 \
  --yes -o none

az postgres flexible-server db create \
  --resource-group "$RESOURCE_GROUP" \
  --server-name "$PG_SERVER" \
  --database-name "$PG_DB" -o none

PG_HOST=$(azv postgres flexible-server show -g "$RESOURCE_GROUP" -n "$PG_SERVER" --query fullyQualifiedDomainName -o tsv)
PG_PASSWORD_URL=$(python -c "import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1], safe=''))" "$PG_PASSWORD")
DATABASE_URL="postgresql://${PG_ADMIN}:${PG_PASSWORD_URL}@${PG_HOST}:5432/${PG_DB}?sslmode=require"
fi

# 4. Container Apps environment (no Log Analytics = no log ingestion cost)
echo "[4/6] Container Apps environment: $CAE_NAME"
az containerapp env create \
  --resource-group "$RESOURCE_GROUP" \
  --name "$CAE_NAME" \
  --location "$LOCATION" \
  --logs-destination none -o none

DOMAIN=$(azv containerapp env show -g "$RESOURCE_GROUP" -n "$CAE_NAME" --query properties.defaultDomain -o tsv)
BACKEND_URL="https://${BACKEND_APP}.${DOMAIN}"
FRONTEND_URL="https://${FRONTEND_APP}.${DOMAIN}"

# 5. Backend (seeds the database on start, see backend/Dockerfile)
echo "[5/6] Backend app: $BACKEND_URL"
az containerapp create \
  --resource-group "$RESOURCE_GROUP" \
  --name "$BACKEND_APP" \
  --environment "$CAE_NAME" \
  --image "$BACKEND_IMAGE" \
  --target-port 8000 --ingress external \
  --cpu 0.5 --memory 1.0Gi \
  --min-replicas 0 --max-replicas 1 \
  --secrets "database-url=$DATABASE_URL" "jwt-secret=$JWT_SECRET" \
            "ai-api-key=$AI_API_KEY" "pinecone-api-key=$PINECONE_API_KEY" \
  --env-vars "DATABASE_URL=secretref:database-url" "JWT_SECRET_KEY=secretref:jwt-secret" \
             "AI_API_KEY=secretref:ai-api-key" "PINECONE_API_KEY=secretref:pinecone-api-key" \
             "AI_MODEL=$AI_MODEL" "PINECONE_INDEX_NAME=$PINECONE_INDEX_NAME" \
             "CORS_ORIGINS=$FRONTEND_URL" \
  -o none

# 6. Frontend (proxies /api/v1/* to BACKEND_URL at runtime)
echo "[6/6] Frontend app: $FRONTEND_URL"
az containerapp create \
  --resource-group "$RESOURCE_GROUP" \
  --name "$FRONTEND_APP" \
  --environment "$CAE_NAME" \
  --image "$FRONTEND_IMAGE" \
  --target-port 3000 --ingress external \
  --cpu 0.25 --memory 0.5Gi \
  --min-replicas 0 --max-replicas 1 \
  --env-vars "BACKEND_URL=$BACKEND_URL" \
  -o none

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅  Deployment complete"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  🌐 Frontend : $FRONTEND_URL"
echo "  🔧 Backend  : $BACKEND_URL/docs"
echo "  🗄️  Database : $PG_HOST"
echo ""
echo "  First request after idle takes ~30-60 s (apps scale to zero to stay free)."
echo "  Login: kavitha.m@company.com / Password123!"
echo ""
echo "  Optional - auto-deploy on every git push:"
echo "    az ad sp create-for-rbac --name gh-ai-helpdesk --role contributor \\"
echo "      --scopes /subscriptions/\$(az account show --query id -o tsv)/resourceGroups/$RESOURCE_GROUP --json-auth"
echo "    -> paste the JSON as GitHub secret AZURE_CREDENTIALS"
echo "    -> add GitHub variable AZURE_RESOURCE_GROUP = $RESOURCE_GROUP"
echo ""
[ "$USE_POSTGRES" = 1 ] && echo "  Pause the database when not using it:  az postgres flexible-server stop -g $RESOURCE_GROUP -n $PG_SERVER"
echo "  Delete everything:                      az group delete -n $RESOURCE_GROUP --yes"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
