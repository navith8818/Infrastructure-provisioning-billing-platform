# syntax=docker/dockerfile:1
FROM node:22-slim AS base

WORKDIR /app
RUN npm install -g pnpm@11.23.0
RUN pnpm config set fetch-retries 5 && \
    pnpm config set fetch-retry-maxtimeout 180000 && \
    pnpm config set fetch-timeout 600000

# --- Dependencies Layer ---
FROM base AS deps
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/ ./packages/
COPY apps/website/package.json ./apps/website/

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# --- Development Stage ---
FROM deps AS dev
WORKDIR /app/apps/website
ENV PORT=3002
ENV HOSTNAME="0.0.0.0"
EXPOSE 3002

CMD ["pnpm", "exec", "next", "dev", "-H", "0.0.0.0", "-p", "3002"]

# --- Production Builder ---
FROM deps AS builder
WORKDIR /app
COPY apps/website ./apps/website
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter website build

# --- Production Runner ---
FROM base AS runner
WORKDIR /app/apps/website
ENV NODE_ENV=production
ENV PORT=3002
ENV HOSTNAME="0.0.0.0"

COPY --from=deps /app/node_modules /app/node_modules
COPY --from=deps /app/apps/website/node_modules ./node_modules
COPY --from=builder /app/apps/website/.next ./.next
COPY --from=builder /app/apps/website/public ./public
COPY --from=builder /app/apps/website/package.json ./package.json

EXPOSE 3002
CMD ["pnpm", "exec", "next", "start", "-H", "0.0.0.0", "-p", "3002"]
