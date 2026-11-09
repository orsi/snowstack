/**
 * Authentication configuration.
 *
 * This module is server-only. It is imported by the auth service and route
 * handlers, but never by browser code. Everything here configures the auth
 * service only: token lifetimes, JWT issuer details, and the dev-only cookie/
 * email bypasses. No other service may put its configuration here.
 */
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
 * Token lifetimes are deliberately fixed (not user input) so the session
 * model stays predictable.
 */
export const ACCESS_TOKEN_SECONDS = 15 * 60;
export const REFRESH_TOKEN_SECONDS = 30 * 24 * 60 * 60;
export const RESET_TOKEN_SECONDS = 30 * 60;

export const JWT_ISSUER = "self-hosted-auth";
export const JWT_AUDIENCE = "self-hosted-auth-app";

export const IS_PRODUCTION = process.env.NODE_ENV === "production";

// For local production-build smoke tests over plain HTTP only. Never set in real deployments.
export const ALLOW_INSECURE_COOKIES =
  process.env.AUTH_ALLOW_INSECURE_COOKIES === "true";

// Dev-only convenience: show reset links in the UI/log instead of sending mail.
export const ALLOW_DEV_RESET_LINKS =
  !IS_PRODUCTION && process.env.AUTH_DEV_RESET_LINKS !== "false";
