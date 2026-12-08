
## ------ STAGE 1: INSTALL ---------
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/api/package.json ./backend/api/
COPY backend/db/package.json ./backend/db/
COPY backend/shared/package.json ./backend/shared/
COPY packages/observability/package.json ./packages/observability/

RUN pnpm install --frozen-lockfile --filter @mp/api...

## --------- STAGE 2: RUN ---------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/backend/api/node_modules ./backend/api/node_modules
COPY --from=builder /app/backend/db/node_modules ./backend/db/node_modules
COPY --from=builder /app/backend/shared/node_modules ./backend/shared/node_modules
COPY --from=builder /app/packages/observability/node_modules ./packages/observability/node_modules

COPY backend/api ./backend/api
COPY backend/db ./backend/db
COPY backend/shared ./backend/shared
COPY packages/observability ./packages/observability

EXPOSE 4000
USER node
CMD ["./backend/api/node_modules/.bin/tsx", "backend/api/src/server.ts"]
