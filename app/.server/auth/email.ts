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
