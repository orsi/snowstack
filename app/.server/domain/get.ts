/**
 * Domain details from the registrar.
 */
import { getDb } from "../db";
import {
  getDomainAuthCode as openSrsGetDomainAuthCode,
  getDomain as openSrsGetDomain,
} from "../third-party/opensrs";

/** Dates are registrar date strings in "YYYY-MM-DD HH:MM:SS" UTC. */
export type DomainInfo = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  /** Registrar status label (e.g. "active"), or null when not provided. */
  status: string | null;
  /** Date string in "YYYY-MM-DD HH:MM:SS" UTC, or null when not provided. */
  registeredAt: string | null;
  /** Date string in "YYYY-MM-DD HH:MM:SS" UTC, or null when not provided. */
  expiresAt: string | null;
  /** Date string in "YYYY-MM-DD HH:MM:SS" UTC, or null when not provided. */
  updatedAt: string | null;
  autoRenew: boolean;
  letExpire: boolean;
  lockState: boolean | null;
  nameservers: string[];
  raw: Record<string, unknown>;
};

/**
 * Returns null when the domain is not recorded for this user.
 */
export async function getDomain(
  domain: string,
  userId: string,
): Promise<DomainInfo | null> {
  const normalizedDomain = domain.trim().toLowerCase();
  const owned = getDb()
    .prepare("SELECT 1 FROM domains WHERE user_id = ? AND domain = ?")
    .get(userId, normalizedDomain);
  if (!owned) return null;

  const info = await openSrsGetDomain(normalizedDomain);

  if (info.isSuccess) {
    getDb()
      .prepare(
        "UPDATE domains SET expires_at = ? WHERE user_id = ? AND domain = ?",
      )
      .run(info.expiresAt, userId, normalizedDomain);
  }

  return info;
}

export type DomainAuthCode = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  authCode: string | null;
  raw: Record<string, unknown>;
};

/**
 * Returns null when the domain is not recorded for this user.
 */
export async function getDomainAuthCode(
  domain: string,
  userId: string,
): Promise<DomainAuthCode | null> {
  const normalizedDomain = domain.trim().toLowerCase();
  const owned = getDb()
    .prepare("SELECT 1 FROM domains WHERE user_id = ? AND domain = ?")
    .get(userId, normalizedDomain);
  if (!owned) return null;

  return openSrsGetDomainAuthCode(normalizedDomain);
}
