import Fastify from "fastify";

const app = Fastify({ logger: true });

app.post("/webhook/paystack", async (request, reply) => {
    console.log("\n========== INCOMING PAYBRIDGE WEBHOOK ==========");

    console.log("headers:", request.headers);
    console.log("Body:", JSON.stringify(request.body, null, 2));

    console.log("\n========== END OF PAYBRIDGE WEBHOOK ==========");

    reply.code(200).send({
        received: true,
        message: "Webhook received successfully",
        timestamp: new Date().toISOString(),
        headers: request.headers,
        body: request.body,
    });
})

app.listen({ port: 4001, host: "0.0.0.0" }).then((address) => {
    console.log("Webhook receiver is running at ", address);
})