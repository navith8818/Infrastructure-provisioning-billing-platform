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
COPY apps/customer-portal/package.json ./apps/customer-portal/

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# --- Development Stage ---
FROM deps AS dev
WORKDIR /app/apps/customer-portal
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
EXPOSE 3000

CMD ["pnpm", "exec", "next", "dev", "-H", "0.0.0.0", "-p", "3000"]

# --- Production Builder ---
FROM deps AS builder
WORKDIR /app
COPY apps/customer-portal ./apps/customer-portal
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter customer-portal build

# --- Production Runner ---
FROM base AS runner
WORKDIR /app/apps/customer-portal
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

COPY --from=deps /app/node_modules /app/node_modules
COPY --from=deps /app/apps/customer-portal/node_modules ./node_modules
COPY --from=builder /app/apps/customer-portal/.next ./.next
COPY --from=builder /app/apps/customer-portal/public ./public
COPY --from=builder /app/apps/customer-portal/package.json ./package.json

EXPOSE 3000
CMD ["pnpm", "exec", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
