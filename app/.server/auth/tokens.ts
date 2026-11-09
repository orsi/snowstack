/**
 * JWT creation and verification.
 *
 * This service issues two token types:
 *   - access: short-lived, sent on every authenticated request
 *   - refresh: longer-lived, used only at /api/auth/refresh to rotate a session
 *
 * `tv` stores the user's token version at issue time; introspection compares it
 * to the database so a password reset can invalidate every outstanding access
 * token without a per-token list. `jti` identifies each token for revocation.
 */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import {
  ACCESS_TOKEN_SECONDS,
  JWT_AUDIENCE,
  JWT_ISSUER,
  REFRESH_TOKEN_SECONDS,
  getJwtSecret,
} from "./config";
import { AuthError, assertAuth } from "./errors";

export type TokenType = "access" | "refresh";

export type AuthTokenPayload = {
  sub: string;
  jti: string;
  tv: number;
  type: TokenType;
};

export type IssuedToken = {
  token: string;
  jti: string;
  expiresAt: number;
};

/**
 * Hash a bearer token before storing it. The database keeps proofs of tokens,
 * never the tokens themselves, so a database leak does not leak sessions or
 * password reset links.
 */
export function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Generate a URL-safe 256-bit token for password reset links. The raw value is
 * sent to the user; only its hash is persisted.
 */
export function randomToken() {
  return randomBytes(32).toString("base64url");
}

function signToken(
  userId: string,
  tokenVersion: number,
  type: TokenType,
): IssuedToken {
  // `jti` is the token's unique id; revoking it blocks this exact JWT.
  const jti = randomUUID();
  const maxAge =
    type === "access" ? ACCESS_TOKEN_SECONDS : REFRESH_TOKEN_SECONDS;
  const now = Math.floor(Date.now() / 1000);

  return {
    jti,
    expiresAt: now + maxAge,
    token: jwt.sign({ tv: tokenVersion, type }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: maxAge,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      jwtid: jti,
      subject: userId,
    }),
  };
}

export function createAccessToken(
  userId: string,
  tokenVersion: number,
): IssuedToken {
  return signToken(userId, tokenVersion, "access");
}

export function createRefreshToken(
  userId: string,
  tokenVersion: number,
): IssuedToken {
  return signToken(userId, tokenVersion, "refresh");
}

export function verifyToken(
  token: string,
  expectedType: TokenType,
): AuthTokenPayload {
  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      // Pin the algorithm so an attacker cannot downgrade to an untrusted one.
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    assertAuth(
      typeof decoded === "object" && decoded !== null,
      401,
      "Invalid token",
    );
    const payload = decoded as jwt.JwtPayload;
    assertAuth(typeof payload.sub === "string", 401, "Invalid token");
    assertAuth(typeof payload.jti === "string", 401, "Invalid token");
    assertAuth(typeof payload.tv === "number", 401, "Invalid token");
    assertAuth(payload.type === expectedType, 401, "Invalid token type");

    return {
      sub: payload.sub,
      jti: payload.jti,
      tv: payload.tv,
      type: payload.type,
    };
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError(401, "Invalid or expired token");
  }
}
