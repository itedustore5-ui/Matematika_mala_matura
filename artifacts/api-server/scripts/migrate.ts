/**
 * Примењује SQL миграције из `lib/db/migrations/` редом по називу.
 *
 * Нема табеле са историјом примењених миграција зато што су све писане
 * идемпотентно (IF NOT EXISTS): поновно покретање не мења ништа. Табела са
 * историјом би овде само отварала могућност да се разиђе са стварним стањем
 * базе, а корист би била никаква.
 */
// Мора стајати пре увоза `@workspace/db`: тај модул при учитавању тражи
// DATABASE_URL и баца грешку ако га нема.
import "../src/lib/load-env";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DB_SCHEMA, pool } from "@workspace/db";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(here, "../../../lib/db/migrations");

const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

if (files.length === 0) {
  console.log("Нема миграција.");
  process.exit(0);
}

// Миграције су писане без назива шеме. У сопственој шеми (дељен Supabase пројекат)
// иду у једној трансакцији: `SET LOCAL` тада важи за сваку наредбу и кроз pooler, а
// грешка не оставља пола табела у туђој бази.
const ownSchema = DB_SCHEMA !== "public";

const client = await pool.connect();
try {
  if (ownSchema) {
    await client.query("BEGIN");
    await client.query(`CREATE SCHEMA IF NOT EXISTS "${DB_SCHEMA}"`);
    await client.query(`SET LOCAL search_path TO "${DB_SCHEMA}"`);
  }
  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    await client.query(sql);
    console.log(`Примењено: ${file}${ownSchema ? ` (шема ${DB_SCHEMA})` : ""}`);
  }
  if (ownSchema) await client.query("COMMIT");
} catch (error) {
  if (ownSchema) await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}

console.log("Све миграције су примењене.");
