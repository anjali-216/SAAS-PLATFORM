# saas-demo

## Structure

```
saas-demo/
├── products/          # Multi-vendor marketplace (active development)
│   ├── gateway-service/       # API gateway — routes all traffic, validates JWT
│   ├── user-service/          # Auth, registration, user profiles
│   ├── marketplace-service/   # Product listings, categories, inventory
│   ├── order-service/         # Cart, orders, checkout
│   ├── frontend-web/          # React + Vite SPA (nginx in prod)
│   └── docker-compose.yml     # Full stack — one command to run
│
└── saas-platform/     # SaaS control-plane (reserved — future work)
```

## products/ — Quick Start

```bash
cd products
docker compose -p mktplace up -d --build
```

| Service            | URL                          |
|--------------------|------------------------------|
| Frontend           | http://localhost:5000         |
| API Gateway        | http://localhost:4000         |
| Swagger (users)    | http://localhost:4001/api/docs |
| Swagger (catalog)  | http://localhost:4002/api/docs |
| Swagger (orders)   | http://localhost:4003/api/docs |

## products/ — Architecture

```
Browser → nginx (5000)
             ├─ /          → React SPA (static)
             └─ /api/*     → gateway (4000)
                               ├─ /auth, /users  → user-service   (4001)
                               ├─ /products       → marketplace-service (4002)
                               ├─ /categories     → marketplace-service (4002)
                               └─ /cart, /orders  → order-service  (4003)
```

## Roles

| Role   | Can do                                                   | Cannot do             |
|--------|----------------------------------------------------------|-----------------------|
| USER   | Browse, create listings, buy from others, manage own listings | Buy own listings |
| ADMIN  | Moderate listings, manage categories, monitor orders     | Place orders, buy     |

## saas-platform/ — Future

Reserved for the SaaS control-plane: plan management, tenant provisioning, version approval, deployment dispatch. Not yet implemented.
