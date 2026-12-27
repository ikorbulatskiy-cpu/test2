import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const root = path.dirname(fileURLToPath(import.meta.url));
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required to apply the world database migration");
}
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  const migration = await readFile(path.join(root, "../db/migrations/001_initial.sql"), "utf8");
  await pool.query(migration);
  process.stdout.write("World database migration applied.\n");
} finally {
  await pool.end();
}
