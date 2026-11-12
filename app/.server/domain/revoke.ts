/**
 * Domain revocation.
 */
import { getDb, nowSeconds } from "../db.ts";
import { revokeDomain as openSrsRevokeDomain } from "../third-party/opensrs.ts";

export type RevokeDomainOptions = {
  notes?: string;
};

export type DomainRevocation = {
  domain: string;
  notes?: string;
};

export type RevokeDomainResult = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  deletionId: string | null;
  charge: number | null;
  price: number | null;
  totalRefund: number | null;
  raw: Record<string, unknown>;
};

export async function revokeDomain(
  domain: string,
  userId: string,
  options: RevokeDomainOptions = {},
): Promise<RevokeDomainResult> {
  const normalizedDomain = domain.trim().toLowerCase();
  const result = await openSrsRevokeDomain(normalizedDomain, {
    notes: options.notes?.trim() || undefined,
  });

  if (result.isSuccess) {
    // The registrar has already deleted the domain; a local bookkeeping
    // failure must not turn that into a reported error. The row stays visible
    // in the dashboard, marked revoked.
    try {
      getDb()
        .prepare(
          "UPDATE domains SET revoked_at = ? WHERE domain = ? AND user_id = ?",
        )
        .run(nowSeconds(), normalizedDomain, userId);
    } catch (error) {
      console.error("[domains] failed to record domain revocation", error);
    }
  }

  return result;
}
