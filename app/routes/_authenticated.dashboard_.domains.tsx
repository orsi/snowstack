/**
 * Domains list for the signed-in user.
 *
 * The list comes from the domain `list` service (populated at registration
 * time). Domains registered before expiry was known show an em dash until
 * "Refresh" pulls the registry dates via the general domain `get` operation.
 * The view is read-only apart from that refresh action.
 */
import { data, Form, Link } from "react-router";
import type { Route } from "./+types/_authenticated.dashboard_.domains";
import { getSessionUser } from "../.server/auth/service";
import { getDomain } from "../.server/domain/get";
import { listUserDomains } from "../.server/domain/list";

export function loader({ request }: Route.LoaderArgs) {
  const user = getSessionUser(request);
  if (!user) throw new Response(null, { status: 401 });

  return { domains: listUserDomains(user.id) };
}

export async function action({ request }: Route.ActionArgs) {
  const user = getSessionUser(request);
  if (!user) throw new Response(null, { status: 401 });

  const form = await request.formData();
  const domain = String(form.get("domain") ?? "")
    .trim()
    .toLowerCase();
  if (form.get("intent") !== "refresh" || !domain) {
    return data({ error: "Unknown action." }, { status: 400 });
  }

  try {
    const info = await getDomain({ domain, userId: user.id });
    if (!info) {
      return data({ error: "Not your domain." }, { status: 403 });
    }
    if (!info.isSuccess) {
      return data(
        {
          error: `Registrar (code ${info.responseCode}): ${info.responseText}`,
        },
        { status: 502 },
      );
    }
    return data({ refreshed: domain });
  } catch (error) {
    return data(
      { error: error instanceof Error ? error.message : "Refresh failed." },
      { status: 502 },
    );
  }
}

export default function Page({ loaderData, actionData }: Route.ComponentProps) {
  const { domains } = loaderData;

  return (
    <main className="m-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-2xl font-semibold">Your domains</h1>

      {actionData && "error" in actionData ? (
        <p role="alert" className="text-maroon-300 mt-4 text-sm">
          {actionData.error}
        </p>
      ) : null}

      {domains.length === 0 ? (
        <p className="mt-6 text-white/55">
          No domains yet.{" "}
          <Link to="/domains/search" className="underline">
            Search for one
          </Link>
          .
        </p>
      ) : (
        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="text-left text-white/45">
              <th className="pb-2 font-medium">Domain</th>
              <th className="pb-2 font-medium">Status</th>
              <th className="pb-2 font-medium">Registered</th>
              <th className="pb-2 font-medium">Expires</th>
              <th className="pb-2"></th>
            </tr>
          </thead>
          <tbody>
            {domains.map((row) => (
              <tr key={row.domain} className="border-t border-white/8">
                <td className="py-3 font-mono">{row.domain}</td>
                <td className="py-3 text-white/70">{row.status}</td>
                <td className="py-3 text-white/70">
                  {row.registered_at
                    ? new Date(row.registered_at * 1000)
                        .toISOString()
                        .slice(0, 10)
                    : "—"}
                </td>
                <td className="py-3 text-white/70">{row.expires_at ?? "—"}</td>
                <td className="py-3 text-right">
                  <Form method="post">
                    <input type="hidden" name="intent" value="refresh" />
                    <input type="hidden" name="domain" value={row.domain} />
                    <button
                      type="submit"
                      className="cursor-pointer rounded border border-white/10 px-2 py-1 text-xs text-white/60 transition-colors hover:border-white/25 hover:text-white"
                    >
                      Refresh
                    </button>
                  </Form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
