/**
 * Authentication service.
 *
 * This file contains the business logic: creating identities, logging in,
 * issuing/rotating/revoking tokens, and password reset. HTTP routes and React
 * Router actions call these functions; they should not contain security rules.
 *
 * Session model:
 *   1. Signup/login creates a refresh token row (hash only) + an access JWT.
 *   2. Access JWTs are short-lived and verified on every protected request.
 *   3. POST /api/auth/refresh rotates the refresh token and reissues both.
 *   4. Logout revokes the current access JTI and refresh row.
 *   5. Password reset bumps users.token_version, invalidating all sessions.
 */
import { randomUUID } from "node:crypto";
import { getDb, nowSeconds } from "./db";
import { authConfig } from "./config";
import { AuthError, assertAuth } from "./errors";
import { sendPasswordResetEmail } from "./email";
import { hashPassword, validatePassword, verifyPassword } from "./password";
import { clientIp, enforceRateLimit } from "./rate-limit";
import {
  createAccessToken,
  createRefreshToken,
  randomToken,
  sha256,
  verifyToken,
} from "./tokens";
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  parseCookies,
  type PublicUser,
} from "./http";

/**
 * Tokens are returned separately from the user so HTTP layers decide whether
 * to send them as cookies (this app) or as JSON (another same-origin service).
 */
export type SessionTokens = {
  accessToken: string;
  refreshToken: string;
};

/**
 * Internal row shapes mirror the SQLite schema. They are never returned to the
 * client; `publicUserFromRow` is the only projection allowed to leave the server.
 */
type UserRow = {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  token_version: number;
  created_at: number;
};

type RefreshTokenRow = {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: number;
  revoked_at: number | null;
  replaced_by_token_id: string | null;
  created_at: number;
};

type ResetTokenRow = {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: number;
  used_at: number | null;
  created_at: number;
};

// ---------------------------------------------------------------------------
// Input normalization and validation
// ---------------------------------------------------------------------------

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: unknown): string {
  assertAuth(typeof email === "string", 400, "Email is required");
  const normalized = email.trim().toLowerCase();
  assertAuth(
    normalized.length <= 254 && EMAIL_PATTERN.test(normalized),
    400,
    "Enter a valid email address",
  );
  return normalized;
}

function validateName(name: unknown): string {
  assertAuth(typeof name === "string", 400, "Name is required");
  const normalized = name.trim().replace(/\s+/g, " ");
  assertAuth(
    normalized.length >= 1 && normalized.length <= 100,
    400,
    "Name must be between 1 and 100 characters",
  );
  return normalized;
}

function publicUserFromRow(row: UserRow): PublicUser {
  return { id: row.id, name: row.name, email: row.email };
}

function findUserByEmail(email: string): UserRow | undefined {
  return getDb()
    .prepare(
      "SELECT * FROM users WHERE email = ? ORDER BY created_at DESC, id DESC LIMIT 1",
    )
    .get(email) as UserRow | undefined;
}

function findUserById(id: string): UserRow | undefined {
  return getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as
    UserRow | undefined;
}

/**
 * Delete expired records opportunistically. This is not a background worker;
 * it amortizes cleanup into normal auth traffic and prevents unbounded growth.
 */
function cleanupExpired() {
  const now = nowSeconds();
  getDb()
    .prepare("DELETE FROM access_token_revocations WHERE expires_at <= ?")
    .run(now);
  getDb()
    .prepare("DELETE FROM refresh_tokens WHERE expires_at <= ?")
    .run(now - 24 * 60 * 60);
  getDb()
    .prepare("DELETE FROM password_reset_tokens WHERE expires_at <= ?")
    .run(now - 24 * 60 * 60);
}

/**
 * Create a session pair after login/signup/refresh. Only the refresh token's
 * hash is persisted; its raw JWT is returned to the caller for the cookie.
 */
function createSessionPair(user: UserRow): SessionTokens {
  const access = createAccessToken(user.id, user.token_version);
  const refresh = createRefreshToken(user.id, user.token_version);
  const now = nowSeconds();

  getDb()
    .prepare(
      `INSERT INTO refresh_tokens
      (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    )
    .run(refresh.jti, user.id, sha256(refresh.token), refresh.expiresAt, now);

  return { accessToken: access.token, refreshToken: refresh.token };
}

// ---------------------------------------------------------------------------
// Registration and login
// ---------------------------------------------------------------------------

/**
 * Public registration flow.
 *
 * Passwords are hashed before any database write. The unique email constraint
 * is the final race-safe check; the explicit pre-check is not used because it
 * would be skipped anyway, so the catch handles the race honestly.
 */
export async function signup(
  input: Record<string, unknown>,
  ip: string,
): Promise<{ user: PublicUser; session: SessionTokens }> {
  enforceRateLimit("signup", ip, 10, 60 * 60);
  cleanupExpired();

  const name = validateName(input.name);
  const email = normalizeEmail(input.email);
  const password = validatePassword(input.password);
  const now = nowSeconds();
  const passwordHash = await hashPassword(password);
  const id = randomUUID();

  try {
    getDb()
      .prepare(
        `INSERT INTO users
        (id, name, email, password_hash, token_version, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(id, name, email, passwordHash, 0, now);
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint")) {
      throw new AuthError(409, "An account with that email already exists");
    }
    throw error;
  }

  const user: UserRow = {
    id,
    name,
    email,
    password_hash: passwordHash,
    token_version: 0,
    created_at: now,
  };

  return {
    user: publicUserFromRow(user),
    session: createSessionPair(user),
  };
}

/**
 * Verify the password without revealing whether the email exists.
 *
 * The dummy hash keeps the response time close to a real comparison when the
 * account is missing. The generic error message avoids account enumeration.
 */
export async function login(
  input: Record<string, unknown>,
  ip: string,
): Promise<{ user: PublicUser; session: SessionTokens }> {
  const email = normalizeEmail(input.email);
  enforceRateLimit("login", `${ip}:${email}`, 5, 15 * 60);
  cleanupExpired();

  const password = typeof input.password === "string" ? input.password : "";
  const user = findUserByEmail(email);

  // Always compare against a valid-looking hash to reduce timing differences.
  const hash =
    user?.password_hash ??
    "$2a$12$LJ3m4y3Y0VFGfF8hGmBdReQOkfZtI6kQBxLYKc8m4Z6lP0qQ6bXfW";
  const valid = await verifyPassword(password, hash);

  assertAuth(user && valid, 401, "Invalid email or password");
  return { user: publicUserFromRow(user), session: createSessionPair(user) };
}

// ---------------------------------------------------------------------------
// Token introspection and session lookup
// ---------------------------------------------------------------------------

/**
 * "What does this access token prove?" for other services.
 *
 * Returns the user only if the JWT signature/type/expiry is valid, the JTI was
 * not revoked, and the user's token version still matches the JWT's `tv` claim.
 * Invalid credentials produce `null`, not an exception, so introspection is safe
 * to call on every authenticated request.
 */
export function introspectAccessToken(token: string): PublicUser | null {
  try {
    const payload = verifyToken(token, "access");
    const revoked = getDb()
      .prepare("SELECT 1 FROM access_token_revocations WHERE jti = ?")
      .get(payload.jti);
    if (revoked) return null;

    const user = findUserById(payload.sub);
    if (!user || user.token_version !== payload.tv) return null;
    return publicUserFromRow(user);
  } catch {
    return null;
  }
}

export function getSessionUser(request: Request): PublicUser | null {
  const token = parseCookies(request)[ACCESS_COOKIE_NAME];
  return token ? introspectAccessToken(token) : null;
}

// ---------------------------------------------------------------------------
// Refresh rotation and revocation
// ---------------------------------------------------------------------------

/**
 * Rotate a refresh session.
 *
 * The refresh JWT must match its stored hash and be unrevoked. Rotation is
 * atomic: the old token is invalidated and replaced by a new pair in the same
 * transaction, so a replayed old token cannot silently succeed after use.
 */
export function refreshSession(request: Request): {
  user: PublicUser;
  session: SessionTokens;
} {
  cleanupExpired();
  const refreshToken = parseCookies(request)[REFRESH_COOKIE_NAME];
  assertAuth(refreshToken, 401, "Refresh token is required");

  const payload = verifyToken(refreshToken, "refresh");
  const tokenHash = sha256(refreshToken);
  const row = getDb()
    .prepare("SELECT * FROM refresh_tokens WHERE id = ?")
    .get(payload.jti) as RefreshTokenRow | undefined;

  assertAuth(
    row &&
      row.user_id === payload.sub &&
      row.token_hash === tokenHash &&
      row.revoked_at === null &&
      row.expires_at > nowSeconds(),
    401,
    "Refresh token is invalid or expired",
  );

  const user = findUserById(payload.sub);
  assertAuth(
    user && user.token_version === payload.tv,
    401,
    "Session is no longer valid",
  );

  const access = createAccessToken(user.id, user.token_version);
  const replacement = createRefreshToken(user.id, user.token_version);
  const now = nowSeconds();

  getDb().exec("BEGIN IMMEDIATE");
  try {
    const rotated = getDb()
      .prepare(
        `UPDATE refresh_tokens
           SET revoked_at = ?, replaced_by_token_id = ?
         WHERE id = ? AND revoked_at IS NULL`,
      )
      .run(now, replacement.jti, row.id);
    assertAuth(rotated.changes === 1, 401, "Refresh token is invalid");

    getDb()
      .prepare(
        `INSERT INTO refresh_tokens
        (id, user_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        replacement.jti,
        user.id,
        sha256(replacement.token),
        replacement.expiresAt,
        now,
      );
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    if (error instanceof AuthError) throw error;
    throw new AuthError(500, "Unable to refresh session");
  }

  return {
    user: publicUserFromRow(user),
    session: { accessToken: access.token, refreshToken: replacement.token },
  };
}

/**
 * Invalidate the current session as far as this request allows.
 *
 * The access JTI is revoked for the remainder of its short lifetime; the
 * refresh row is marked revoked so it cannot mint new access tokens. Invalid
 * cookies are ignored—logout should still clear browser state.
 */
export function logout(request: Request): void {
  const cookies = parseCookies(request);
  const now = nowSeconds();

  const accessToken = cookies[ACCESS_COOKIE_NAME];
  if (accessToken) {
    try {
      const payload = verifyToken(accessToken, "access");
      getDb()
        .prepare(
          `INSERT INTO access_token_revocations
          (jti, user_id, expires_at, revoked_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(jti) DO NOTHING`,
        )
        .run(
          payload.jti,
          payload.sub,
          now + authConfig.accessTokenSeconds,
          now,
        );
    } catch {
      // Expired or invalid access tokens simply disappear with the cookie.
    }
  }

  const refreshToken = cookies[REFRESH_COOKIE_NAME];
  if (refreshToken) {
    try {
      const payload = verifyToken(refreshToken, "refresh");
      getDb()
        .prepare(
          `UPDATE refresh_tokens
           SET revoked_at = COALESCE(revoked_at, ?)
         WHERE id = ? AND token_hash = ?`,
        )
        .run(now, payload.jti, sha256(refreshToken));
    } catch {
      // Invalid refresh tokens are ignored; cookies are still cleared.
    }
  }

  cleanupExpired();
}

// ---------------------------------------------------------------------------
// Password reset
// ---------------------------------------------------------------------------

/**
 * Start a reset without revealing whether the account exists.
 *
 * If the email matches a user, a random token is created and only its hash is
 * stored. The reset URL is sent to the future email service; in development it
 * is also returned/logged for local testing.
 */
export async function requestPasswordReset(
  input: Record<string, unknown>,
  ip: string,
  origin: string,
): Promise<{ devResetUrl?: string }> {
  const email = normalizeEmail(input.email);
  enforceRateLimit("password-reset", `${ip}:${email}`, 5, 15 * 60);
  cleanupExpired();

  const user = findUserByEmail(email);
  if (!user) return {};

  const rawToken = randomToken();
  const now = nowSeconds();
  const resetUrl = `${origin}/password-reset/${rawToken}`;

  getDb()
    .prepare(
      `INSERT INTO password_reset_tokens
      (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      randomUUID(),
      user.id,
      sha256(rawToken),
      now + authConfig.resetTokenSeconds,
      now,
    );

  await sendPasswordResetEmail({ to: user.email, resetUrl });
  return authConfig.allowDevResetLinks ? { devResetUrl: resetUrl } : {};
}

/**
 * Complete a reset using the token from the emailed link.
 *
 * The token row must be unused and unexpired. On success the password changes,
 * the token is consumed, the user's token version is bumped, and all refresh
 * tokens are revoked—so every existing session is terminated atomically.
 */
export async function confirmPasswordReset(
  token: string,
  password: unknown,
  ip: string,
): Promise<void> {
  enforceRateLimit("password-reset-confirm", ip, 10, 15 * 60);
  cleanupExpired();

  const validPassword = validatePassword(password);
  assertAuth(
    typeof token === "string" && token.length > 20 && token.length < 256,
    400,
    "Invalid or expired reset link",
  );

  const now = nowSeconds();
  const row = getDb()
    .prepare("SELECT * FROM password_reset_tokens WHERE token_hash = ?")
    .get(sha256(token)) as ResetTokenRow | undefined;

  assertAuth(
    row && row.used_at === null && row.expires_at > now,
    400,
    "Invalid or expired reset link",
  );

  const passwordHash = await hashPassword(validPassword);

  getDb().exec("BEGIN IMMEDIATE");
  try {
    const used = getDb()
      .prepare(
        `UPDATE password_reset_tokens
           SET used_at = ?
         WHERE id = ? AND used_at IS NULL`,
      )
      .run(now, row.id);
    assertAuth(used.changes === 1, 400, "Invalid or expired reset link");

    getDb()
      .prepare(
        `UPDATE users
         SET password_hash = ?, token_version = token_version + 1
       WHERE id = ?`,
      )
      .run(passwordHash, row.user_id);
    getDb()
      .prepare(
        `UPDATE refresh_tokens
         SET revoked_at = COALESCE(revoked_at, ?)
       WHERE user_id = ?`,
      )
      .run(now, row.user_id);
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    if (error instanceof AuthError) throw error;
    throw error;
  }
}
