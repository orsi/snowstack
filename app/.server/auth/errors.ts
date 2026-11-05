/**
 * Error types shared by the auth service and route handlers.
 *
 * `AuthError` carries an HTTP-ish status code so routes can return a useful
 * response without leaking internal details. Unexpected errors are handled by
 * `errorResponse` in http.ts and logged server-side.
 */
export class AuthError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export function assertAuth(
  condition: unknown,
  status: number,
  message: string,
): asserts condition {
  if (!condition) throw new AuthError(status, message);
}
