import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
export default async function setup() {
  const connectionString = process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5433/collab_test";
  if (!new URL(connectionString).pathname.endsWith("_test")) throw new Error("Tests wipe the database, so its name must end in _test.");
  const pool = new Pool({ connectionString });
  await pool.query("drop schema public cascade; create schema public; drop schema if exists drizzle cascade");
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  await pool.end();
}
