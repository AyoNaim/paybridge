# PayBridge

Open-source, TypeScript-first payment integration toolkit providing a unified SDK, durable webhook handling, and transaction visibility for Paystack and Flutterwave.

## Workspace Layout

- `packages/sdk` — Standalone `@paybridge/sdk` npm package (provider adapters, normalised types, error taxonomy, and webhook signature verification/normalisation).
- `apps/api` — Fastify backend, PostgreSQL/Prisma persistence, webhook ingestion, and database-backed retry worker.
- `apps/dashboard` — Next.js developer dashboard for inspecting transactions, webhook events, processing attempts, and replaying failed events.
- `docs/` — Guides, provider documentation, integration examples, and TypeDoc API reference.

## Local Development

1. Copy `.env.example` to `.env` and configure your test credentials.
2. Start PostgreSQL: `docker compose up -d postgres`
3. Install dependencies: `npm install`
4. Run unit tests: `npm run test:unit`
