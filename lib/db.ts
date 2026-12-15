import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema";

// Reuse one pool across dev hot reloads instead of leaking a pool per reload.
const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };
const client = (globalForDb.pg ??= postgres(process.env.DATABASE_URL!));

export const db = drizzle(client, { schema });
