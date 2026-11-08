/**
 * Domains recorded for a user.
 */
import { getDb } from "../auth/db";

export type UserDomain = {
  domain: string;
  status: string;
  order_id: string | null;
  /** Unix seconds when this app recorded the registration. */
  registered_at: number;
  /** Registrar date string in "YYYY-MM-DD HH:MM:SS" UTC, or null. */
  expires_at: string | null;
};

export function listUserDomains(userId: string): UserDomain[] {
  return getDb()
    .prepare(
      "SELECT domain, status, order_id, registered_at, expires_at FROM domains WHERE user_id = ? ORDER BY registered_at DESC",
    )
    .all(userId) as UserDomain[];
}
