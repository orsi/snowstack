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

export function normalizeContact(
  contact: RegistrantContact,
): RegistrantContact {
  return {
    firstName: contact.firstName.trim(),
    lastName: contact.lastName.trim(),
    orgName: contact.orgName?.trim() || undefined,
    email: contact.email.trim(),
    phone: contact.phone.trim(),
    address1: contact.address1.trim(),
    address2: contact.address2?.trim() || undefined,
    city: contact.city.trim(),
    state: contact.state?.trim() || undefined,
    postalCode: contact.postalCode.trim(),
    country: contact.country.trim().toUpperCase(),
  };
}

export function generateRegistrantAccount(): RegistrantAccount {
  const username = `u${randomBytes(6).toString("hex")}`.slice(0, 12);
  const password = randomBytes(9)
    .toString("base64url")
    .replaceAll("-", "x")
    .replaceAll("_", "x")
    .slice(0, 14);
  return { username, password };
}

/** Form-shaped input; registerDomain normalizes it into a DomainRegistration. */
export type RegisterDomainInput = {
  domain: string;
  periodYears: number;
  contact: RegistrantContact;
  /** CIRA legal type; required for .CA registrations. */
  legalType: string;
  whoisPrivacy: boolean;
  autoRenew?: boolean;
  /** The signed-in user who will own the local domain record. */
  userId: string;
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
  input: RegisterDomainInput,
): Promise<RegisterDomainResult> {
  const contact = normalizeContact(input.contact);
  const domain = input.domain.trim().toLowerCase();

  const result = await openSrsRegisterDomain({
    domain,
    periodYears: input.periodYears,
    contacts: {
      owner: contact,
      admin: contact,
      billing: contact,
      tech: contact,
    },
    account: generateRegistrantAccount(),
    legalType: input.legalType.trim(),
    whoisPrivacy: input.whoisPrivacy,
    autoRenew: input.autoRenew ?? false,
  });

  if (result.isSuccess) {
    // The registration already happened at the registrar; don't mask that
    // behind a local bookkeeping failure.
    try {
      const now = nowSeconds();
      getDb()
        .prepare(
          `INSERT INTO domains (id, user_id, domain, order_id, status, registered_at, created_at)
           VALUES (?, ?, ?, ?, 'registered', ?, ?)`,
        )
        .run(
          randomUUID(),
          input.userId,
          domain,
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
