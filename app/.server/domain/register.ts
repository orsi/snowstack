/**
 * Domain registration.
 *
 * Turns the app's form-shaped input into a registrar-neutral registration
 * (normalized contact, all contact roles, defaults) and hands it to the
 * registrar integration.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { getDb, nowSeconds } from "../auth/db";
import { registerDomain as openSrsRegisterDomain } from "../third-party/opensrs";

export type RegistrantContact = {
  firstName: string;
  lastName: string;
  orgName?: string;
  email: string;
  /** As entered by the user; the registrar integration formats it for its API. */
  phone: string;
  address1: string;
  address2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
};

export type ContactType = "owner" | "admin" | "billing" | "tech";

export type RegistrantAccount = {
  username: string;
  password: string;
};

export const TECHNICAL_CONTACT: RegistrantContact = {
  firstName: "John",
  lastName: "Smith",
  orgName: undefined,
  email: "john.smith@example.com",
  phone: "+1.5550101010",
  address1: "1 Example Street",
  address2: undefined,
  city: "Toronto",
  state: "ON",
  postalCode: "M5V 2T6",
  country: "CA",
};

/**
 * A registration with the app's defaults applied and its values normalized.
 *
 * This is the registrar-neutral description of what to register. A specific
 * registrar integration maps it to its own request format.
 */
export type DomainRegistration = {
  domain: string;
  periodYears: number;
  /** The registrant, applied to every contact role the app collects. */
  contacts: Record<ContactType, RegistrantContact>;
  account: RegistrantAccount;
  /** CIRA legal type; required for .CA registrations. */
  legalType: string;
  whoisPrivacy: boolean;
  autoRenew: boolean;
};

export type RegisterDomainResult = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  orderId: string;
  /** Present only when the registrar creates a registrant login. */
  account?: RegistrantAccount;
  raw: Record<string, unknown>;
};

export async function registerDomain(
  domain: string,
  contact: RegistrantContact,
  periodYears: number,
  legalType: string,
  userId: string,
  options: { whoisPrivacy?: boolean; autoRenew?: boolean } = {},
): Promise<RegisterDomainResult> {
  const normalizedDomain = domain.trim().toLowerCase();

  const account: RegistrantAccount = {
    username: `u${randomBytes(6).toString("hex")}`.slice(0, 12),
    password: randomBytes(9)
      .toString("base64url")
      .replaceAll("-", "x")
      .replaceAll("_", "x")
      .slice(0, 14),
  };

  const result = await openSrsRegisterDomain(
    normalizedDomain,
    periodYears,
    {
      owner: contact,
      admin: contact,
      billing: contact,
      tech: TECHNICAL_CONTACT,
    },
    account,
    legalType.trim(),
    {
      whoisPrivacy: options.whoisPrivacy ?? false,
      autoRenew: options.autoRenew ?? false,
    },
  );

  if (result.isSuccess) {
    // The registration already happened at the registrar; don't mask that
    // behind a local bookkeeping failure.
    try {
      const now = nowSeconds();
      getDb()
        .prepare(
          `INSERT INTO domains (id, user_id, domain, order_id, registered_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(
          randomUUID(),
          userId,
          normalizedDomain,
          result.orderId || null,
          now,
          now,
        );
    } catch (error) {
      console.error("[domains] failed to record registration", error);
    }
  }

  return result;
}
