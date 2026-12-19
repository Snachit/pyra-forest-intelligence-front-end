# syntax=docker/dockerfile:1
#
# PYRA dashboard: production image.
#
# Three stages:
#   deps    → install node_modules from the lockfile (cached until package*.json change)
#   build   → next build with output: "standalone"
#   runtime → only the standalone server, static assets and public/ (no node_modules tree)
#
# The dataset statistics are already generated and committed (src/data/*.json),
# so the image does not need the CSV.
#
# Build:  docker build -t pyra-dashboard .
# Run:    docker run --rm -p 3000:3000 pyra-dashboard   → http://localhost:3000
# With the backend:
#         docker build --build-arg NEXT_PUBLIC_PYRA_API_URL=http://localhost:8000 -t pyra-dashboard .
#         (NEXT_PUBLIC_* values are inlined into the browser bundle at build time,
#          so the URL is the one the *browser* uses to reach the API.)

ARG NODE_VERSION=24-alpine

# ---------- deps ----------
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---------- build ----------
FROM node:${NODE_VERSION} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_PYRA_API_URL=""
ENV NEXT_PUBLIC_PYRA_API_URL=${NEXT_PUBLIC_PYRA_API_URL}
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------- runtime ----------
FROM node:${NODE_VERSION} AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Run as the unprivileged "node" user that ships with the official image.
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/" >/dev/null || exit 1

CMD ["node", "server.js"]
