/**
 * Domain renewal.
 */
import { renewDomain as openSrsRenewDomain } from "../third-party/opensrs";

/**
 * A renewal with the app's defaults applied and its values normalized.
 */
export type DomainRenewal = {
  domain: string;
  periodYears: number;
  currentExpirationYear: number;
  autoRenew: boolean;
};

export type RenewDomainResult = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  orderId: string;
  /** Date string in "YYYY-MM-DD HH:MM:SS" UTC, or null when not provided. */
  expiresAt: string | null;
  raw: Record<string, unknown>;
};

export function renewDomain(
  domain: string,
  periodYears: number,
  currentExpirationYear: number,
  options: { autoRenew?: boolean } = {},
): Promise<RenewDomainResult> {
  return openSrsRenewDomain(
    domain.trim().toLowerCase(),
    periodYears,
    currentExpirationYear,
    { autoRenew: options.autoRenew ?? false },
  );
}
