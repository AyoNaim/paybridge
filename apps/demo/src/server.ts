import Fastify from "fastify";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { env } from "./lib/env.js";
import { paymentRoutes } from "./routes/payments.js";
import { webhookRoutes } from "./routes/webhooks.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "..", "public");

export async function createServer() {
  const fastify = Fastify({ logger: true });

  // Serve static demo interface (no extra dependency)
  fastify.get("/", async (_request, reply) => {
    const html = await readFile(path.join(publicDir, "index.html"), "utf-8");
    return reply.type("text/html").send(html);
  });

  await fastify.register(paymentRoutes);
  await fastify.register(webhookRoutes);

  fastify.get("/health", async () => ({ status: "ok" }));

  return fastify;
}

export async function startServer() {
  const fastify = await createServer();

  try {
    const address = await fastify.listen({ port: env.PORT, host: "0.0.0.0" });
    fastify.log.info(`Demo merchant app running at ${address}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

startServer();
