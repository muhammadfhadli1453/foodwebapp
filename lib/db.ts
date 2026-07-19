import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema";

const globalForDb = globalThis as unknown as {
  queryClient?: ReturnType<typeof postgres>;
};

function createQueryClient() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }

  return postgres(url, { max: 1 });
}

export function getDb() {
  if (!globalForDb.queryClient) {
    globalForDb.queryClient = createQueryClient();
  }

  return drizzle(globalForDb.queryClient, { schema });
}

export function getSeedUserId() {
  const seedUserId = process.env.SEED_USER_ID;
  if (!seedUserId) {
    throw new Error("SEED_USER_ID is not set");
  }
  return seedUserId;
}
