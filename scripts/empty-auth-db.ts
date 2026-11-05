/**
 * Empty the local auth database.
 *
 * Deletes every row from the auth tables while preserving the schema. Refuses
 * to run when common production environment markers are set. This is the
 * non-destructive counterpart to deleting ./data/auth.db: it keeps tables and
 * indexes available for the next seed or development login.
 */
export {};

import { authConfig } from "../app/.server/auth/config.ts";
import { getDb } from "../app/.server/auth/db.ts";

const PRODUCTION_ENV_VARS = [
  "NODE_ENV",
  "APP_ENV",
  "DEPLOYMENT_ENV",
  "VERCEL_ENV",
  "RAILWAY_ENVIRONMENT",
  "FLY_ENV",
] as const;

for (const name of PRODUCTION_ENV_VARS) {
  if (process.env[name]?.toLowerCase() === "production") {
    console.error(`[db:empty] Refusing to run because ${name}=production.`);
    process.exit(1);
  }
}

const db = getDb();

function tableCounts() {
  const count = (table: string) => {
    const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as {
      count: number;
    };
    return Number(row.count);
  };

  return {
    users: count("users"),
    refresh_tokens: count("refresh_tokens"),
    access_token_revocations: count("access_token_revocations"),
    password_reset_tokens: count("password_reset_tokens"),
  };
}

const before = tableCounts();
console.log(`[db:empty] Emptying ${authConfig.dbPath}`);
console.log(`[db:empty] Before: ${JSON.stringify(before)}`);

db.exec("BEGIN IMMEDIATE");
try {
  // Children first: refresh/reset rows reference users.
  db.exec("DELETE FROM password_reset_tokens;");
  db.exec("DELETE FROM access_token_revocations;");
  db.exec("DELETE FROM refresh_tokens;");
  db.exec("DELETE FROM users;");
  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  db.close();
  console.error(
    `[db:empty] ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}

console.log(`[db:empty] After: ${JSON.stringify(tableCounts())}`);
db.close();
