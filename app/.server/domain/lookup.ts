/**
 * Domain availability lookup.
 */
import { lookupDomain as openSrsLookupDomain } from "../third-party/opensrs";

export type DomainLookupResult = {
  domain: string;
  /** true = available, false = taken, null = registrar could not decide. */
  available: boolean | null;
  /** Registrar's raw status label, e.g. "available" or "taken". */
  status: string;
  isPremium: boolean;
  hasClaim: boolean;
  responseCode: string;
  responseText: string;
};

export function lookupDomain(domain: string): Promise<DomainLookupResult> {
  return openSrsLookupDomain(domain.trim().toLowerCase());
}
