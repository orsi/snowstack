/**
 * Signup page and form action.
 *
 * The page collects name/email/password; the action performs the same-origin
 * check, parses form data, and delegates identity creation to the auth service.
 * On success it redirects to the requested returnTo path (or /dashboard) with
 * session cookies set.
 */
import { data, Form, Link, redirect, useSearchParams } from "react-router";
import type { Route } from "./+types/signup";
import { AuthError } from "../.server/auth/errors";
import { assertSameOrigin, setSessionCookies } from "../.server/auth/http";
import { clientIp } from "../.server/auth/rate-limit";
import { signup } from "../.server/auth/service";

export async function action({ request }: Route.ActionArgs) {
  try {
    assertSameOrigin(request);
    const form = await request.formData();
    const input = {
      name: form.get("name"),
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

    if (input.password !== form.get("confirmPassword")) {
      return data({ error: "Passwords do not match" }, { status: 400 });
    }

    const { session } = await signup(input, clientIp(request));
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
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <p className="mt-1 text-sm text-white/55">
        Use at least 12 characters for your password.
      </p>

      <Form method="post" className="mt-6 flex flex-col gap-4">
        {returnTo ? (
          <input type="hidden" name="returnTo" value={returnTo} />
        ) : null}
        <div className="flex flex-col">
          <label className="text-sm" htmlFor="name">
            Name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
            maxLength={100}
            className="rounded border bg-transparent px-2 py-1"
          />
        </div>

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
          <p role="alert" className="text-sm text-red-300">
            {actionData.error}
          </p>
        ) : null}

        <button
          type="submit"
          className="bg-frost-600 hover:bg-frost-500 cursor-pointer rounded px-2 py-1.5 text-white transition-colors"
        >
          Create account
        </button>
      </Form>

      <p className="mt-4 text-sm text-white/55">
        Already have an account?{" "}
        <Link to={`/login${returnToQuery}`}>Log in</Link>
      </p>
    </main>
  );
}
