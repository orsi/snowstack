/**
 * Authentication configuration.
 *
 * This module is server-only. It is imported by the auth service and route
 * handlers, but never by browser code. Keeping configuration here gives the
 * auth server one place to define lifetimes, storage paths, and JWT issuer
 * details instead of scattering them across routes.
 */
import path from "node:path";
import { randomBytes } from "node:crypto";

let ephemeralSecret: string | undefined;

/**
 * Resolve the JWT secret lazily so builds/prerenders and non-auth pages do
 * not crash when auth credentials are not configured. Any token operation
 * without JWT_SECRET fails closed in production.
 */
export function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET;
  if (configured) return configured;

  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production");
  }

  if (!ephemeralSecret) {
    ephemeralSecret = randomBytes(32).toString("hex");
    console.warn(
      "[auth] JWT_SECRET is not set; using an ephemeral development secret. Tokens will be invalid after restart.",
    );
  }
  return ephemeralSecret;
}

/**
 * Shared auth settings. The database path is fixed at ./data/auth.db on purpose:
 * there is one well-known location and no `AUTH_DB_PATH` to misconfigure. A
 * regular host persists the file across restarts. Inside a container the writable
 * filesystem is usually ephemeral, so deployments must mount ./data (or /app/data
 * in Docker) as a volume if accounts/tokens should survive container replacement.
 * Token lifetimes are deliberately fixed (not user input) so the session model
 * stays predictable.
 */
export const authConfig = {
  dbPath: path.join(process.cwd(), "data", "auth.db"),
  accessTokenSeconds: 15 * 60,
  refreshTokenSeconds: 30 * 24 * 60 * 60,
  resetTokenSeconds: 30 * 60,
  issuer: "self-hosted-auth",
  audience: "self-hosted-auth-app",
  isProduction: process.env.NODE_ENV === "production",
  // For local production-build smoke tests over plain HTTP only. Never set in real deployments.
  allowInsecureCookies: process.env.AUTH_ALLOW_INSECURE_COOKIES === "true",
  allowDevResetLinks:
    process.env.NODE_ENV !== "production" &&
    process.env.AUTH_DEV_RESET_LINKS !== "false",
} as const;
