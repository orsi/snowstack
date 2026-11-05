/**
 * Set-new-password page for the token link sent during recovery.
 *
 * The token travels in the URL because it must be carried out-of-band; the
 * server stores only its hash and marks it used after a successful reset.
 */
import { data, Form, Link, redirect } from "react-router";
import type { Route } from "./+types/password-reset_.$token";
import { AuthError } from "../.server/auth/errors";
import { assertSameOrigin, clearSessionCookies } from "../.server/auth/http";
import { clientIp } from "../.server/auth/rate-limit";
import { confirmPasswordReset } from "../.server/auth/service";

export async function action({ request, params }: Route.ActionArgs) {
  try {
    assertSameOrigin(request);
    const token = params.token;
    if (!token) throw new AuthError(400, "Invalid or expired reset link");

    const form = await request.formData();
    if (form.get("password") !== form.get("confirmPassword")) {
      return data({ error: "Passwords do not match" }, { status: 400 });
    }

    await confirmPasswordReset(token, form.get("password"), clientIp(request));

    const headers = new Headers();
    clearSessionCookies(headers);
    return redirect("/login", { headers });
  } catch (error) {
    if (error instanceof AuthError) {
      return data({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}

export default function Page({ actionData }: Route.ComponentProps) {
  return (
    <main className="m-auto w-full max-w-sm px-4 py-12">
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      <p className="mt-2 text-sm text-white/55">
        This link can be used once and expires shortly.
      </p>

      <Form method="post" className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col">
          <label className="text-sm" htmlFor="password">
            New password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={1024}
            className="rounded border bg-transparent px-2 py-1"
          />
        </div>

        <div className="flex flex-col">
          <label className="text-sm" htmlFor="confirmPassword">
            Confirm password
          </label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={1024}
            className="rounded border bg-transparent px-2 py-1"
          />
        </div>

        {actionData?.error ? (
          <p role="alert" className="text-maroon-300 text-sm">
            {actionData.error}
          </p>
        ) : null}

        <button
          type="submit"
          className="bg-maroon-600 hover:bg-maroon-500 cursor-pointer rounded px-2 py-1.5 text-white transition-colors"
        >
          Update password
        </button>
      </Form>

      <p className="mt-4 text-sm text-white/55">
        Need a new link? <Link to="/password-reset">Request one</Link>
      </p>
    </main>
  );
}
