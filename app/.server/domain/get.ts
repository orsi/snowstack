/**
 * Domains recorded for a user and domain details from the registrar.
 */
import { getDb } from "../db";
import {
  getDomainAuthCode as openSrsGetDomainAuthCode,
  getDomainTypeList as openSrsGetDomainTypeList,
} from "../third-party/opensrs";

type UserDomainRow = {
  domain: string;
  order_id: string | null;
  /** Unix seconds when this app recorded the registration. */
  registered_at: number;
  /** Registrar date string in "YYYY-MM-DD HH:MM:SS" UTC, or null. */
  expires_at: string | null;
  /** Unix seconds when this app revoked the domain, or null. */
  revoked_at: number | null;
};

/** Per-domain details from the registrar's domain list. */
export type DomainSummary = {
  /** Registrar status label (e.g. "active"), or null when not provided. */
  status: string | null;
  /** Date string in "YYYY-MM-DD HH:MM:SS" UTC, or null when not provided. */
  expiresAt: string | null;
  autoRenew: boolean;
  letExpire: boolean;
  lockState: boolean | null;
};

export type UserDomain = UserDomainRow & {
  status: string | null;
  autoRenew: boolean;
  letExpire: boolean;
  lockState: boolean | null;
};

export type DomainInfo = DomainSummary & {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  raw: Record<string, unknown>;
};

export type DomainTypeList = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  /** Domain details keyed by lowercase domain name. */
  domains: Record<string, DomainSummary>;
  raw: Record<string, unknown>;
};

export type UserDomainsPage = {
  domains: UserDomain[];
  total: number;
};

export function userOwnsDomain(userId: string, domain: string): boolean {
  const normalizedDomain = domain.trim().toLowerCase();
  return Boolean(
    getDb()
      .prepare("SELECT 1 FROM domains WHERE user_id = ? AND domain = ?")
      .get(userId, normalizedDomain),
  );
}

export async function getUserDomains(
  userId: string,
  page: number,
  limit: number,
): Promise<UserDomainsPage> {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT domain, order_id, registered_at, expires_at, revoked_at FROM domains WHERE user_id = ? ORDER BY registered_at DESC LIMIT ? OFFSET ?",
    )
    .all(userId, limit, page * limit) as UserDomainRow[];
  const totalRow = db
    .prepare("SELECT COUNT(*) AS count FROM domains WHERE user_id = ?")
    .get(userId) as { count: number };

  if (rows.length === 0) {
    return { domains: [], total: totalRow.count };
  }

  const lists = await Promise.all(
    rows.map((row) =>
      row.revoked_at === null ? openSrsGetDomainTypeList(row.domain) : null,
    ),
  );
  const updateExpiry = db.prepare(
    "UPDATE domains SET expires_at = ? WHERE user_id = ? AND domain = ?",
  );

  const domains = rows.map((row, index) => {
    if (row.revoked_at !== null) {
      return {
        ...row,
        status: "revoked",
        autoRenew: false,
        letExpire: false,
        lockState: null,
      };
    }

    const summary = lists[index]?.domains[row.domain];

    if (!summary) {
      return {
        ...row,
        status: null,
        autoRenew: false,
        letExpire: false,
        lockState: null,
      };
    }

    updateExpiry.run(summary.expiresAt, userId, row.domain);

    return {
      ...row,
      expires_at: summary.expiresAt,
      status: summary.status,
      autoRenew: summary.autoRenew,
      letExpire: summary.letExpire,
      lockState: summary.lockState,
    };
  });

  return { domains, total: totalRow.count };
}

/**
 * Returns null when the domain is not recorded for this user.
 */
export async function getDomain(
  domain: string,
  userId: string,
): Promise<DomainInfo | null> {
  const normalizedDomain = domain.trim().toLowerCase();
  if (!userOwnsDomain(userId, normalizedDomain)) return null;

  const list = await openSrsGetDomainTypeList(normalizedDomain);
  const summary = list.domains[normalizedDomain];

  if (!list.isSuccess || !summary) {
    return {
      isSuccess: false,
      responseCode: list.responseCode,
      responseText: list.isSuccess
        ? `Domain ${normalizedDomain} was not found in the registrar's domain list.`
        : list.responseText,
      status: null,
      expiresAt: null,
      autoRenew: false,
      letExpire: false,
      lockState: null,
      raw: list.raw,
    };
  }

  getDb()
    .prepare(
      "UPDATE domains SET expires_at = ? WHERE user_id = ? AND domain = ?",
    )
    .run(summary.expiresAt, userId, normalizedDomain);

  return {
    isSuccess: true,
    responseCode: list.responseCode,
    responseText: list.responseText,
    ...summary,
    raw: list.raw,
  };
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
  if (!userOwnsDomain(userId, normalizedDomain)) return null;

  return openSrsGetDomainAuthCode(normalizedDomain);
}
