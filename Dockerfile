# syntax=docker/dockerfile:1
# pyramidal.be: Astro writes the static pages, nginx serves them, unprivileged, on port 8080.
# The image is built by GitHub Actions and pushed to GHCR, never on the Dokploy server
# (see .github/workflows/deploy.yml).

FROM node:24-slim AS build
ENV PNPM_HOME=/pnpm PATH="/pnpm:$PATH" ASTRO_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@10.33.2 --activate
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile
COPY astro.config.mjs tsconfig.json ./
COPY public/ public/
COPY src/ src/
RUN pnpm build

FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/headers.conf /etc/nginx/headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080

# Healthy while nginx answers; otherwise Dokploy restarts the container. Swarm sends no
# traffic to a container until it is healthy, so the first check comes quickly.
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1
