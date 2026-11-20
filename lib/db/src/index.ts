import fs from "node:fs";
import path from "node:path";
import tls from "node:tls";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL must be set. Did you forget to provision a database?");
}

// Upravljani Postgres (Supabase, Render, Neon…) traži TLS, a lokalni obično
// nema.
const isLocalHost = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(connectionString);

/**
 * Dodatni CA sertifikat. Supabase potpisuje sertifikate sopstvenim root CA koji
 * Node ne poznaje, pa veza inače puca na „self-signed certificate in
 * certificate chain“.
 *
 * Supabase-ov root CA je javan i stoji u repou (`lib/db/certs/`), pa se koristi
 * sam od sebe — ništa se ne podešava. Redosled traženja:
 *   1. `DATABASE_CA_CERT` — sadržaj PEM-a (podržava i `\n` umesto novih redova)
 *   2. `DATABASE_CA_CERT_PATH` — putanja do fajla (npr. Render Secret File)
 *   3. sertifikat iz repozitorijuma
 */
const BUNDLED_CA = "lib/db/certs/supabase-prod-ca-2021.crt";

function readFirstExisting(paths: string[]): string | undefined {
  for (const candidate of paths) {
    // Server se pokreće iz korena repoa, a skripte iz artifacts/api-server.
    for (const base of [process.cwd(), path.resolve(process.cwd(), "..", "..")]) {
      const resolved = path.isAbsolute(candidate) ? candidate : path.resolve(base, candidate);
      if (fs.existsSync(resolved)) return fs.readFileSync(resolved, "utf8");
    }
  }
  return undefined;
}

function caCertificate(): string | undefined {
  const inline = process.env.DATABASE_CA_CERT?.trim();
  if (inline) return inline.includes("\\n") ? inline.replace(/\\n/g, "\n") : inline;

  const configured = process.env.DATABASE_CA_CERT_PATH?.trim();
  return readFirstExisting(configured ? [configured, BUNDLED_CA] : [BUNDLED_CA]);
}

// Krajnja opcija ako CA sertifikat nije pri ruci: veza ostaje šifrovana, ali se
// druga strana ne proverava — što otvara vrata MITM napadu. Radije podesiti CA.
const skipVerify = process.env.DATABASE_SSL_NO_VERIFY === "true";
const ca = caCertificate();

// Node zamenjuje ceo trust store kada mu se preda `ca`, pa se uz Supabase CA
// dodaju i sistemski koreni — inače bi baza sa običnim javnim sertifikatom
// (Render Postgres, Neon) prestala da radi.
const ssl = isLocalHost
  ? undefined
  : {
      ...(ca ? { ca: [...tls.rootCertificates, ca] } : {}),
      rejectUnauthorized: !skipVerify,
    };

export const pool = new Pool({
  connectionString,
  ...(ssl ? { ssl } : {}),
  // Supabase pooler ima ograničen broj veza po projektu.
  max: Number(process.env.DATABASE_POOL_MAX ?? 10),
});

export const db = drizzle(pool, { schema });

export * from "./schema";
