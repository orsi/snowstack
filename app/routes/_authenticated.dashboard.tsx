/**
 * Authenticated dashboard.
 *
 * The parent `_authenticated` pathless layout verifies the session and supplies
 * it through Outlet context, so this page reads the user from context rather
 * than trusting a cookie or duplicating the guard. The action remains here
 * because signing out is specific to this page's UI. It still verifies the
 * session and Origin before revoking it.
 */
import { Form, redirect, useOutletContext } from "react-router";
import type { Route } from "./+types/_authenticated.dashboard";
import type { AuthenticatedOutletContext } from "./_authenticated";
import { getSessionUser, logout } from "../.server/auth/service";
import { assertSameOrigin, clearSessionCookies } from "../.server/auth/http";

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: "POST" },
    });
  }

  assertSameOrigin(request);

  // Do not clear cookies/log out an anonymous caller; redirect to login instead.
  const user = getSessionUser(request);
  if (!user) throw redirect("/login");

  logout(request);

  const headers = new Headers({ "Cache-Control": "no-store" });
  clearSessionCookies(headers);
  return redirect("/", { headers });
}

export default function Dashboard() {
  const { user } = useOutletContext<AuthenticatedOutletContext>();

  return (
    <main className="m-auto w-full max-w-2xl px-6 py-12">
      <p className="text-maroon-400 font-mono text-xs tracking-[0.2em] uppercase">
        authenticated session
      </p>
      <h1 className="mt-2 text-3xl font-semibold">Welcome, {user.name}</h1>
      <p className="mt-2 text-white/55">{user.email}</p>

      <section className="mt-8 rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="font-semibold">Auth service</h2>
        <p className="mt-1 text-sm text-white/55">
          Your access and refresh JWTs are stored in HttpOnly cookies. Access
          tokens expire after 15 minutes; refresh tokens rotate on use and last
          30 days.
        </p>
      </section>

      <Form method="post" className="mt-6">
        <button
          type="submit"
          className="cursor-pointer rounded border border-white/10 px-4 py-2 text-sm text-white/65 transition-colors hover:border-white/25 hover:text-white"
        >
          Sign out
        </button>
      </Form>
    </main>
  );
}
