# syntax=docker/dockerfile:1
FROM node:22-slim AS base

WORKDIR /app
RUN npm install -g pnpm@11.23.0
RUN pnpm config set fetch-retries 5 && \
    pnpm config set fetch-retry-maxtimeout 180000 && \
    pnpm config set fetch-timeout 600000

# OpenSSL for Prisma engine
RUN apt-get update -y && apt-get install -y openssl procps && rm -rf /var/lib/apt/lists/*

# --- Dependencies Layer ---
FROM base AS deps
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/ ./packages/
COPY apps/api/package.json ./apps/api/
COPY apps/api/prisma ./apps/api/prisma/

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
RUN pnpm --filter api exec prisma generate

# --- Development Stage (Hot reload & migrations) ---
FROM deps AS dev
WORKDIR /app/apps/api
EXPOSE 4000

# Generate prisma client, run migrations, and launch NestJS dev server
CMD ["sh", "-c", "pnpm exec prisma generate && pnpm exec prisma migrate deploy && pnpm run dev"]

# --- Production Builder ---
FROM deps AS builder
WORKDIR /app
COPY apps/api ./apps/api
RUN pnpm --filter api build

# --- Production Runner ---
FROM base AS runner
WORKDIR /app/apps/api
ENV NODE_ENV=production

COPY --from=deps /app/node_modules /app/node_modules
COPY --from=deps /app/apps/api/node_modules ./node_modules
COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/package.json ./package.json
COPY --from=deps /app/apps/api/prisma ./prisma

EXPOSE 4000
CMD ["sh", "-c", "node dist/main"]
