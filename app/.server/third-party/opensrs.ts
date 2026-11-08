/**
 * OpenSRS domain API integration.
 *
 * Server-only module. Implements the XCP protocol over HTTPS: a signed XML
 * envelope POSTed to the OpenSRS reseller endpoint. Signature is
 * md5(md5(body + apiKey) + apiKey), sent as X-Signature alongside X-Username.
 *
 * Credentials come from the environment (OPENSRS_RESELLER_USERNAME,
 * OPENSRS_API_KEY). OPENSRS_ENV=live selects the production endpoint;
 * anything else (including unset) uses the test endpoint.
 *
 * This module owns all OpenSRS-specific request/response details. Routes call
 * the general functions in app/.server/domain, which call into this module.
 */
import { createHash } from "node:crypto";
import { XMLParser } from "fast-xml-parser";
import type { DomainInfo } from "../domain/get";
import type { DomainLookupResult } from "../domain/lookup";
import type { DomainModification, ModifyDomainResult } from "../domain/modify";
import type {
  DomainRegistration,
  RegisterDomainResult,
  RegistrantContact,
} from "../domain/register";
import type { DomainRenewal, RenewDomainResult } from "../domain/renew";
import type { DomainTransfer, TransferDomainResult } from "../domain/transfer";

const ENDPOINTS = {
  test: "https://horizon.opensrs.net:55443",
  live: "https://rr-n1-tor.opensrs.net:55443",
} as const;

function credentials(): { username: string; apiKey: string } {
  const username = process.env.OPENSRS_RESELLER_USERNAME;
  const apiKey = process.env.OPENSRS_API_KEY;
  if (!username || !apiKey) {
    throw new Error(
      "OPENSRS_RESELLER_USERNAME and OPENSRS_API_KEY must be set to call the OpenSRS API",
    );
  }
  return { username, apiKey };
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function itemXml(key: string, value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) {
    const inner = value
      .map((item, index) => itemXml(String(index), item))
      .join("");
    return `<item key="${escapeXml(key)}"><dt_array>${inner}</dt_array></item>`;
  }
  if (typeof value === "object") {
    const inner = Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => itemXml(k, v))
      .join("");
    return `<item key="${escapeXml(key)}"><dt_assoc>${inner}</dt_assoc></item>`;
  }
  return `<item key="${escapeXml(key)}">${escapeXml(String(value))}</item>`;
}

function requestXml(
  action: string,
  object: string,
  attributes: Record<string, unknown>,
): string {
  return `<?xml version='1.0' encoding="UTF-8" standalone="no" ?>
<!DOCTYPE OPS_envelope SYSTEM "ops.dtd">
<OPS_envelope>
    <header>
        <version>0.9</version>
    </header>
    <body>
        <data_block>
            <dt_assoc>
                <item key="protocol">XCP</item>
                <item key="object">${escapeXml(object)}</item>
                <item key="action">${escapeXml(action)}</item>
                <item key="attributes">
                    <dt_assoc>${Object.entries(attributes)
                      .map(([k, v]) => itemXml(k, v))
                      .join("")}</dt_assoc>
                </item>
            </dt_assoc>
        </data_block>
    </body>
</OPS_envelope>`;
}

function signature(body: string, apiKey: string): string {
  const first = createHash("md5")
    .update(body + apiKey)
    .digest("hex");
  return createHash("md5")
    .update(first + apiKey)
    .digest("hex");
}

type XmlItem = {
  "@_key"?: string;
  "#text"?: unknown;
  dt_assoc?: unknown;
  dt_array?: unknown;
};

function itemList(node: unknown): XmlItem[] {
  const items = (node as { item?: unknown } | undefined)?.item;
  if (!items) return [];
  return Array.isArray(items) ? (items as XmlItem[]) : [items as XmlItem];
}

function flattenValue(item: XmlItem): unknown {
  if (item.dt_assoc !== undefined) return flattenItems(item.dt_assoc);
  if (item.dt_array !== undefined) {
    return itemList(item.dt_array).map(flattenValue);
  }
  return item["#text"] ?? "";
}

/** Convert the parsed OPS envelope into a plain object of item keys. */
function flattenItems(node: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const item of itemList(node)) {
    const key = item["@_key"];
    if (!key) continue;
    out[key] = flattenValue(item);
  }
  return out;
}

type OpenSrsReply = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  attributes: Record<string, unknown>;
};

async function openSrsRequest(
  action: string,
  object: string,
  attributes: Record<string, unknown>,
): Promise<OpenSrsReply> {
  const { username, apiKey } = credentials();
  const body = requestXml(action, object, attributes);

  const response = await fetch(
    process.env.OPENSRS_ENV === "live" ? ENDPOINTS.live : ENDPOINTS.test,
    {
      method: "POST",
      headers: {
        "Content-Type": "text/xml",
        "X-Username": username,
        "X-Signature": signature(body, apiKey),
      },
      body,
    },
  );

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`OpenSRS request failed with HTTP ${response.status}`);
  }

  const parsed = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
  }).parse(text);
  const responseData = flattenItems(
    parsed?.OPS_envelope?.body?.data_block?.dt_assoc,
  );
  const replyAttributes = responseData.attributes;

  return {
    isSuccess: String(responseData.is_success ?? "") === "1",
    responseCode: String(responseData.response_code ?? ""),
    responseText: String(responseData.response_text ?? ""),
    attributes:
      replyAttributes !== null && typeof replyAttributes === "object"
        ? (replyAttributes as Record<string, unknown>)
        : {},
  };
}

/** OpenSRS expects +<country>.<number>, e.g. +1.4165550123. */
function normalizePhone(phone: string): string {
  let digits = "";
  for (const character of phone) {
    if ("0123456789".includes(character)) digits += character;
  }
  if (digits.length === 10) return `+1.${digits}`;
  if (digits.length === 11 && digits.startsWith("1"))
    return `+1.${digits.slice(1)}`;
  return phone;
}

function toOpenSrsContact(contact: RegistrantContact): Record<string, string> {
  return {
    first_name: contact.firstName,
    last_name: contact.lastName,
    org_name: contact.orgName ?? "",
    email: contact.email,
    phone: normalizePhone(contact.phone),
    address1: contact.address1,
    address2: contact.address2 ?? "",
    city: contact.city,
    state: contact.state ?? "",
    postal_code: contact.postalCode,
    country: contact.country,
  };
}

function nameserverNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const names: string[] = [];
  for (const entry of value) {
    if (entry === null || typeof entry !== "object") continue;
    const name = (entry as { name?: unknown }).name;
    if (typeof name === "string" && name) names.push(name);
  }
  return names;
}

export async function lookupDomain(
  domain: string,
): Promise<DomainLookupResult> {
  const reply = await openSrsRequest("LOOKUP", "DOMAIN", { domain });
  const status = String(reply.attributes.status ?? "");

  // OpenSRS reports success for taken domains too (code 211); availability
  // comes from the status attribute, not is_success.
  let available: boolean | null = null;
  if (status === "available") available = true;
  if (status === "taken") available = false;

  return {
    domain,
    available,
    status,
    isPremium: String(reply.attributes.reason ?? "") === "Premium Name",
    hasClaim: String(reply.attributes.has_claim ?? "") === "1",
    responseCode: reply.responseCode,
    responseText: reply.responseText,
  };
}

export async function registerDomain(
  input: DomainRegistration,
): Promise<RegisterDomainResult> {
  // OpenSRS requires a registrant profile login; the general registration has
  // already generated it.
  const attributes: Record<string, unknown> = {
    auto_renew: input.autoRenew ? "1" : "0",
    domain: input.domain,
    reg_type: "new",
    reg_username: input.account.username,
    reg_password: input.account.password,
    period: String(input.periodYears),
    custom_nameservers: "0",
    custom_tech_contact: "1",
    handle: "process",
    f_whois_privacy: input.whoisPrivacy ? "1" : "0",
    legal_type: input.legalType,
    contact_set: {
      owner: toOpenSrsContact(input.contacts.owner),
      admin: toOpenSrsContact(input.contacts.admin),
      billing: toOpenSrsContact(input.contacts.billing),
      tech: toOpenSrsContact(input.contacts.tech),
    },
  };

  const reply = await openSrsRequest("SW_REGISTER", "DOMAIN", attributes);
  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    orderId: String(reply.attributes.id ?? ""),
    account: reply.isSuccess ? input.account : undefined,
    raw: reply.attributes,
  };
}

export async function getDomain(domain: string): Promise<DomainInfo> {
  const reply = await openSrsRequest("GET", "DOMAIN", {
    domain,
    type: "all_info",
  });
  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    // Date string in "YYYY-MM-DD HH:MM:SS" UTC.
    registeredAt:
      String(reply.attributes.registry_createdate ?? "").trim() || null,
    // Date string in "YYYY-MM-DD HH:MM:SS" UTC.
    expiresAt:
      String(
        reply.attributes.registry_expiredate ??
          reply.attributes.expiredate ??
          "",
      ).trim() || null,
    // Date string in "YYYY-MM-DD HH:MM:SS" UTC.
    updatedAt:
      String(reply.attributes.registry_updatedate ?? "").trim() || null,
    autoRenew: String(reply.attributes.auto_renew ?? "") === "1",
    letExpire: String(reply.attributes.let_expire ?? "") === "1",
    nameservers: nameserverNames(reply.attributes.nameserver_list),
    raw: reply.attributes,
  };
}

export async function renewDomain(
  input: DomainRenewal,
): Promise<RenewDomainResult> {
  const reply = await openSrsRequest("RENEW", "DOMAIN", {
    domain: input.domain,
    auto_renew: input.autoRenew ? "1" : "0",
    handle: "process",
    currentexpirationyear: String(input.currentExpirationYear),
    period: String(input.periodYears),
  });
  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    orderId: String(reply.attributes.order_id ?? reply.attributes.id ?? ""),
    // Date string in "YYYY-MM-DD HH:MM:SS" UTC.
    expiresAt:
      String(reply.attributes["registration expiration date"] ?? "").trim() ||
      null,
    raw: reply.attributes,
  };
}

export async function modifyDomain(
  input: DomainModification,
): Promise<ModifyDomainResult> {
  let action = "MODIFY";
  let attributes: Record<string, unknown>;

  if (input.kind === "nameservers") {
    action = "ADVANCED_UPDATE_NAMESERVERS";
    attributes = {
      domain: input.domain,
      op_type: "assign",
      assign_ns: input.nameservers,
    };
  } else if (input.kind === "contacts") {
    attributes = {
      domain: input.domain,
      data: "contact_info",
      affect_domains: "0",
      contact_set: {
        admin: toOpenSrsContact(input.contact),
        also_apply_to: input.applyTo,
      },
    };
  } else if (input.kind === "auto-renew") {
    attributes = {
      domain: input.domain,
      data: "expire_action",
      affect_domains: "0",
      auto_renew: input.autoRenew ? "1" : "0",
      let_expire: input.letExpire ? "1" : "0",
    };
  } else if (input.kind === "whois-privacy") {
    attributes = {
      domain: input.domain,
      data: "whois_privacy_state",
      affect_domains: "0",
      state: input.enabled ? "enable" : "disable",
    };
  } else if (input.kind === "lock") {
    attributes = {
      domain: input.domain,
      data: "status",
      lock_state: input.locked ? "1" : "0",
    };
  } else {
    throw new Error("Unsupported domain modification.");
  }

  const reply = await openSrsRequest(action, "DOMAIN", attributes);
  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    raw: reply.attributes,
  };
}

export async function transferDomain(
  input: DomainTransfer,
): Promise<TransferDomainResult> {
  const attributes: Record<string, unknown> = {
    auto_renew: input.autoRenew ? "1" : "0",
    domain: input.domain,
    reg_type: "transfer",
    reg_username: input.account.username,
    reg_password: input.account.password,
    auth_info: input.authCode,
    custom_tech_contact: "1",
    handle: "process",
    f_whois_privacy: input.whoisPrivacy ? "1" : "0",
    contact_set: {
      owner: toOpenSrsContact(input.contacts.owner),
      admin: toOpenSrsContact(input.contacts.admin),
      billing: toOpenSrsContact(input.contacts.billing),
      tech: toOpenSrsContact(input.contacts.tech),
    },
  };

  if (input.legalType) attributes.legal_type = input.legalType;
  if (input.nameservers.length > 0) {
    attributes.custom_transfer_nameservers = "1";
    attributes.nameserver_list = input.nameservers.map((name, index) => ({
      name,
      sortorder: String(index + 1),
    }));
  }

  const reply = await openSrsRequest("SW_REGISTER", "DOMAIN", attributes);
  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    orderId: String(reply.attributes.id ?? ""),
    account: reply.isSuccess ? input.account : undefined,
    raw: reply.attributes,
  };
}
