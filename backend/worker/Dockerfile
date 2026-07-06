# Worker Service
# Build from the repo root: docker build -f backend/worker/Dockerfile .

FROM node:18-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/worker ./backend/worker
COPY backend/core ./backend/core

RUN npm install --workspace=@erp/worker

RUN npm run build --workspace=@erp/worker

# Runtime
FROM node:18-alpine

WORKDIR /app

COPY --from=builder /app/backend/worker/dist ./dist
COPY --from=builder /app/backend/worker/package.json ./

RUN npm install --omit=dev

ENV NODE_ENV=production

CMD ["node", "dist/worker/src/index.js"]
