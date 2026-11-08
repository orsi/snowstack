/**
 * Domain details from the registrar.
 */
import { getDb } from "../auth/db";
import { getDomain as openSrsGetDomain } from "../third-party/opensrs";

/** Dates are registrar date strings in "YYYY-MM-DD HH:MM:SS" UTC. */
export type DomainInfo = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  /** Date string in "YYYY-MM-DD HH:MM:SS" UTC, or null when not provided. */
  registeredAt: string | null;
  /** Date string in "YYYY-MM-DD HH:MM:SS" UTC, or null when not provided. */
  expiresAt: string | null;
  /** Date string in "YYYY-MM-DD HH:MM:SS" UTC, or null when not provided. */
  updatedAt: string | null;
  autoRenew: boolean;
  letExpire: boolean;
  nameservers: string[];
  raw: Record<string, unknown>;
};

export type GetDomainInput = {
  domain: string;
  /** The signed-in user whose local record should be updated. */
  userId: string;
};

/**
 * Returns null when the domain is not recorded for this user.
 */
export async function getDomain(
  input: GetDomainInput,
): Promise<DomainInfo | null> {
  const domain = input.domain.trim().toLowerCase();
  const owned = getDb()
    .prepare("SELECT 1 FROM domains WHERE user_id = ? AND domain = ?")
    .get(input.userId, domain);
  if (!owned) return null;

  const info = await openSrsGetDomain(domain);

  if (info.isSuccess) {
    getDb()
      .prepare(
        "UPDATE domains SET expires_at = ? WHERE user_id = ? AND domain = ?",
      )
      .run(info.expiresAt, input.userId, domain);
  }

  return info;
}
