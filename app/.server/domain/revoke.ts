/**
 * Domain revocation.
 */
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

  return result;
}
