/**
 * Public surface of the auth server module.
 *
 * Route handlers and pages should import from here rather than reaching into
 * individual files, so the module layout can change without touching every
 * call site.
 */
export { authConfig } from "./config";
export { AuthError } from "./errors";
export { MIN_PASSWORD_LENGTH } from "./password";
export {
  confirmPasswordReset,
  getSessionUser,
  introspectAccessToken,
  login,
  logout,
  normalizeEmail,
  refreshSession,
  requestPasswordReset,
  signup,
  type SessionTokens,
} from "./service";
export type { PublicUser } from "./http";
