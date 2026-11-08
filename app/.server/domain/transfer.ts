/**
 * Domain transfer workflow.
 */
import { randomBytes } from "node:crypto";
import {
  cancelTransfer as openSrsCancelTransfer,
  getTransfersAway as openSrsGetTransfersAway,
  processTransfer as openSrsProcessTransfer,
  sendTransferAuthCode as openSrsSendTransferAuthCode,
  transferDomain as openSrsTransferDomain,
} from "../third-party/opensrs";
import { modifyDomain } from "./modify";
import {
  TECHNICAL_CONTACT,
  type ContactType,
  type RegistrantAccount,
  type RegistrantContact,
} from "./register";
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

export type TransferCommandResult = {
  isSuccess: boolean;
  responseCode: string;
  responseText: string;
  orderId?: string;
  raw: Record<string, unknown>;
};

export function lockDomain(domain: string): Promise<TransferCommandResult> {
  return modifyDomain(domain, "lock", true).then((result) => ({
    isSuccess: result.isSuccess,
    responseCode: result.responseCode,
    responseText: result.responseText,
    raw: result.raw,
  }));
}

export function unlockDomain(domain: string): Promise<TransferCommandResult> {
  return modifyDomain(domain, "lock", false).then((result) => ({
    isSuccess: result.isSuccess,
    responseCode: result.responseCode,
    responseText: result.responseText,
    raw: result.raw,
  }));
}

export function requestTransferAuthCode(
  domain: string,
): Promise<TransferCommandResult> {
  return openSrsSendTransferAuthCode(domain.trim().toLowerCase()).then(
    (result) => ({
      isSuccess: result.isSuccess,
      responseCode: result.responseCode,
      responseText: result.responseText,
      raw: result.raw,
    }),
  );
}

export function cancelTransfer(
  domainOrOrderId: string,
  options: { domain?: string; orderId?: string } = {},
): Promise<TransferCommandResult> {
  const orderId = options.orderId?.trim() || undefined;
  const domain = options.domain?.trim().toLowerCase() || undefined;

  return openSrsCancelTransfer({
    domain: domain ?? domainOrOrderId.trim().toLowerCase(),
    orderId: orderId ?? undefined,
  }).then((result) => ({
    isSuccess: result.isSuccess,
    responseCode: result.responseCode,
    responseText: result.responseText,
    orderId: result.orderId,
    raw: result.raw,
  }));
}

export function processTransfer(
  orderId: string,
): Promise<TransferCommandResult> {
  return openSrsProcessTransfer(orderId.trim()).then((result) => ({
    isSuccess: result.isSuccess,
    responseCode: result.responseCode,
    responseText: result.responseText,
    orderId: result.orderId,
    raw: result.raw,
  }));
}

export function getTransfersAway(
  filters: Record<string, string | number | boolean> = {},
): Promise<TransferCommandResult> {
  return openSrsGetTransfersAway(filters).then((result) => ({
    isSuccess: result.isSuccess,
    responseCode: result.responseCode,
    responseText: result.responseText,
    raw: result.raw,
  }));
}

export function transferDomain(
  domain: string,
  authCode: string,
  contact: RegistrantContact,
  options: {
    whoisPrivacy?: boolean;
    legalType?: string;
    nameservers?: string[];
    autoRenew?: boolean;
  } = {},
): Promise<TransferDomainResult> {
  const normalizedDomain = domain.trim().toLowerCase();

  const account: RegistrantAccount = {
    username: `u${randomBytes(6).toString("hex")}`.slice(0, 12),
    password: randomBytes(9)
      .toString("base64url")
      .replaceAll("-", "x")
      .replaceAll("_", "x")
      .slice(0, 14),
  };

  return openSrsTransferDomain(
    normalizedDomain,
    authCode.trim(),
    {
      owner: contact,
      admin: contact,
      billing: contact,
      tech: TECHNICAL_CONTACT,
    },
    account,
    {
      whoisPrivacy: options.whoisPrivacy ?? false,
      legalType: options.legalType?.trim() || undefined,
      nameservers: (options.nameservers ?? []).map((name) =>
        name.trim().toLowerCase(),
      ),
      autoRenew: options.autoRenew ?? false,
    },
  );
}
