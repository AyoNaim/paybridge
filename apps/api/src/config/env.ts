import { z } from "zod";
import { config } from "dotenv"

config();

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().default(4000),
    HOST: z.string().default("0.0.0.0"),
    DATABASE_URL: z.string().url(),
    CORS_ORIGINS: z.string().transform((val) => val.split(",")).default("*"),
    PAYSTACK_SECRET_KEY: z.string().min(1),
    FLUTTERWAVE_SECRET_KEY: z.string().min(1),
    FLUTTERWAVE_WEBHOOK_SECRET: z.string().optional(),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.string().url(),
    DASHBOARD_AUTH_SECRET: z.string().min(8),
    API_PUBLIC_URL: z.string().url(),
});

export const env = envSchema.parse(process.env);
