FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* tsconfig.base.json ./
COPY apps/dashboard/package.json apps/dashboard/

RUN npm ci --workspace=@paybridge/dashboard --include-workspace-root

COPY apps/dashboard apps/dashboard

RUN npm run build --workspace=@paybridge/dashboard

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/dashboard/package.json ./apps/dashboard/
COPY --from=builder /app/apps/dashboard/.next ./apps/dashboard/.next

EXPOSE 3000
CMD ["npm", "run", "start", "--workspace=@paybridge/dashboard"]
