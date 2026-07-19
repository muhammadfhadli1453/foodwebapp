import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

config({ path: ".env.local", override: true });

const SEED_USER_ID = "00000000-0000-4000-8000-000000000001";
const SEED_USER_NAME = "Test User";

async function seed() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }

  const client = postgres(url, { max: 1 });
  const db = drizzle(client, { schema });

  const existing = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, SEED_USER_ID))
    .limit(1);

  if (existing.length === 0) {
    await db.insert(schema.users).values({
      id: SEED_USER_ID,
      name: SEED_USER_NAME,
    });
    console.log(`Created seed user: ${SEED_USER_ID}`);
  } else {
    console.log(`Seed user already exists: ${SEED_USER_ID}`);
  }

  console.log(`Set SEED_USER_ID=${SEED_USER_ID} in your .env.local`);
  await client.end();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
