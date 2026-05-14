# MarketPlace — Products Monorepo

A production-grade OLX/Amazon-style marketplace platform built with microservices.

## Architecture

```
                           ┌─────────────────┐
                           │  frontend-web   │  :5000
                           │  React + Vite   │
                           └────────┬────────┘
                                    │ HTTP
                           ┌────────▼────────┐
                           │ gateway-service │  :3000
                           │  NestJS proxy   │
                           └──┬──────┬───┬───┘
                              │      │   │
              ┌───────────────┘      │   └─────────────┐
              │                      │                 │
    ┌─────────▼──────┐   ┌──────────▼──────┐  ┌───────▼────────┐
    │  user-service  │   │marketplace-svc  │  │ order-service  │
    │   NestJS :3001 │   │  NestJS :3002   │  │  NestJS :3003  │
    └────────┬───────┘   └────────┬────────┘  └───────┬────────┘
             │                    │                    │
             └────────────────────┴────────────────────┘
                                  │
                         ┌────────▼────────┐
                         │     MySQL       │  :3306
                         │  3 databases    │
                         └─────────────────┘
```

## Services

| Service | Port | Database | Responsibility |
|---------|------|----------|----------------|
| gateway-service | 3000 | — | API Gateway, request routing |
| user-service | 3001 | user_service_db | Auth, JWT, user profiles |
| marketplace-service | 3002 | marketplace_db | Products, categories, inventory |
| order-service | 3003 | order_service_db | Cart, orders, checkout |
| frontend-web | 5000 (80 in container) | — | React SPA |

## Quick Start

### With Docker Compose (recommended)

```bash
cd saas-demo/products/

# Build and start everything
docker compose up -d

# Check logs
docker compose logs -f

# Stop
docker compose down
```

Services will be available at:
- **Frontend**: http://localhost:5000
- **Gateway API**: http://localhost:3000
- **Swagger (user-service)**: http://localhost:3001/api/docs
- **Swagger (marketplace-service)**: http://localhost:3002/api/docs
- **Swagger (order-service)**: http://localhost:3003/api/docs

### Local Development (without Docker)

Prerequisites: Node.js 20+, MySQL 8.x

```bash
# 1. Create databases
mysql -u root -p -e "
  CREATE DATABASE user_service_db;
  CREATE DATABASE marketplace_db;
  CREATE DATABASE order_service_db;
"

# 2. Start each service in a separate terminal
cd user-service && npm install && npm run start:dev
cd marketplace-service && npm install && npm run start:dev
cd order-service && npm install && npm run start:dev
cd gateway-service && npm install && npm run start:dev
cd frontend-web && npm install && npm run dev
```

## API Routes (via Gateway at :3000)

```
POST   /api/auth/register        Register new user
POST   /api/auth/login           Login
POST   /api/auth/refresh         Refresh JWT
POST   /api/auth/logout          Logout

GET    /api/users/me             Get own profile
PATCH  /api/users/me             Update profile

GET    /api/products             List products (search, filter, paginate)
GET    /api/products/:id         Get product
POST   /api/products             Create product (auth required)
PATCH  /api/products/:id         Update product (auth required)
DELETE /api/products/:id         Delete product (auth required)

GET    /api/categories           List categories
POST   /api/categories           Create category (auth required)

GET    /api/cart                 Get cart
POST   /api/cart/items           Add to cart
PATCH  /api/cart/items/:id       Update cart item
DELETE /api/cart/items/:id       Remove cart item

POST   /api/orders               Place order
GET    /api/orders               Order history
GET    /api/orders/:id           Order detail
PATCH  /api/orders/:id/status    Update order status
```

## Environment Variables

Each service has its own `.env` and `.env.example`. The key shared variable is `JWT_SECRET` — it must be the **same value** across all backend services so tokens issued by user-service are accepted by marketplace-service and order-service.

## SaaS Integration Notes

This products system is designed to be later deployed by the `saas-platform/` control plane:

- Each service has a `Dockerfile` — images are pushed to Docker Hub via GitHub Actions
- Each service reads all config from `process.env` — zero hardcoded values
- Each service exposes `GET /health` — used by the deployment agent for health checks
- Tables are auto-created on startup via `CREATE TABLE IF NOT EXISTS` — no migration runner needed
- The JWT secret is shared across services using the deployment-agent's per-instance formula

## GitHub Actions CI/CD

Each service has its own GitHub repository. Add `.github/workflows/docker-publish.yml` to each:

```yaml
name: Build & Push Docker Image
on:
  push:
    tags: ['v*']
env:
  IMAGE_NAME: yourusername/service-name
jobs:
  build-and-push:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Extract tag
        id: version
        run: echo "TAG=${GITHUB_REF#refs/tags/}" >> $GITHUB_OUTPUT
      - uses: docker/login-action@v3
        with:
          username: ${{ secrets.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}
      - uses: docker/setup-buildx-action@v3
      - uses: docker/build-push-action@v5
        with:
          context: .
          push: true
          tags: |
            ${{ env.IMAGE_NAME }}:${{ steps.version.outputs.TAG }}
            ${{ env.IMAGE_NAME }}:latest
```
