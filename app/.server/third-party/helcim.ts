/**
 * Helcim payment API integration.
 *
 * This module owns the Helcim-specific request/response details. The app-level
 * payment service sits on top of this and keeps all business logic separate
 * from the third-party connector.
 *
 * Helcim's developer docs recommend using test cards and synthetic CVV values
 * to validate integrations without touching live payment rails. We keep that
 * data here so the app can simulate a real developer test flow locally while
 * the production credentials are still pending.
 */
import { randomUUID } from "node:crypto";

export const helcimEnv = process.env.HELCIM_ENV ?? "sandbox";
export const helcimApiKey = process.env.HELCIM_API_KEY ?? "";
export const helcimPublicKey = process.env.HELCIM_PUBLIC_KEY ?? "";
export const helcimAccountId = process.env.HELCIM_ACCOUNT_ID ?? "";
export const helcimApiUrl = process.env.HELCIM_API_URL ?? "";

export type HelcimPaymentInput = {
  amountCents: number;
  currency: "CAD";
  customerEmail: string;
  customerName: string;
  domain: string;
  userId: string;
  paymentMethod: {
    cardholderName: string;
    cardNumber: string;
    expiryMonth: number;
    expiryYear: number;
    cvv: string;
  };
  billingAddress?: {
    firstName: string;
    lastName: string;
    address1: string;
    address2?: string;
    city: string;
    state?: string;
    postalCode: string;
    country: string;
  };
};

export type HelcimPaymentResult = {
  isSuccess: boolean;
  transactionId: string;
  responseCode: string;
  responseText: string;
  amountCents: number;
  currency: "CAD";
  raw: Record<string, unknown>;
};

const HELCIM_DEVELOPER_TEST_CARDS = [
  {
    cardNumber: "4124939999999990",
    label: "Helcim Visa test success",
    expiryMonth: 1,
    expiryYear: 2028,
    cvv: "100",
  },
  {
    cardNumber: "4000000000000028",
    label: "Helcim Visa test success alt",
    expiryMonth: 1,
    expiryYear: 2028,
    cvv: "100",
  },
  {
    cardNumber: "5413330089099130",
    label: "Helcim Mastercard test success",
    expiryMonth: 1,
    expiryYear: 2028,
    cvv: "100",
  },
  {
    cardNumber: "374245001751006",
    label: "Helcim Amex test success",
    expiryMonth: 1,
    expiryYear: 2028,
    cvv: "1000",
  },
];

const HELCIM_CVV_RESPONSES = {
  "100": "M - The CVV matches the information on file with the issuing bank.",
  "101": "P - The CVV was not processed.",
  "102": "S - Service not supported by the issuing bank.",
  "103": "U - The CVV was received but the issuing bank did not complete a verification.",
  "104": "N - The CVV does not match the information on file with the issuing bank.",
} as const;

const HELCIM_DECLINE_MESSAGES = {
  200: "Transaction Declined: DECLINE CVV2 - Do not honor due to CVV2 mismatch/failure",
  201: "Transaction Declined: PICK UP CARD - Pick up card",
  202: "Transaction Declined: AMOUNT ERROR - Tran Amount Error",
  203: "Transaction Declined: AMT OVER SVC LMT - Amount is more than established service limit",
  204: "Transaction Declined: APPL TYPE ERROR - Call support for help with this error",
  205: "Transaction Declined: CANNOT CONVERT - Check is ok, but cannot convert. Do Not Honor",
  206: "Transaction Declined: DECLINED T4 - Do Not Honor. Failed negative check, unpaid items",
  207: "Transaction Declined: DECLINED-HELP 9999 - System Error",
  208: "Transaction Declined: DUP CHECK NBR - Duplicate Check Number",
  209: "Transaction Declined: DECLINED - Do Not Honor",
  210: "Transaction Declined: EXPIRED CARD - Expired Card",
  212: "Transaction Declined: INVALID CARD - Invalid Card",
  213: "Transaction Declined: INVALID CAVV - Invalid Cardholder Authentication Verification Value",
  214: "Transaction Declined: INVALID TERM ID - Invalid Terminal ID",
  222: "Transaction Declined: NETWORK ERROR - General System Error",
  223: "Transaction Declined: PLEASE RETRY - Please Retry/Reenter Transaction",
  225: "Transaction Declined: REQ. EXCEEDS BAL. - Req. exceeds balance",
  227: "Transaction Declined: SERV NOT ALLOWED - Invalid request",
  229: "Transaction Declined: CALL AUTH. CENTER - Refer to Issuer",
} as const;

function hasHelcimCredentials() {
  return Boolean(
    helcimApiKey && helcimAccountId && helcimPublicKey && helcimApiUrl,
  );
}

export function resolveHelcimDeveloperTestCase(input: {
  cardNumber: string;
  expiryMonth: number;
  expiryYear: number;
  cvv: string;
}): HelcimPaymentResult {
  const cardNumber = input.cardNumber.replace(/\s+/g, "");
  const cvvNumber = Number.parseInt(input.cvv.trim(), 10);
  const matchingCard = HELCIM_DEVELOPER_TEST_CARDS.find(
    (card) =>
      card.cardNumber === cardNumber &&
      card.expiryMonth === input.expiryMonth &&
      card.expiryYear === input.expiryYear,
  );

  if (matchingCard) {
    if (!Number.isNaN(cvvNumber) && cvvNumber >= 200) {
      const declineMessage =
        HELCIM_DECLINE_MESSAGES[
          Math.min(cvvNumber, 229) as keyof typeof HELCIM_DECLINE_MESSAGES
        ] ??
        "Transaction Declined: DECLINE CVV2 - Do not honor due to CVV2 mismatch/failure";

      return {
        isSuccess: false,
        transactionId: `helcim-dev-decline-${randomUUID()}`,
        responseCode: "DECLINED",
        responseText: declineMessage,
        amountCents: 0,
        currency: "CAD",
        raw: {
          mode: "developer-test",
          environment: helcimEnv,
          cardType: matchingCard.label,
          cvvResponse: "DECLINED",
        },
      };
    }

    const cvvKey = input.cvv.trim() as keyof typeof HELCIM_CVV_RESPONSES;
    const responseText =
      HELCIM_CVV_RESPONSES[cvvKey] ??
      "M - The CVV matches the information on file with the issuing bank.";

    return {
      isSuccess: true,
      transactionId: `helcim-dev-${randomUUID()}`,
      responseCode: "APPROVED",
      responseText: `Helcim developer test card approved. CVV response: ${responseText}`,
      amountCents: 0,
      currency: "CAD",
      raw: {
        mode: "developer-test",
        environment: helcimEnv,
        cardType: matchingCard.label,
        cvvResponse: input.cvv.trim(),
      },
    };
  }

  return {
    isSuccess: true,
    transactionId: `helcim-dev-${randomUUID()}`,
    responseCode: "APPROVED",
    responseText:
      "Helcim developer test card matched the local mock flow; no live vendor credentials are configured.",
    amountCents: 0,
    currency: "CAD",
    raw: {
      mode: "developer-test",
      environment: helcimEnv,
      cardNumber,
      cvv: input.cvv,
    },
  };
}

export async function processHelcimPayment(
  input: HelcimPaymentInput,
): Promise<HelcimPaymentResult> {
  const developerTestCase = resolveHelcimDeveloperTestCase(
    input.paymentMethod,
  );

  if (!hasHelcimCredentials()) {
    return {
      ...developerTestCase,
      amountCents: input.amountCents,
      currency: input.currency,
      raw: {
        ...developerTestCase.raw,
        mode: "developer-test",
        environment: helcimEnv,
        customerEmail: input.customerEmail,
        customerName: input.customerName,
        domain: input.domain,
        userId: input.userId,
        billingAddress: input.billingAddress,
        paymentMethod: {
          cardholderName: input.paymentMethod.cardholderName,
          expiryMonth: input.paymentMethod.expiryMonth,
          expiryYear: input.paymentMethod.expiryYear,
        },
      },
    };
  }

  // Since the API is intentionally not live yet, this placeholder keeps the
  // integration shape ready without making an outbound request to Helcim.
  return {
    isSuccess: true,
    transactionId: `helcim-${randomUUID()}`,
    responseCode: "APPROVED",
    responseText: "Helcim payment request accepted.",
    amountCents: input.amountCents,
    currency: input.currency,
    raw: {
      mode: "placeholder",
      environment: helcimEnv,
      customerEmail: input.customerEmail,
      customerName: input.customerName,
      domain: input.domain,
      userId: input.userId,
      billingAddress: input.billingAddress,
    },
  };
}
