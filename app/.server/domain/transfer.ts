/**
 * Domain transfer workflow.
 */
import {
  cancelTransfer as openSrsCancelTransfer,
  getTransfersAway as openSrsGetTransfersAway,
  processTransfer as openSrsProcessTransfer,
  sendTransferAuthCode as openSrsSendTransferAuthCode,
  transferDomain as openSrsTransferDomain,
} from "../third-party/opensrs";
import { modifyDomain } from "./modify";
import type {
  RegistrantAccount,
  RegistrantContact,
  RegistrantContacts,
} from "./register";
import {
  generateRegistrantPassword,
  recordRegistrantProfile,
  resolveRegistrantIdentity,
} from "./registrant";
/**
 * A transfer with the app's defaults applied and its values normalized.
 */

export type DomainTransfer = {
  domain: string;
  authCode: string;
  /** The registrant, applied to every contact role the app collects. */
  contacts: RegistrantContacts;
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

export async function transferDomain(
  domain: string,
  authCode: string,
  contact: RegistrantContact,
  userId: string,
  userEmail: string,
  options: {
    whoisPrivacy?: boolean;
    legalType?: string;
    nameservers?: string[];
    autoRenew?: boolean;
  } = {},
): Promise<TransferDomainResult> {
  const normalizedDomain = domain.trim().toLowerCase();

  // Reuse the OpenSRS registrant profile recorded for this user when one
  // exists; reg_domain links the transferred domain to it. The password is
  // never stored, so a fresh one is generated for every registrar call.
  const identity = resolveRegistrantIdentity(userId, userEmail);
  const account: RegistrantAccount = {
    username: identity.username,
    password: generateRegistrantPassword(),
  };

  const result = await openSrsTransferDomain(
    normalizedDomain,
    authCode.trim(),
    {
      owner: contact,
      admin: contact,
      billing: contact,
    },
    account,
    {
      whoisPrivacy: options.whoisPrivacy ?? false,
      legalType: options.legalType?.trim() || undefined,
      nameservers: (options.nameservers ?? []).map((name) =>
        name.trim().toLowerCase(),
      ),
      autoRenew: options.autoRenew ?? false,
      regDomain: identity.regDomain,
    },
  );

  if (result.isSuccess && !identity.hasProfile) {
    // The transfer already happened at the registrar; don't mask that behind
    // a local bookkeeping failure. The transferred domain owns the OpenSRS
    // profile, so it becomes this user's reg_domain candidate.
    try {
      recordRegistrantProfile(userId, userEmail, normalizedDomain);
    } catch (error) {
      console.error(
        "[domains] failed to record OpenSRS registrant profile",
        error,
      );
    }
  }

  return result;
}
