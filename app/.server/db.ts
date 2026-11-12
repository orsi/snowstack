/**
 * SQLite schema and connection helpers.
 *
 * This is the single database for the whole server — auth and domain
 * features share it:
 *   - users: identity + password hash + token version (for session invalidation)
 *   - refresh_tokens: hashed refresh credentials, so a DB leak does not leak usable tokens
 *   - access_token_revocations: revoked short-lived access token IDs (`jti`)
 *   - password_reset_tokens: single-use reset credentials, stored as SHA-256 hashes
 *   - domains: registrations recorded through this app, tied to the user
 *   - opensrs_registrants: the registrar login generated for a user's first
 *     domain, so later registrations link to the same OpenSRS profile
 *
 * `token_version` is bumped on password reset. Access tokens carry the version
 * at issue time, so bumping it invalidates every outstanding access token for
 * that user without enumerating them.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * The database path is fixed at ./data/app.db on purpose: there is one
 * well-known location and no `DB_PATH` to misconfigure. A regular host
 * persists the file across restarts. Inside a container the writable
 * filesystem is usually ephemeral, so deployments must mount ./data (or
 * /app/data in Docker) as a volume if data should survive container
 * replacement.
 */
export const DB_PATH = path.join(process.cwd(), "data", "app.db");

/**
 * Canonical app schema. Kept in the database module because this is the code
 * that applies it; scripts use the exported database connection rather than
 * maintaining a separate copy.
 */
export const AUTH_SCHEMA = `
  -- Identity table. Emails are stored lowercased by the service. Local debug
  -- fixtures intentionally reuse the same email across several mock accounts,
  -- so this table keeps the email as a normal field instead of forcing a
  -- globally unique address.
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    token_version INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  -- Refresh tokens are stored hashed. revoked_at marks logout/rotation;
  -- replaced_by_token_id records which token superseded this one.
  CREATE TABLE IF NOT EXISTS refresh_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL,
    revoked_at INTEGER,
    replaced_by_token_id TEXT,
    created_at INTEGER NOT NULL
  );

  -- Access token JWTs remain validly signed until expiry; this table is how
  -- logout/revocation wins over an otherwise-valid JWT.
  CREATE TABLE IF NOT EXISTS access_token_revocations (
    jti TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    revoked_at INTEGER NOT NULL
  );

  -- Reset tokens are single-use. used_at makes replay fail even if the token
  -- has not expired yet.
  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL,
    used_at INTEGER,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id
    ON refresh_tokens(user_id);
  CREATE INDEX IF NOT EXISTS idx_access_token_revocations_expires_at
    ON access_token_revocations(expires_at);
  CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id
    ON password_reset_tokens(user_id);

  -- Domains registered through this app, tied to the registering user.
  -- registered_at is unix seconds. expires_at is left as the registrar's
  -- date string and is filled in later via the registrar get-domain call
  -- ("refresh" on the domains page). revoked_at is set when the domain is
  -- revoked, so the row stays visible and marked revoked after the registrar
  -- deletes it.
  CREATE TABLE IF NOT EXISTS domains (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    domain TEXT NOT NULL UNIQUE,
    order_id TEXT,
    registered_at INTEGER NOT NULL,
    expires_at TEXT,
    revoked_at INTEGER,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_domains_user_id ON domains(user_id);

  -- OpenSRS registrant profile per user. The first successful registration
  -- generates a reg_username from the user's email and remembers it here,
  -- together with the domain that owns the OpenSRS profile. Later
  -- registrations reuse the username and send reg_domain so the new domain
  -- joins the same profile. The registrant password is generated per call
  -- only and never stored.
  CREATE TABLE IF NOT EXISTS opensrs_registrants (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    reg_username TEXT NOT NULL UNIQUE,
    reg_domain TEXT,
    created_at INTEGER NOT NULL
  );
`;

/**
 * Lazily initialize the database on first actual use.
 *
 * Importing this module must be free of filesystem side effects so scripts can
 * import schema/constants safely. The connection is created only when a caller
 * needs the database, then reused for the lifetime of the process.
 */
let dbInstance: DatabaseSync | undefined;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  // Ensure the database file's parent directory exists before opening it. This
  // lets a fresh clone work out of the box without a manual mkdir step.
  mkdirSync(path.dirname(DB_PATH), { recursive: true });

  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(AUTH_SCHEMA);

  dbInstance = db;
  return db;
}

/**
 * Unix timestamps keep comparisons simple in SQLite. Because this service
 * controls token creation, all expiry math uses the same clock.
 */
export function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}
