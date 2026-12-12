/*
 * ⚠️ EXPERIMENT WARNING — UNFINISHED
 * Password reset email delivery is intentionally incomplete. This module only
 * logs reset links in development and does not send email in production.
 * A real implementation must use a reviewed mail provider and must never log
 * or expose reset secrets outside the delivery mechanism.
 */
/**
 * Password reset email placeholder.
 *
 * Development logs/returns the reset link so the flow can be tested without an
 * SMTP/API integration. Production intentionally does nothing rather than
 * silently logging a secret; wire this to the provider before relying on it.
 */
export type PasswordResetMessage = {
  to: string;
  resetUrl: string;
};

export async function sendPasswordResetEmail({
  to,
  resetUrl,
}: PasswordResetMessage) {
  if (process.env.NODE_ENV === "production") {
    console.warn(
      `[auth] Password reset email for ${to} was not sent: email delivery is not configured.`,
    );
    return;
  }

  console.info(`[auth] Password reset link for ${to}: ${resetUrl}`);
}
