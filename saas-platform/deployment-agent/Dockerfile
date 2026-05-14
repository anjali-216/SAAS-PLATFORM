# ---- Builder Stage ----
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- Production Stage ----
FROM node:20-alpine AS production

WORKDIR /app

# docker-cli: run docker commands against the host socket (DinD-lite pattern)
# curl: used by tenant container healthchecks in generated compose files
RUN apk add --no-cache docker-cli docker-cli-compose curl

RUN addgroup -g 1001 -S appgroup && adduser -u 1001 -S appuser -G appgroup

# Allow appuser to access the Docker socket.
# GID 137 matches the host docker group in this environment.
# Set DOCKER_SOCKET_GID to override via build-arg if needed.
ARG DOCKER_SOCKET_GID=137
RUN addgroup -g "${DOCKER_SOCKET_GID}" dockerhost 2>/dev/null || true && \
    adduser appuser dockerhost 2>/dev/null || true

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist

RUN chown -R appuser:appgroup /app

# Workspace root — deployment-agent writes instance dirs here at runtime
RUN mkdir -p /opt/saas-instances && chown -R appuser:appgroup /opt/saas-instances

USER appuser

EXPOSE 3200

CMD ["node", "dist/main"]
