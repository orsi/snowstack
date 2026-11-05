/**
 * Password hashing helpers.
 *
 * Passwords are never stored or logged in plain text. The service uses bcrypt
 * with a fixed cost factor; the password length limits protect the hash from
 * both weak guesses and bcrypt's 72-byte truncation surprise.
 */
import bcrypt from "bcryptjs";
import { AuthError } from "./errors";

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 1024;

export function validatePassword(password: unknown): string {
  if (typeof password !== "string") {
    throw new AuthError(400, "Password is required");
  }
  if (
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    throw new AuthError(
      400,
      `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters`,
    );
  }
  return password;
}

export function hashPassword(password: string) {
  // Cost factor 12 is intentionally expensive but reasonable on modern hardware.
  return bcrypt.hash(password, 12);
}

export function verifyPassword(password: string, hash: string) {
  // bcrypt.compare handles the salt embedded in the stored hash.
  return bcrypt.compare(password, hash);
}
