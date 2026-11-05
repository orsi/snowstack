/**
 * Password reset request page.
 *
 * The UI deliberately presents one generic result because account existence is
 * private information. Only development builds surface a reset link directly.
 */
import { data, Form, Link } from "react-router";
import type { Route } from "./+types/password-reset";
import { AuthError } from "../.server/auth/errors";
import { assertSameOrigin } from "../.server/auth/http";
import { clientIp } from "../.server/auth/rate-limit";
import { requestPasswordReset } from "../.server/auth/service";

export async function action({ request }: Route.ActionArgs) {
  try {
    assertSameOrigin(request);
    const form = await request.formData();
    const email = form.get("email");

    const result = await requestPasswordReset(
      { email },
      clientIp(request),
      new URL(request.url).origin,
    );

    return data(
      {
        message:
          "If an account with that email exists, password reset instructions have been sent.",
        devResetUrl: result.devResetUrl,
      },
      { status: 200 },
    );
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
      <h1 className="text-2xl font-semibold">Reset your password</h1>
      <p className="mt-2 text-sm text-white/55">
        Enter your email and we'll send reset instructions.
      </p>

      <Form method="post" className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col">
          <label className="text-sm" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="rounded border bg-transparent px-2 py-1"
          />
        </div>

        {actionData && "error" in actionData ? (
          <p role="alert" className="text-maroon-300 text-sm">
            {actionData.error}
          </p>
        ) : null}

        {actionData && "message" in actionData ? (
          <div
            role="status"
            className="rounded border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm text-emerald-200"
          >
            <p>{actionData.message}</p>
            {actionData.devResetUrl ? (
              <a className="mt-2 block break-all" href={actionData.devResetUrl}>
                Development-only reset link: {actionData.devResetUrl}
              </a>
            ) : null}
          </div>
        ) : null}

        <button
          type="submit"
          className="bg-maroon-600 hover:bg-maroon-500 cursor-pointer rounded px-2 py-1.5 text-white transition-colors"
        >
          Send reset instructions
        </button>
      </Form>

      <p className="mt-4 text-sm text-white/55">
        Remembered it? <Link to="/login">Back to sign in</Link>
      </p>
    </main>
  );
}
