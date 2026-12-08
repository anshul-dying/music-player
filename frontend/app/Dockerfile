## ---------- STAGE 1: BUILD --------------
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/app/package.json ./frontend/app/
COPY frontend/extension/package.json ./frontend/extension/
COPY backend/shared/package.json ./backend/shared/
COPY packages/dying/package.json ./packages/dying/
COPY packages/observability/package.json ./packages/observability/
COPY packages/player-core/package.json ./packages/player-core/

RUN pnpm install --frozen-lockfile --filter @mp/web... --filter @mp/extension...

COPY frontend/app ./frontend/app
COPY frontend/extension ./frontend/extension
COPY backend/shared ./backend/shared
COPY packages/dying ./packages/dying
COPY packages/observability ./packages/observability
COPY packages/player-core ./packages/player-core

ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ARG NEXT_PUBLIC_OAUTH_PROVIDERS=google
ARG NEXT_PUBLIC_EDGE_STREAM_PROXY_URL=
ARG BACKEND_URL=http://api:4000
ARG VITE_APP_ORIGINS=http://localhost:3000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_OAUTH_PROVIDERS=$NEXT_PUBLIC_OAUTH_PROVIDERS
ENV NEXT_PUBLIC_EDGE_STREAM_PROXY_URL=$NEXT_PUBLIC_EDGE_STREAM_PROXY_URL
ENV BACKEND_URL=$BACKEND_URL
ENV VITE_APP_ORIGINS=$VITE_APP_ORIGINS

RUN pnpm package:ext && pnpm --filter @mp/web build

## ---------- STAGE 2: RUN --------------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=builder --chown=node:node /app/frontend/app/.next/standalone ./
COPY --from=builder --chown=node:node /app/frontend/app/.next/static ./frontend/app/.next/static
COPY --from=builder --chown=node:node /app/frontend/app/public ./frontend/app/public

EXPOSE 3000
USER node
CMD ["node", "frontend/app/server.js"]