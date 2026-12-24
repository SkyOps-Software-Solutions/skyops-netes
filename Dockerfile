# ==============================================================================
# SkyOps Cloud SaaS Control Plane - Production Multi-Stage Container Image
# ==============================================================================

# ------------------------------------------------------------------------------
# Stage 1: Build Application and Frontend Bundles
# ------------------------------------------------------------------------------
FROM node:22-alpine AS builder

WORKDIR /app

# Install standard build prerequisites
RUN apk add --no-cache python3 make g++

# Copy package manifests first to leverage Docker layer caching
COPY package*.json ./

# Install all dependencies for compilation
RUN npm ci

# Copy application source files
COPY . .

# Build Vite frontend and bundled Node.js server
RUN npm run build

# ------------------------------------------------------------------------------
# Stage 2: Production Minimal Runtime Environment (Cloud Run)
# ------------------------------------------------------------------------------
FROM node:22-alpine AS runner

LABEL maintainer="SkyOps Platform Team <security@skyops.io>"
LABEL org.opencontainers.image.title="SkyOps Cloud Control Plane"
LABEL org.opencontainers.image.description="Cloud-native Kubernetes Incident Management & FinOps SaaS Platform"
LABEL org.opencontainers.image.vendor="SkyOps"

# Install tini for reliable PID 1 signal forwarding and curl for container healthchecks
RUN apk add --no-cache curl tini

# Create an unprivileged system user and group (UID/GID 10001)
RUN addgroup -g 10001 -S skyops && \
    adduser -u 10001 -S skyops -G skyops

WORKDIR /app

# Copy package manifests and install runtime production-only dependencies
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && \
    npm cache clean --force

# Copy pre-built frontend distribution and compiled server
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public

RUN chown -R skyops:skyops /app

# Run as unprivileged user
USER skyops:skyops

# Production Environment Variables (Cloud Run injects PORT, Firebase & GCS config)
ENV NODE_ENV=production \
    PORT=3000 \
    PERSISTENCE_PROVIDER=firestore

# Expose internal web & API port
EXPOSE 3000

# Container healthcheck monitoring liveness probe endpoint
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -f http://127.0.0.1:${PORT}/health/live || exit 1

# Launch with tini init system to handle SIGTERM/SIGINT gracefully
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/server.cjs"]
