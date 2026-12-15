import { defineConfig } from "drizzle-kit";

// drizzle-kit does not read .env itself; in CI the variable is set directly.
try {
  process.loadEnvFile();
} catch {}

export default defineConfig({
  dialect: "postgresql",
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
