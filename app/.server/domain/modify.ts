/**
 * Domain modifications.
 */
import { modifyDomain as openSrsModifyDomain } from "../third-party/opensrs";
import type { ContactType, RegistrantContact } from "./register";
import { normalizeContact } from "./register";

/**
 * Modifications are a discriminated union because registrars treat each kind
 * as a separate operation (and often a separate API call).
 */
export type ModifyDomainInput =
  | { domain: string; kind: "nameservers"; nameservers: string[] }
  | {
      domain: string;
      kind: "contacts";
      contact: RegistrantContact;
      /** Defaults to owner, billing, and tech when not provided. */
      applyTo?: ContactType[];
    }
  | {
      domain: string;
      kind: "auto-renew";
      autoRenew: boolean;
      letExpire: boolean;
    }
  | { domain: string; kind: "whois-privacy"; enabled: boolean }
  | { domain: string; kind: "lock"; locked: boolean };

/**
 * A modification with the app's defaults applied and its values normalized.
 */
export type DomainModification =
  | { domain: string; kind: "nameservers"; nameservers: string[] }
  | {
      domain: string;
      kind: "contacts";
      contact: RegistrantContact;
      applyTo: ContactType[];
    }
  | {
      domain: string;
      kind: "auto-renew";
      autoRenew: boolean;
      letExpire: boolean;
    }
  | { domain: string; kind: "whois-privacy"; enabled: boolean }
  | { domain: string; kind: "lock"; locked: boolean };

export type ModifyDomainResult = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  raw: Record<string, unknown>;
};

export function modifyDomain(
  input: ModifyDomainInput,
): Promise<ModifyDomainResult> {
  const domain = input.domain.trim().toLowerCase();

  if (input.kind === "nameservers") {
    return openSrsModifyDomain({
      ...input,
      domain,
      nameservers: input.nameservers.map((name) => name.trim().toLowerCase()),
    });
  }

  if (input.kind === "contacts") {
    return openSrsModifyDomain({
      ...input,
      domain,
      contact: normalizeContact(input.contact),
      applyTo: input.applyTo ?? ["owner", "billing", "tech"],
    });
  }

  return openSrsModifyDomain({ ...input, domain });
}
