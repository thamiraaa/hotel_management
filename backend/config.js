import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../.env") });

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1),
  DNS_SERVERS: z.string().default(""),
  TENANT_ID: z.string().trim().min(1).max(100).default("hotelease"),
  JWT_SECRET: z.string().min(32),
  FRONTEND_ORIGINS: z.string().default("http://localhost:5173"),
  COOKIE_SECURE: z.enum(["true", "false"]).default("false"),
  COOKIE_SAME_SITE: z.enum(["strict", "lax", "none"]).default("lax"),
  COOKIE_DOMAIN: z.string().optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  AI_PROVIDER: z.enum(["", "openai", "gemini"]).default(""),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  AI_BASE_URL: z.preprocess((value) => value === "" ? undefined : value, z.string().url()
    .refine((value) => {
      const endpoint = new URL(value);
      return endpoint.protocol === "https:" && endpoint.hostname === "api.openai.com"
        && !endpoint.username && !endpoint.password && !endpoint.port;
    }, "AI_BASE_URL must use the official OpenAI HTTPS endpoint").optional()),
  HOTEL_DESTINATION: z.string().trim().min(2).max(150).default("Aurelia House, Bengaluru"),
  HOTEL_ADDRESS: z.string().trim().min(2).max(300).default("Bengaluru, Karnataka, India"),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  MONGODB_VECTOR_INDEX: z.string().default("hotel_knowledge_vector"),
  VECTOR_DIMENSIONS: z.coerce.number().int().positive().default(1536),
  EMBEDDING_PROVIDER: z.enum(["", "openai", "gemini"]).default(""),
  EMBEDDING_MODEL: z.string().optional(),
  EMBEDDING_API_KEY: z.string().optional(),
  PINECONE_API_KEY: z.string().optional(),
  PINECONE_INDEX_HOST: z.preprocess((value) => value === "" ? undefined : value, z.string().url()
    .refine((value) => {
      const endpoint = new URL(value);
      return endpoint.protocol === "https:" && endpoint.hostname.endsWith(".pinecone.io")
        && !endpoint.username && !endpoint.password && !endpoint.port;
    }, "PINECONE_INDEX_HOST must be an official HTTPS *.pinecone.io endpoint").optional()),
  PINECONE_NAMESPACE: z.string().trim().max(100).optional(),
});

const parsed = schema.superRefine((values, context) => {
  if (values.COOKIE_SAME_SITE === "none" && values.COOKIE_SECURE !== "true") {
    context.addIssue({ code: "custom", path: ["COOKIE_SECURE"], message: "Must be true when SameSite is none" });
  }
  if (values.NODE_ENV === "production" && values.COOKIE_SECURE !== "true") {
    context.addIssue({ code: "custom", path: ["COOKIE_SECURE"], message: "Must be true in production" });
  }
}).safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
}

export const config = {
  ...parsed.data,
  DNS_SERVERS: parsed.data.DNS_SERVERS.split(",").map((server) => server.trim()).filter(Boolean),
  FRONTEND_ORIGINS: parsed.data.FRONTEND_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean),
  COOKIE_SECURE: parsed.data.COOKIE_SECURE === "true",
};
