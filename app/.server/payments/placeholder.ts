/**
 * Provider-neutral placeholder payment integration.
 *
 * This module intentionally does not make outbound requests or store card
 * details. It provides a predictable success/decline shape for learning and
 * local UI development only.
 */
import { randomUUID } from "node:crypto";

export type PlaceholderPaymentInput = {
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

export type PlaceholderPaymentResult = {
  isSuccess: boolean;
  transactionId: string;
  responseCode: string;
  responseText: string;
  amountCents: number;
  currency: "CAD";
  raw: Record<string, unknown>;
};

export async function processPlaceholderPayment(
  input: PlaceholderPaymentInput,
): Promise<PlaceholderPaymentResult> {
  const cvvNumber = Number.parseInt(input.paymentMethod.cvv.trim(), 10);
  const isDeclined = !Number.isNaN(cvvNumber) && cvvNumber >= 200;

  if (isDeclined) {
    return {
      isSuccess: false,
      transactionId: `placeholder-decline-${randomUUID()}`,
      responseCode: "DECLINED",
      responseText: "Placeholder payment declined.",
      amountCents: input.amountCents,
      currency: input.currency,
      raw: {
        mode: "placeholder",
        domain: input.domain,
        userId: input.userId,
      },
    };
  }

  return {
    isSuccess: true,
    transactionId: `placeholder-${randomUUID()}`,
    responseCode: "APPROVED",
    responseText: "Placeholder payment approved.",
    amountCents: input.amountCents,
    currency: input.currency,
    raw: {
      mode: "placeholder",
      domain: input.domain,
      userId: input.userId,
    },
  };
}
