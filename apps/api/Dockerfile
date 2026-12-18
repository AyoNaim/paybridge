FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/sdk/package.json packages/sdk/
COPY apps/api/package.json apps/api/

RUN npm ci --workspace=@paybridge/sdk --workspace=@paybridge/api --include-workspace-root

COPY packages/sdk packages/sdk
COPY apps/api apps/api

RUN npm run build --workspace=@paybridge/sdk \
  && npx prisma generate --schema=apps/api/prisma/schema.prisma \
  && npm run build --workspace=@paybridge/api

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/sdk/package.json ./packages/sdk/
COPY --from=builder /app/packages/sdk/dist ./packages/sdk/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma

EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
