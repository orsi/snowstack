/**
 * Domain registration.
 *
 * Turns the app's form-shaped input into a registrar-neutral registration
 * (normalized contact, all contact roles, defaults) and hands it to the
 * registrar integration.
 */
import { randomUUID } from "node:crypto";
import { getDb, nowSeconds } from "../db";
import {
  generateRegistrantPassword,
  recordRegistrantProfile,
  resolveRegistrantIdentity,
} from "./registrant";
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

/**
 * The contacts sent with a registration/transfer. The tech contact is not
 * included: the registrar applies the reseller's default tech contact.
 */
export type RegistrantContacts = {
  owner: RegistrantContact;
  admin: RegistrantContact;
  billing: RegistrantContact;
};

export type RegistrantAccount = {
  username: string;
  password: string;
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
  contacts: RegistrantContacts;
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
  userEmail: string,
  options: {
    whoisPrivacy?: boolean;
    autoRenew?: boolean;
    lockDomain?: boolean;
  } = {},
): Promise<RegisterDomainResult> {
  const normalizedDomain = domain.trim().toLowerCase();

  // Reuse the OpenSRS registrant profile recorded for this user when one
  // exists; reg_domain links the new domain to it. The password is never
  // stored, so a fresh one is generated for every registrar call.
  const identity = resolveRegistrantIdentity(userId, userEmail);
  const account: RegistrantAccount = {
    username: identity.username,
    password: generateRegistrantPassword(),
  };

  const result = await openSrsRegisterDomain(
    normalizedDomain,
    periodYears,
    {
      owner: contact,
      admin: contact,
      billing: contact,
    },
    account,
    legalType.trim(),
    {
      whoisPrivacy: options.whoisPrivacy ?? false,
      autoRenew: options.autoRenew ?? false,
      lockDomain: options.lockDomain ?? false,
      regDomain: identity.regDomain,
    },
  );

  if (result.isSuccess) {
    // The registration already happened at the registrar; don't mask that
    // behind a local bookkeeping failure.
    try {
      const now = nowSeconds();
      if (!identity.hasProfile) {
        recordRegistrantProfile(userId, userEmail, normalizedDomain);
      }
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
