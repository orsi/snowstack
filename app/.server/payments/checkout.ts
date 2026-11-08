/**
 * Payment checkout flow.
 *
 * This module owns the app-level conversion from validated form input into the
 * Helcim request shape and then executes the checkout. Route handlers do the
 * HTTP-facing validation; this file handles the business logic.
 */
import {
  processHelcimPayment,
  type HelcimPaymentInput,
  type HelcimPaymentResult,
} from "../third-party/helcim";

export type PaymentResult = HelcimPaymentResult;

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
  const normalizedInput: HelcimPaymentInput = {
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
    billingAddress: options.billingAddress
      ? {
          firstName: options.billingAddress.firstName.trim(),
          lastName: options.billingAddress.lastName.trim(),
          address1: options.billingAddress.address1.trim(),
          address2: options.billingAddress.address2?.trim() || undefined,
          city: options.billingAddress.city.trim(),
          state: options.billingAddress.state?.trim() || undefined,
          postalCode: options.billingAddress.postalCode.trim(),
          country: options.billingAddress.country.trim().toUpperCase(),
        }
      : undefined,
  };

  return processHelcimPayment(normalizedInput);
}
