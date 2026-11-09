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
  ContactType,
  RegistrantAccount,
  RegistrantContact,
  RegistrantContacts,
} from "../domain/register";
import type { RegisterDomainResult } from "../domain/register";
import type { RenewDomainResult } from "../domain/renew";
import type { RevokeDomainResult } from "../domain/revoke";
import type { TransferDomainResult } from "../domain/transfer";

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

type TransferCommandResult = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  orderId?: string;
  raw: Record<string, unknown>;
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

  const isSuccessValue = responseData.is_success;
  const responseCodeValue = responseData.response_code;
  const responseTextValue = responseData.response_text;

  return {
    isSuccess:
      typeof isSuccessValue === "string"
        ? isSuccessValue === "1"
        : Boolean(isSuccessValue),
    responseCode:
      typeof responseCodeValue === "string"
        ? responseCodeValue
        : responseCodeValue == null
          ? ""
          : String(responseCodeValue),
    responseText:
      typeof responseTextValue === "string"
        ? responseTextValue
        : responseTextValue == null
          ? ""
          : String(responseTextValue),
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
  const statusValue = reply.attributes.status;
  const status =
    typeof statusValue === "string"
      ? statusValue
      : statusValue == null
        ? ""
        : String(statusValue);

  // OpenSRS reports success for taken domains too (code 211); availability
  // comes from the status attribute, not is_success.
  let available: boolean | null = null;
  if (status === "available") available = true;
  if (status === "taken") available = false;

  const reasonValue = reply.attributes.reason;
  const hasClaimValue = reply.attributes.has_claim;

  return {
    domain,
    available,
    status,
    isPremium:
      typeof reasonValue === "string"
        ? reasonValue === "Premium Name"
        : reasonValue == null
          ? false
          : String(reasonValue) === "Premium Name",
    hasClaim:
      typeof hasClaimValue === "string"
        ? hasClaimValue === "1"
        : Boolean(hasClaimValue),
    responseCode: reply.responseCode,
    responseText: reply.responseText,
  };
}

export async function registerDomain(
  domain: string,
  periodYears: number,
  contacts: RegistrantContacts,
  account: RegistrantAccount,
  legalType: string,
  options: {
    whoisPrivacy?: boolean;
    autoRenew?: boolean;
    lockDomain?: boolean;
    /** Existing profile domain to link the new registration to. */
    regDomain?: string;
  } = {},
): Promise<RegisterDomainResult> {
  // OpenSRS requires a registrant profile login; the general registration has
  // already generated it.
  const attributes: Record<string, unknown> = {
    auto_renew: options.autoRenew ? "1" : "0",
    domain,
    reg_type: "new",
    reg_username: account.username,
    reg_password: account.password,
    period: String(periodYears),
    custom_nameservers: "0",
    // The registrar applies the reseller's default tech contact.
    custom_tech_contact: "0",
    handle: "process",
    f_whois_privacy: options.whoisPrivacy ? "1" : "0",
    f_lock_domain: options.lockDomain ? "1" : "0",
    legal_type: legalType.trim(),
    contact_set: {
      owner: toOpenSrsContact(contacts.owner),
      admin: toOpenSrsContact(contacts.admin),
      billing: toOpenSrsContact(contacts.billing),
    },
  };

  if (options.regDomain) attributes.reg_domain = options.regDomain;

  const reply = await openSrsRequest("SW_REGISTER", "DOMAIN", attributes);
  const registrationId = reply.attributes.id;

  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    orderId:
      typeof registrationId === "string"
        ? registrationId.trim()
        : registrationId == null
          ? ""
          : String(registrationId).trim(),
    account: reply.isSuccess ? account : undefined,
    raw: reply.attributes,
  };
}

export async function getDomain(domain: string): Promise<DomainInfo> {
  const [allInfoResult, statusResult, expireActionResult] = await Promise.all([
    openSrsRequest("GET", "DOMAIN", {
      domain,
      type: "all_info",
    }),
    openSrsRequest("GET", "DOMAIN", {
      domain,
      type: "status",
    }),
    openSrsRequest("GET", "DOMAIN", {
      domain,
      type: "expire_action",
    }),
  ]);

  const createdAtValue = allInfoResult.attributes.registry_createdate;
  const expiresAtValue =
    expireActionResult.attributes.expiredate ??
    allInfoResult.attributes.registry_expiredate ??
    allInfoResult.attributes.expiredate;
  const updatedAtValue = allInfoResult.attributes.registry_updatedate;
  const autoRenewValue =
    expireActionResult.attributes.auto_renew ??
    allInfoResult.attributes.auto_renew;
  const letExpireValue =
    expireActionResult.attributes.let_expire ??
    allInfoResult.attributes.let_expire;
  const lockStateValue = statusResult.attributes.lock_state;
  const expiresAt =
    typeof expiresAtValue === "string"
      ? expiresAtValue.trim() || null
      : expiresAtValue == null
        ? null
        : String(expiresAtValue).trim() || null;

  let status: string | null = null;
  if (allInfoResult.isSuccess) {
    status = "active";
    if (expiresAt) {
      const hasTime = expiresAt.includes(" ") || expiresAt.includes("T");
      const expiresAtUtc = hasTime
        ? expiresAt.replace(" ", "T") + "Z"
        : expiresAt + "T23:59:59Z";
      const expiresAtMs = Date.parse(expiresAtUtc);
      if (!Number.isNaN(expiresAtMs) && expiresAtMs < Date.now()) {
        status = "inactive";
      }
    }
  }

  const result = {
    isSuccess: allInfoResult.isSuccess,
    responseCode: allInfoResult.responseCode,
    responseText: allInfoResult.responseText,
    status,
    // Date string in "YYYY-MM-DD HH:MM:SS" UTC.
    registeredAt:
      typeof createdAtValue === "string"
        ? createdAtValue.trim() || null
        : createdAtValue == null
          ? null
          : String(createdAtValue).trim() || null,
    // Date string in "YYYY-MM-DD HH:MM:SS" UTC.
    expiresAt,
    // Date string in "YYYY-MM-DD HH:MM:SS" UTC.
    updatedAt:
      typeof updatedAtValue === "string"
        ? updatedAtValue.trim() || null
        : updatedAtValue == null
          ? null
          : String(updatedAtValue).trim() || null,
    autoRenew:
      typeof autoRenewValue === "string"
        ? autoRenewValue === "1"
        : Boolean(autoRenewValue),
    letExpire:
      typeof letExpireValue === "string"
        ? letExpireValue === "1"
        : Boolean(letExpireValue),
    lockState:
      typeof lockStateValue === "string"
        ? lockStateValue === "1"
        : lockStateValue == null
          ? null
          : Boolean(lockStateValue),
    nameservers: nameserverNames(allInfoResult.attributes.nameserver_list),
    raw: {
      ...allInfoResult.attributes,
      ...statusResult.attributes,
      ...expireActionResult.attributes,
    },
  };

  return result;
}

export type DomainAuthCodeResult = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  authCode: string | null;
  raw: Record<string, unknown>;
};

export async function getDomainAuthCode(
  domain: string,
): Promise<DomainAuthCodeResult> {
  const reply = await openSrsRequest("GET", "DOMAIN", {
    domain,
    type: "domain_auth_info",
  });
  const authCodeValue = reply.attributes.domain_auth_info;

  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    authCode:
      typeof authCodeValue === "string"
        ? authCodeValue.trim() || null
        : authCodeValue == null
          ? null
          : String(authCodeValue).trim() || null,
    raw: reply.attributes,
  };
}

export async function renewDomain(
  domain: string,
  periodYears: number,
  currentExpirationYear: number,
  options: { autoRenew?: boolean } = {},
): Promise<RenewDomainResult> {
  const reply = await openSrsRequest("RENEW", "DOMAIN", {
    domain,
    auto_renew: options.autoRenew ? "1" : "0",
    handle: "process",
    currentexpirationyear: String(currentExpirationYear),
    period: String(periodYears),
  });
  const renewalOrderId = reply.attributes.order_id ?? reply.attributes.id;
  const expirationDateValue = reply.attributes["registration expiration date"];

  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    orderId:
      typeof renewalOrderId === "string"
        ? renewalOrderId.trim()
        : renewalOrderId == null
          ? ""
          : String(renewalOrderId).trim(),
    // Date string in "YYYY-MM-DD HH:MM:SS" UTC.
    expiresAt:
      typeof expirationDateValue === "string"
        ? expirationDateValue.trim() || null
        : expirationDateValue == null
          ? null
          : String(expirationDateValue).trim() || null,
    raw: reply.attributes,
  };
}

function normalizeOpenSrsNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? asNumber : null;
}

export async function revokeDomain(
  domain: string,
  options: { notes?: string } = {},
): Promise<RevokeDomainResult> {
  const reply = await openSrsRequest("REVOKE", "DOMAIN", {
    domain,
    notes: options.notes ?? "",
  });

  const deletionIdValue = reply.attributes.deletion_id;

  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    deletionId:
      typeof deletionIdValue === "string"
        ? deletionIdValue.trim() || null
        : deletionIdValue == null
          ? null
          : String(deletionIdValue).trim() || null,
    charge: normalizeOpenSrsNumber(reply.attributes.charge),
    price: normalizeOpenSrsNumber(reply.attributes.price),
    totalRefund: normalizeOpenSrsNumber(reply.attributes.total_refund),
    raw: reply.attributes,
  };
}

export async function modifyDomain(
  domain: string,
  kind: "nameservers",
  nameservers: string[],
): Promise<ModifyDomainResult>;
export async function modifyDomain(
  domain: string,
  kind: "contacts",
  contact: RegistrantContact,
  options?: { applyTo?: ContactType[] },
): Promise<ModifyDomainResult>;
export async function modifyDomain(
  domain: string,
  kind: "auto-renew",
  autoRenew: boolean,
  letExpire: boolean,
): Promise<ModifyDomainResult>;
export async function modifyDomain(
  domain: string,
  kind: "whois-privacy",
  enabled: boolean,
): Promise<ModifyDomainResult>;
export async function modifyDomain(
  domain: string,
  kind: "lock",
  locked: boolean,
): Promise<ModifyDomainResult>;
export async function modifyDomain(
  domain: string,
  kind: string,
  ...rest: unknown[]
): Promise<ModifyDomainResult> {
  const normalizedDomain = domain.trim().toLowerCase();
  let action = "MODIFY";
  let attributes: Record<string, unknown>;

  if (kind === "nameservers") {
    action = "ADVANCED_UPDATE_NAMESERVERS";
    attributes = {
      domain: normalizedDomain,
      op_type: "assign",
      assign_ns: (rest[0] as string[] | undefined) ?? [],
    };
  } else if (kind === "contacts") {
    const contact = rest[0] as RegistrantContact;
    const applyTo = (rest[1] as { applyTo?: ContactType[] } | undefined)
      ?.applyTo ?? ["owner", "billing", "tech"];
    attributes = {
      domain: normalizedDomain,
      data: "contact_info",
      affect_domains: "0",
      contact_set: {
        admin: toOpenSrsContact(contact),
        also_apply_to: applyTo,
      },
    };
  } else if (kind === "auto-renew") {
    attributes = {
      domain: normalizedDomain,
      data: "expire_action",
      affect_domains: "0",
      auto_renew: rest[0] ? "1" : "0",
      let_expire: rest[1] ? "1" : "0",
    };
  } else if (kind === "whois-privacy") {
    attributes = {
      domain: normalizedDomain,
      data: "whois_privacy_state",
      affect_domains: "0",
      state: rest[0] ? "enable" : "disable",
    };
  } else if (kind === "lock") {
    attributes = {
      domain: normalizedDomain,
      data: "status",
      lock_state: rest[0] ? "1" : "0",
    };
  } else {
    throw new Error(`Unsupported domain modification kind: ${kind}`);
  }

  const reply = await openSrsRequest(action, "DOMAIN", attributes);
  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    raw: reply.attributes,
  };
}

export async function sendTransferAuthCode(
  domain: string,
): Promise<TransferCommandResult> {
  const reply = await openSrsRequest("SEND_PASSWORD", "TRANSFER", {
    domain_name: domain.trim().toLowerCase(),
  });

  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    raw: reply.attributes,
  };
}

export async function cancelTransfer(
  options: { domain?: string; orderId?: string } = {},
): Promise<TransferCommandResult> {
  const { username } = credentials();
  const attributes: Record<string, unknown> = { reseller: username };

  if (options.orderId) {
    attributes.order_id = options.orderId.trim();
  } else if (options.domain) {
    attributes.domain = options.domain.trim().toLowerCase();
  } else {
    throw new Error("A transfer domain or order id is required.");
  }

  const reply = await openSrsRequest("CANCEL_TRANSFER", "TRANSFER", attributes);
  const orderIdValue = reply.attributes.order_id ?? reply.attributes.id;

  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    orderId:
      typeof orderIdValue === "string"
        ? orderIdValue.trim()
        : orderIdValue == null
          ? undefined
          : String(orderIdValue).trim(),
    raw: reply.attributes,
  };
}

export async function processTransfer(
  orderId: string,
): Promise<TransferCommandResult> {
  const { username } = credentials();
  const reply = await openSrsRequest("PROCESS_TRANSFER", "TRANSFER", {
    reseller: username,
    order_id: orderId.trim(),
  });

  const orderIdValue = reply.attributes.order_id ?? reply.attributes.id;

  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    orderId:
      typeof orderIdValue === "string"
        ? orderIdValue.trim()
        : orderIdValue == null
          ? undefined
          : String(orderIdValue).trim(),
    raw: reply.attributes,
  };
}

export async function getTransfersAway(
  filters: Record<string, string | number | boolean> = {},
): Promise<TransferCommandResult> {
  const reply = await openSrsRequest("GET_TRANSFERS_AWAY", "DOMAIN", filters);

  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    raw: reply.attributes,
  };
}

export async function transferDomain(
  domain: string,
  authCode: string,
  contacts: RegistrantContacts,
  account: RegistrantAccount,
  options: {
    whoisPrivacy?: boolean;
    legalType?: string;
    nameservers?: string[];
    autoRenew?: boolean;
    /** Existing profile domain to link the transferred domain to. */
    regDomain?: string;
  } = {},
): Promise<TransferDomainResult> {
  const attributes: Record<string, unknown> = {
    auto_renew: options.autoRenew ? "1" : "0",
    domain,
    reg_type: "transfer",
    reg_username: account.username,
    reg_password: account.password,
    auth_info: authCode,
    // The registrar applies the reseller's default tech contact.
    custom_tech_contact: "0",
    handle: "process",
    f_whois_privacy: options.whoisPrivacy ? "1" : "0",
    contact_set: {
      owner: toOpenSrsContact(contacts.owner),
      admin: toOpenSrsContact(contacts.admin),
      billing: toOpenSrsContact(contacts.billing),
    },
  };

  if (options.legalType) attributes.legal_type = options.legalType.trim();
  if (options.regDomain) attributes.reg_domain = options.regDomain;
  if ((options.nameservers ?? []).length > 0) {
    attributes.custom_transfer_nameservers = "1";
    attributes.nameserver_list = (options.nameservers ?? []).map(
      (name, index) => ({
        name: name.trim().toLowerCase(),
        sortorder: String(index + 1),
      }),
    );
  }

  const reply = await openSrsRequest("SW_REGISTER", "DOMAIN", attributes);
  const transferIdValue = reply.attributes.id;

  return {
    isSuccess: reply.isSuccess,
    responseCode: reply.responseCode,
    responseText: reply.responseText,
    orderId:
      typeof transferIdValue === "string"
        ? transferIdValue.trim()
        : transferIdValue == null
          ? ""
          : String(transferIdValue).trim(),
    account: reply.isSuccess ? account : undefined,
    raw: reply.attributes,
  };
}
