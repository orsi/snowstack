/**
 * Domain renewal.
 */
import { renewDomain as openSrsRenewDomain } from "../third-party/opensrs";

export type RenewDomainInput = {
  domain: string;
  periodYears: number;
  /** Some registries require the domain's current expiry year. */
  currentExpirationYear: number;
  autoRenew?: boolean;
};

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
  input: RenewDomainInput,
): Promise<RenewDomainResult> {
  return openSrsRenewDomain({
    domain: input.domain.trim().toLowerCase(),
    periodYears: input.periodYears,
    currentExpirationYear: input.currentExpirationYear,
    autoRenew: input.autoRenew ?? false,
  });
}
