#!/bin/bash
# =============================================================================
# Azure AI Helpdesk — One-Shot Deploy Script
# Usage: bash azure-deploy.sh <resource-group> <location>
# Example: bash azure-deploy.sh rg-ai-helpdesk eastus
# =============================================================================

set -euo pipefail

# ------------ CONFIGURATION (edit these) -------------------------------------
RESOURCE_GROUP="${1:-rg-ai-helpdesk}"
LOCATION="${2:-eastus}"
ACR_NAME="acrhelpdesk$(head /dev/urandom | tr -dc 'a-z0-9' | head -c 6)"
PLAN_NAME="plan-helpdesk"
BACKEND_APP="app-helpdesk-backend"
FRONTEND_APP="app-helpdesk-frontend"
PG_SERVER="pg-helpdesk-$(head /dev/urandom | tr -dc 'a-z0-9' | head -c 6)"
PG_ADMIN="helpdeskadmin"
PG_PASSWORD="${PG_PASSWORD:?Set PG_PASSWORD before running, e.g. export PG_PASSWORD=...}"
PG_DB="helpdesk_db"

# AI / Pinecone secrets (set before running OR export as env vars)
AI_API_KEY="${AI_API_KEY:-REPLACE_ME}"
AI_MODEL="${AI_MODEL:-openai/gpt-oss-120b}"
PINECONE_API_KEY="${PINECONE_API_KEY:-REPLACE_ME}"
PINECONE_INDEX="${PINECONE_INDEX:-it-helpdesk-runbooks}"
JWT_SECRET="${JWT_SECRET:-$(openssl rand -hex 32)}"
# -----------------------------------------------------------------------------

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Azure AI IT Helpdesk Deployment"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# 1. Resource Group
echo "[1/8] Creating Resource Group: $RESOURCE_GROUP"
az group create --name "$RESOURCE_GROUP" --location "$LOCATION"

# 2. Azure Container Registry
echo "[2/8] Creating ACR: $ACR_NAME"
az acr create --resource-group "$RESOURCE_GROUP" \
  --name "$ACR_NAME" --sku Basic --admin-enabled true

ACR_LOGIN_SERVER=$(az acr show --name "$ACR_NAME" --query loginServer -o tsv)
ACR_PASSWORD=$(az acr credential show --name "$ACR_NAME" --query "passwords[0].value" -o tsv)

# 3. Azure Database for PostgreSQL Flexible Server
echo "[3/8] Creating PostgreSQL server: $PG_SERVER"
az postgres flexible-server create \
  --resource-group "$RESOURCE_GROUP" \
  --name "$PG_SERVER" \
  --location "$LOCATION" \
  --admin-user "$PG_ADMIN" \
  --admin-password "$PG_PASSWORD" \
  --sku-name Standard_B1ms \
  --tier Burstable \
  --storage-size 32 \
  --version 16 \
  --yes

az postgres flexible-server db create \
  --resource-group "$RESOURCE_GROUP" \
  --server-name "$PG_SERVER" \
  --database-name "$PG_DB"

# Allow Azure services to connect
az postgres flexible-server firewall-rule create \
  --resource-group "$RESOURCE_GROUP" \
  --name "$PG_SERVER" \
  --rule-name AllowAzureServices \
  --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0

PG_HOST=$(az postgres flexible-server show \
  --resource-group "$RESOURCE_GROUP" --name "$PG_SERVER" \
  --query fullyQualifiedDomainName -o tsv)

DATABASE_URL="postgresql://${PG_ADMIN}:${PG_PASSWORD}@${PG_HOST}:5432/${PG_DB}?sslmode=require"

# 4. App Service Plan (Linux)
echo "[4/8] Creating App Service Plan: $PLAN_NAME"
az appservice plan create \
  --resource-group "$RESOURCE_GROUP" \
  --name "$PLAN_NAME" \
  --is-linux \
  --sku B2

# 5. Build & Push Backend image
echo "[5/8] Building & pushing backend image..."
az acr build \
  --registry "$ACR_NAME" \
  --image "helpdesk-backend:latest" \
  ./backend

# 6. Deploy Backend App Service
echo "[6/8] Creating backend App Service: $BACKEND_APP"
az webapp create \
  --resource-group "$RESOURCE_GROUP" \
  --plan "$PLAN_NAME" \
  --name "$BACKEND_APP" \
  --deployment-container-image-name "${ACR_LOGIN_SERVER}/helpdesk-backend:latest"

az webapp config appsettings set \
  --resource-group "$RESOURCE_GROUP" \
  --name "$BACKEND_APP" \
  --settings \
    DATABASE_URL="$DATABASE_URL" \
    JWT_SECRET_KEY="$JWT_SECRET" \
    AI_API_KEY="$AI_API_KEY" \
    AI_MODEL="$AI_MODEL" \
    PINECONE_API_KEY="$PINECONE_API_KEY" \
    PINECONE_INDEX_NAME="$PINECONE_INDEX" \
    CORS_ORIGINS="https://${FRONTEND_APP}.azurewebsites.net" \
    PORT="8000" \
    WEBSITES_PORT="8000"

az webapp config container set \
  --resource-group "$RESOURCE_GROUP" \
  --name "$BACKEND_APP" \
  --docker-registry-server-url "https://${ACR_LOGIN_SERVER}" \
  --docker-registry-server-user "$ACR_NAME" \
  --docker-registry-server-password "$ACR_PASSWORD"

BACKEND_URL="https://${BACKEND_APP}.azurewebsites.net"

# 7. Build & Push Frontend image
echo "[7/8] Building & pushing frontend image..."
az acr build \
  --registry "$ACR_NAME" \
  --image "helpdesk-frontend:latest" \
  --build-arg "NEXT_PUBLIC_API_URL=${BACKEND_URL}" \
  ./frontend

az webapp create \
  --resource-group "$RESOURCE_GROUP" \
  --plan "$PLAN_NAME" \
  --name "$FRONTEND_APP" \
  --deployment-container-image-name "${ACR_LOGIN_SERVER}/helpdesk-frontend:latest"

az webapp config appsettings set \
  --resource-group "$RESOURCE_GROUP" \
  --name "$FRONTEND_APP" \
  --settings \
    NEXT_PUBLIC_API_URL="$BACKEND_URL" \
    PORT="3000" \
    WEBSITES_PORT="3000"

az webapp config container set \
  --resource-group "$RESOURCE_GROUP" \
  --name "$FRONTEND_APP" \
  --docker-registry-server-url "https://${ACR_LOGIN_SERVER}" \
  --docker-registry-server-user "$ACR_NAME" \
  --docker-registry-server-password "$ACR_PASSWORD"

# 8. Summary
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅  Deployment Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  🌐 Frontend   : https://${FRONTEND_APP}.azurewebsites.net"
echo "  🔧 Backend API : ${BACKEND_URL}"
echo "  📖 Swagger     : ${BACKEND_URL}/docs"
echo "  🗄️  Database   : $PG_HOST"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

