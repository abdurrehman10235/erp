# Backend Core Service
# Build from the repo root: docker build -f backend/core/Dockerfile .

FROM node:18-alpine AS builder

WORKDIR /app

# Copy monorepo root
COPY package.json package-lock.json ./
COPY backend/core ./backend/core

# Install dependencies
RUN npm install --workspace=@erp/core

# Build
RUN npm run build --workspace=@erp/core

# Runtime
FROM node:18-alpine

WORKDIR /app

COPY --from=builder /app/backend/core/dist ./dist
COPY --from=builder /app/backend/core/package.json ./

RUN npm install --omit=dev

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "dist/server.js"]
