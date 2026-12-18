import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env") });

const requireEnv = (key: string) => {
  const value = process.env[key];
  if (!value) throw new Error(`Missing environment variable: ${key}`);
  return value;
};

export const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  // comma separated, so we can allow both localhost and the vercel domain
  clientUrls: (process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((url) => url.trim()),
  mongoUri: requireEnv("MONGODB_URI"),
  dbName: process.env.DB_NAME || "pixelmart",
    // the Next.js app that runs Better Auth; we fetch its public keys to verify JWTs
  authUrl: requireEnv("BETTER_AUTH_URL"),
  stripeSecretKey: requireEnv("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  supabaseUrl: requireEnv("SUPABASE_URL"),
  supabaseServiceKey: requireEnv("SUPABASE_SERVICE_KEY"),
  supabaseBucket: process.env.SUPABASE_BUCKET || "product-files",
    // optional: without a key the recommender falls back to keyword matching
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
};