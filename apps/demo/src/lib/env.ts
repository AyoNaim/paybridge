import { config } from "dotenv";
import { z } from "zod";

config();

const envSchema = z.object({
  PAYBRIDGE_API_URL: z.string().url().default("http://localhost:4000"),
  PAYBRIDGE_API_TOKEN: z.string().min(8),
  PORT: z.coerce.number().default(3001),
  PAYSTACK_SECRET_KEY: z.string().min(1),
  FLUTTERWAVE_SECRET_KEY: z.string().min(1),
  FLUTTERWAVE_WEBHOOK_SECRET_HASH: z.string().optional(),
});

export const env = envSchema.parse(process.env);
