/**
 * Login page and form action.
 *
 * The action keeps transport/validation here and credential rules in the
 * service. Errors are returned to the page as neutral messages rather than
 * revealing whether an email is registered.
 */
import { data, Form, Link, redirect, useSearchParams } from "react-router";
import type { Route } from "./+types/login";
import { AuthError } from "../.server/auth/errors";
import { assertSameOrigin, setSessionCookies } from "../.server/auth/http";
import { clientIp } from "../.server/auth/rate-limit";
import { login } from "../.server/auth/service";

export async function action({ request }: Route.ActionArgs) {
  try {
    assertSameOrigin(request);
    const form = await request.formData();
    const input = {
      email: form.get("email"),
      password: form.get("password"),
    };
    const returnToParam = form.get("returnTo");
    const returnTo =
      typeof returnToParam === "string" &&
      returnToParam.startsWith("/") &&
      !returnToParam.startsWith("//")
        ? returnToParam
        : "/dashboard";

    const { session } = await login(input, clientIp(request));
    const headers = new Headers();
    setSessionCookies(headers, session);
    return redirect(returnTo, { headers });
  } catch (error) {
    if (error instanceof AuthError) {
      return data({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}

export default function Page({ actionData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get("returnTo") ?? "";
  const returnToQuery = returnTo
    ? `?returnTo=${encodeURIComponent(returnTo)}`
    : "";

  return (
    <main className="m-auto w-full max-w-sm px-4 py-12">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <Form method="post" className="mt-6 flex flex-col gap-4">
        {returnTo ? (
          <input type="hidden" name="returnTo" value={returnTo} />
        ) : null}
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

        <div className="flex flex-col">
          <label className="text-sm" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="rounded border bg-transparent px-2 py-1"
          />
          <Link className="mt-1 text-right text-xs" to="/password-reset">
            Forgot password?
          </Link>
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
          Sign in
        </button>
      </Form>

      <p className="mt-4 text-sm text-white/55">
        No account yet? <Link to={`/signup${returnToQuery}`}>Create one</Link>
      </p>
    </main>
  );
}
