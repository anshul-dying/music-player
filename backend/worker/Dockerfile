
## ------ STAGE 1: INSTALL ---------
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/worker/package.json ./backend/worker/
COPY backend/db/package.json ./backend/db/
COPY backend/shared/package.json ./backend/shared/
COPY packages/observability/package.json ./packages/observability/

RUN pnpm install --frozen-lockfile --filter @mp/worker...

## --------- STAGE 2: RUN ---------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/backend/worker/node_modules ./backend/worker/node_modules
COPY --from=builder /app/backend/db/node_modules ./backend/db/node_modules
COPY --from=builder /app/backend/shared/node_modules ./backend/shared/node_modules
COPY --from=builder /app/packages/observability/node_modules ./packages/observability/node_modules

COPY backend/worker ./backend/worker
COPY backend/db ./backend/db
COPY backend/shared ./backend/shared
COPY packages/observability ./packages/observability

USER node
CMD ["./backend/worker/node_modules/.bin/tsx", "backend/worker/src/index.ts"]
