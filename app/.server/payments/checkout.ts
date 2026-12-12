/**
 * Placeholder payment checkout flow.
 *
 * Converts validated registration form input into a provider-neutral
 * placeholder result. This module must not be described as real payment
 * processing.
 */
import {
  processPlaceholderPayment,
  type PlaceholderPaymentInput,
  type PlaceholderPaymentResult,
} from "./placeholder";

export type PaymentResult = PlaceholderPaymentResult;

export async function processCheckout(
  amountCents: number,
  currency: "CAD",
  domain: string,
  userId: string,
  paymentMethod: {
    cardholderName: string;
    cardNumber: string;
    expiryMonth: number;
    expiryYear: number;
    cvv: string;
  },
  options: {
    customerName?: string;
    customerEmail?: string;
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
  } = {},
): Promise<PaymentResult> {
  const normalizedInput: PlaceholderPaymentInput = {
    amountCents,
    currency,
    customerEmail: (options.customerEmail ?? "").trim(),
    customerName: (options.customerName ?? "").trim(),
    domain: domain.trim().toLowerCase(),
    userId,
    paymentMethod: {
      cardholderName: paymentMethod.cardholderName.trim(),
      cardNumber: paymentMethod.cardNumber.replace(/\s+/g, ""),
      expiryMonth: paymentMethod.expiryMonth,
      expiryYear: paymentMethod.expiryYear,
      cvv: paymentMethod.cvv.trim(),
    },
    billingAddress: options.billingAddress,
  };

  return processPlaceholderPayment(normalizedInput);
}
