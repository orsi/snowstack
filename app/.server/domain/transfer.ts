/**
 * Domain transfer into this registrar.
 */
import { transferDomain as openSrsTransferDomain } from "../third-party/opensrs";
import type {
  ContactType,
  RegistrantAccount,
  RegistrantContact,
} from "./register";
import { generateRegistrantAccount, normalizeContact } from "./register";

export type TransferDomainInput = {
  domain: string;
  authCode: string;
  contact: RegistrantContact;
  whoisPrivacy: boolean;
  /** Required by some registries (e.g. CIRA's legal type for .CA). */
  legalType?: string;
  /** Required for some TLDs (e.g. .EU); ignored by most registrars. */
  nameservers?: string[];
  autoRenew?: boolean;
};

/**
 * A transfer with the app's defaults applied and its values normalized.
 */
export type DomainTransfer = {
  domain: string;
  authCode: string;
  /** The registrant, applied to every contact role the app collects. */
  contacts: Record<ContactType, RegistrantContact>;
  account: RegistrantAccount;
  whoisPrivacy: boolean;
  legalType?: string;
  autoRenew: boolean;
  nameservers: string[];
};

export type TransferDomainResult = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  orderId: string;
  /** Present only when the registrar creates a registrant login. */
  account?: RegistrantAccount;
  raw: Record<string, unknown>;
};

export function transferDomain(
  input: TransferDomainInput,
): Promise<TransferDomainResult> {
  const contact = normalizeContact(input.contact);

  return openSrsTransferDomain({
    domain: input.domain.trim().toLowerCase(),
    authCode: input.authCode.trim(),
    contacts: {
      owner: contact,
      admin: contact,
      billing: contact,
      tech: contact,
    },
    account: generateRegistrantAccount(),
    whoisPrivacy: input.whoisPrivacy,
    legalType: input.legalType?.trim() || undefined,
    autoRenew: input.autoRenew ?? false,
    nameservers: (input.nameservers ?? []).map((name) =>
      name.trim().toLowerCase(),
    ),
  });
}
