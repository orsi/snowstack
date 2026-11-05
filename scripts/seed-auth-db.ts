/**
 * Seed the local auth database with deterministic mock data.
 *
 * Destructive: clears the four auth tables first, then inserts 25 mock rows
 * into each table. Refuses to run when common production environment markers
 * are set. See DEBUG_SEED.md for credentials and testing notes.
 */
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { authConfig } from "../app/.server/auth/config.ts";
import { getDb, nowSeconds } from "../app/.server/auth/db.ts";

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
    console.error(`[db:seed] Refusing to run because ${name}=production.`);
    process.exit(1);
  }
}

const db = getDb();

function clearAuthTables() {
  // Children first: refresh/reset rows reference users.
  db.exec("DELETE FROM password_reset_tokens;");
  db.exec("DELETE FROM access_token_revocations;");
  db.exec("DELETE FROM refresh_tokens;");
  db.exec("DELETE FROM users;");
}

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

const USER_COUNT = 25;
const DAY_SECONDS = 24 * 60 * 60;
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const pad = (value: number) => String(value).padStart(3, "0");

console.log(`[db:seed] Seeding mock data in ${authConfig.dbPath}`);
console.log("[db:seed] Existing auth rows will be replaced.");

db.exec("BEGIN IMMEDIATE");
try {
  clearAuthTables();

  const users = Array.from({ length: USER_COUNT }, (_, zeroBasedIndex) => {
    const index = zeroBasedIndex + 1;
    const pad2 = String(index).padStart(2, "0");
    const suffix = pad(index);

    return {
      id: `debug-user-${suffix}`,
      name: `Debug User ${pad2}`,
      email: `debug${pad2}@example.test`,
      password: `Debug-Pass-${pad2}!`,
      tokenVersion: index % 7 === 0 ? 2 : 0,
      createdAt: nowSeconds() - index * DAY_SECONDS,
    };
  });

  const insertUser = db.prepare(`
    INSERT INTO users
      (id, name, email, password_hash, token_version, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const user of users) {
    insertUser.run(
      user.id,
      user.name,
      user.email,
      bcrypt.hashSync(user.password, 12),
      user.tokenVersion,
      user.createdAt,
    );
  }

  const insertRefreshToken = db.prepare(`
    INSERT INTO refresh_tokens
      (id, user_id, token_hash, expires_at, revoked_at, replaced_by_token_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertAccessRevocation = db.prepare(`
    INSERT INTO access_token_revocations
      (jti, user_id, expires_at, revoked_at)
    VALUES (?, ?, ?, ?)
  `);

  const insertResetToken = db.prepare(`
    INSERT INTO password_reset_tokens
      (id, user_id, token_hash, expires_at, used_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const current = nowSeconds();

  for (let index = 1; index <= USER_COUNT; index += 1) {
    const suffix = pad(index);
    const user = users[index - 1];

    // Refresh rows: one per user, with a mix of active/revoked/expired states
    // so debugging can exercise all lookup paths.
    const isRevoked = index % 5 === 0;
    const isExpired = index % 8 === 0;
    insertRefreshToken.run(
      `debug-refresh-${suffix}`,
      user.id,
      hash(`debug-refresh-token-${suffix}-${user.email}`),
      current + (isExpired ? -DAY_SECONDS : 30 * DAY_SECONDS),
      isRevoked ? current - DAY_SECONDS : null,
      isRevoked ? `debug-refresh-${pad(index + 1)}` : null,
      current - index * 60,
    );

    // Access revocations: includes already-expired JTIs (harmless) and active
    // JTIs that introspection must reject.
    const accessExpired = index % 6 === 0;
    insertAccessRevocation.run(
      `debug-access-jti-${suffix}`,
      user.id,
      current + (accessExpired ? -60 : 15 * 60),
      current - index,
    );

    // Reset rows: mix of active, already-used, and expired tokens. Raw values
    // are deterministic so the reset flow can be tested from DEBUG_SEED.md.
    const resetState = index % 5;
    const usedAt = resetState === 0 ? current - DAY_SECONDS : null;
    const expiresAt =
      resetState === 1 ? current - DAY_SECONDS : current + 30 * 60;
    insertResetToken.run(
      `debug-reset-${suffix}`,
      user.id,
      hash(`debug-reset-token-${suffix}-${user.email}`),
      expiresAt,
      usedAt,
      current - index * 120,
    );
  }

  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  db.close();
  console.error(
    `[db:seed] ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}

console.log(`[db:seed] Done. ${JSON.stringify(tableCounts())}`);
console.log("[db:seed] Mock credentials are documented in DEBUG_SEED.md");
db.close();
