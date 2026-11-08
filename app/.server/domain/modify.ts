/**
 * Domain modifications.
 */
import { modifyDomain as openSrsModifyDomain } from "../third-party/opensrs";
import type { ContactType, RegistrantContact } from "./register";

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
  domain: string,
  kind: "nameservers",
  nameservers: string[],
): Promise<ModifyDomainResult>;
export function modifyDomain(
  domain: string,
  kind: "contacts",
  contact: RegistrantContact,
  options?: { applyTo?: ContactType[] },
): Promise<ModifyDomainResult>;
export function modifyDomain(
  domain: string,
  kind: "auto-renew",
  autoRenew: boolean,
  letExpire: boolean,
): Promise<ModifyDomainResult>;
export function modifyDomain(
  domain: string,
  kind: "whois-privacy",
  enabled: boolean,
): Promise<ModifyDomainResult>;
export function modifyDomain(
  domain: string,
  kind: "lock",
  locked: boolean,
): Promise<ModifyDomainResult>;
export function modifyDomain(
  domain: string,
  kind: string,
  ...rest: unknown[]
): Promise<ModifyDomainResult> {
  const normalizedDomain = domain.trim().toLowerCase();

  if (kind === "nameservers") {
    const nameservers = (rest[0] as string[] | undefined) ?? [];
    return openSrsModifyDomain(
      normalizedDomain,
      kind,
      nameservers.map((name) => name.trim().toLowerCase()),
    );
  }

  if (kind === "contacts") {
    const contact = rest[0] as RegistrantContact;
    const applyTo = (rest[1] as { applyTo?: ContactType[] } | undefined)
      ?.applyTo ?? ["owner", "billing", "tech"];
    return openSrsModifyDomain(normalizedDomain, kind, contact, { applyTo });
  }

  if (kind === "auto-renew") {
    return openSrsModifyDomain(
      normalizedDomain,
      kind,
      Boolean(rest[0]),
      Boolean(rest[1]),
    );
  }

  if (kind === "whois-privacy") {
    return openSrsModifyDomain(normalizedDomain, kind, Boolean(rest[0]));
  }

  if (kind === "lock") {
    return openSrsModifyDomain(normalizedDomain, kind, Boolean(rest[0]));
  }

  throw new Error(`Unsupported domain modification kind: ${kind}`);
}
