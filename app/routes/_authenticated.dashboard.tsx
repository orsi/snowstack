/**
 * Authenticated dashboard.
 *
 * The parent `_authenticated` pathless layout verifies the session and supplies
 * it through Outlet context, so this page reads the user from context rather
 * than trusting a cookie or duplicating the guard. The action remains here
 * because signing out is specific to this page's UI. It still verifies the
 * session and Origin before revoking it.
 */
import { RefreshCw } from "lucide-react";
import {
  data,
  Form,
  Link,
  redirect,
  useFetcher,
  useOutletContext,
} from "react-router";
import type { Route } from "./+types/_authenticated.dashboard";
import type { AuthenticatedOutletContext } from "./_authenticated";
import { getSessionUser, logout } from "../.server/auth/service";
import { assertSameOrigin, clearSessionCookies } from "../.server/auth/http";
import { getDomain } from "../.server/domain/get";
import { listUserDomains } from "../.server/domain/list";
import { revokeDomain } from "../.server/domain/revoke";
import {
  lockDomain,
  transferDomain,
  unlockDomain,
} from "../.server/domain/transfer";

export async function loader({ request }: Route.LoaderArgs) {
  const user = getSessionUser(request);
  if (!user) throw redirect("/login");

  const domains = listUserDomains(user.id);
  const trackedDomains = await Promise.all(
    domains.map(async (row) => {
      const info = await getDomain(row.domain, user.id);
      const status =
        info?.lockState == null
          ? "registered"
          : info.lockState
            ? "locked"
            : "unlocked";

      return {
        ...row,
        lockState: info?.lockState ?? null,
        status,
      };
    }),
  );

  return {
    user,
    domains: trackedDomains,
  };
}

export async function action({ request }: Route.ActionArgs) {
  const user = getSessionUser(request);
  if (!user) throw redirect("/login");

  const form = await request.formData();
  const intentValue = form.get("intent");
  const intent = typeof intentValue === "string" ? intentValue : "";
  const rawDomain = form.get("domain");

  if (intent === "logout") {
    if (request.method !== "POST") {
      return new Response("Method not allowed", {
        status: 405,
        headers: { Allow: "POST" },
      });
    }

    assertSameOrigin(request);
    logout(request);

    const headers = new Headers({ "Cache-Control": "no-store" });
    clearSessionCookies(headers);
    return redirect("/", { headers });
  }

  if (typeof rawDomain !== "string") {
    return data({ error: "Unknown action." }, { status: 400 });
  }

  const domain = rawDomain.trim().toLowerCase();
  if (!domain) {
    return data({ error: "Unknown action." }, { status: 400 });
  }

  if (intent === "refresh") {
    try {
      const info = await getDomain(domain, user.id);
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

  if (intent === "revoke") {
    try {
      const domains = listUserDomains(user.id);
      const matchingDomain = domains.find((row) => row.domain === domain);

      if (!matchingDomain) {
        return data({ error: "Not your domain." }, { status: 403 });
      }

      const result = await revokeDomain(domain, user.id, {
        notes: `Requested from dashboard by ${user.email}`,
      });

      if (!result.isSuccess) {
        return data(
          {
            error: `Revoke failed (code ${result.responseCode}): ${result.responseText}`,
          },
          { status: 502 },
        );
      }

      return data({ revoked: domain, revokeResponse: result.responseText });
    } catch (error) {
      return data(
        { error: error instanceof Error ? error.message : "Revoke failed." },
        { status: 502 },
      );
    }
  }

  if (intent === "unlock" || intent === "lock") {
    try {
      const result =
        intent === "lock"
          ? await lockDomain(domain)
          : await unlockDomain(domain);
      if (!result.isSuccess) {
        return data(
          {
            error: `${intent === "lock" ? "Lock" : "Unlock"} failed (code ${result.responseCode}): ${result.responseText}`,
          },
          { status: 502 },
        );
      }
      return data({
        [intent === "lock" ? "locked" : "unlocked"]: domain,
        [intent === "lock" ? "lockResponse" : "unlockResponse"]:
          result.responseText,
      });
    } catch (error) {
      return data(
        {
          error:
            error instanceof Error
              ? error.message
              : `${intent === "lock" ? "Lock" : "Unlock"} failed.`,
        },
        { status: 502 },
      );
    }
  }

  if (intent === "transfer-in") {
    const rawAuthCode = form.get("auth_code");
    if (typeof rawAuthCode !== "string") {
      return data(
        { error: "Authorization code is required." },
        { status: 400 },
      );
    }

    const authCode = rawAuthCode.trim();
    if (!authCode) {
      return data(
        { error: "Authorization code is required." },
        { status: 400 },
      );
    }

    const [firstName, ...rest] = user.name.trim().split(/\s+/);
    const lastName = rest.join(" ") || "User";

    const contact = {
      firstName: (firstName || "Registrant").toString().trim(),
      lastName: lastName.toString().trim(),
      orgName: undefined,
      email: user.email.toString().trim(),
      phone: "+1.5550101010".toString().trim(),
      address1: "1 Example Street".toString().trim(),
      address2: undefined,
      city: "Toronto".toString().trim(),
      state: "ON".toString().trim(),
      postalCode: "M5V 2T6".toString().trim(),
      country: "CA".toString().trim().toUpperCase(),
    };
    try {
      const result = await transferDomain(
        domain,
        authCode,
        contact,
        user.id,
        user.email,
        {
          whoisPrivacy: false,
          autoRenew: false,
        },
      );

      if (!result.isSuccess) {
        return data(
          {
            error: `Transfer failed (code ${result.responseCode}): ${result.responseText}`,
          },
          { status: 502 },
        );
      }

      return data({
        transferRequested: domain,
        transferResponse:
          result.responseText || `Transfer request submitted for ${domain}.`,
      });
    } catch (error) {
      return data(
        {
          error:
            error instanceof Error ? error.message : "Transfer request failed.",
        },
        { status: 502 },
      );
    }
  }

  return data({ error: "Unknown action." }, { status: 400 });
}

export default function Dashboard({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { user } = useOutletContext<AuthenticatedOutletContext>();
  const { domains } = loaderData;
  const refreshFetcher = useFetcher();
  const revokeFetcher = useFetcher();
  const unlockFetcher = useFetcher();
  const logoutFetcher = useFetcher();

  const submitLogout = () => {
    logoutFetcher.submit({ intent: "logout" }, { method: "post" });
  };

  const submitRowAction = (
    intent: "refresh" | "revoke" | "unlock" | "lock",
    domain: string,
  ) => {
    if (intent === "refresh") {
      refreshFetcher.submit({ intent, domain }, { method: "post" });
      return;
    }

    if (intent === "revoke") {
      const confirmed = window.confirm(
        `Are you sure you want to revoke ${domain}? This action cannot be undone.`,
      );
      if (!confirmed) {
        return;
      }

      revokeFetcher.submit({ intent, domain }, { method: "post" });
      return;
    }

    if (intent === "unlock" || intent === "lock") {
      unlockFetcher.submit({ intent, domain }, { method: "post" });
      return;
    }
  };

  const fetcherError =
    (refreshFetcher.data &&
    typeof refreshFetcher.data === "object" &&
    "error" in refreshFetcher.data
      ? refreshFetcher.data.error
      : undefined) ??
    (revokeFetcher.data &&
    typeof revokeFetcher.data === "object" &&
    "error" in revokeFetcher.data
      ? revokeFetcher.data.error
      : undefined) ??
    (unlockFetcher.data &&
    typeof unlockFetcher.data === "object" &&
    "error" in unlockFetcher.data
      ? unlockFetcher.data.error
      : undefined);

  const revokeMessage =
    revokeFetcher.data &&
    typeof revokeFetcher.data === "object" &&
    "revoked" in revokeFetcher.data
      ? revokeFetcher.data.revokeResponse ||
        `Revocation requested for ${revokeFetcher.data.revoked}.`
      : undefined;

  const unlockMessage =
    unlockFetcher.data &&
    typeof unlockFetcher.data === "object" &&
    "unlocked" in unlockFetcher.data
      ? unlockFetcher.data.unlockResponse ||
        `Unlock requested for ${unlockFetcher.data.unlocked}.`
      : undefined;

  return (
    <main className="m-auto w-full max-w-3xl px-6 py-12">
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

      <section className="mt-8 rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">Your domains</h2>
          <Link
            to="/domains/search"
            className="text-maroon-300 hover:text-maroon-200 text-sm"
          >
            Search for a domain
          </Link>
        </div>

        {fetcherError ? (
          <p role="alert" className="text-maroon-300 mt-4 text-sm">
            {fetcherError}
          </p>
        ) : null}

        {revokeMessage ? (
          <p className="mt-4 text-sm text-white/70">{revokeMessage}</p>
        ) : null}

        {unlockMessage ? (
          <p className="mt-4 text-sm text-white/70">{unlockMessage}</p>
        ) : null}

        {domains.length === 0 ? (
          <p className="mt-4 text-white/55">
            No domains yet.{" "}
            <Link to="/domains/search" className="underline">
              Search for one
            </Link>
            .
          </p>
        ) : (
          <div className="mt-4 overflow-hidden rounded-lg border border-white/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/[0.02] text-white/55">
                <tr>
                  <th className="px-3 py-2 font-medium">Domain</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Registered</th>
                  <th className="px-3 py-2 font-medium">Expires</th>
                  <th className="px-3 py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {domains.map((row) => {
                  const isLocked = row.lockState === true;
                  const isUnlocked = row.lockState === false;
                  const refreshPending =
                    refreshFetcher.state === "submitting" &&
                    refreshFetcher.formData?.get("domain") === row.domain;
                  const revokePending =
                    revokeFetcher.state === "submitting" &&
                    revokeFetcher.formData?.get("domain") === row.domain;
                  const lockPending =
                    unlockFetcher.state === "submitting" &&
                    unlockFetcher.formData?.get("domain") === row.domain;
                  const actionDisabled =
                    lockPending || refreshPending || revokePending;
                  const statusLabel =
                    row.lockState == null
                      ? "registered"
                      : row.lockState
                        ? "locked"
                        : "unlocked";

                  return (
                    <tr key={row.domain} className="border-t border-white/8">
                      <td className="px-3 py-3 font-mono">{row.domain}</td>
                      <td className="px-3 py-3 text-white/70">{statusLabel}</td>
                      <td className="px-3 py-3 text-white/70">
                        {row.registered_at
                          ? new Date(row.registered_at * 1000)
                              .toISOString()
                              .slice(0, 10)
                          : "—"}
                      </td>
                      <td className="px-3 py-3 text-white/70">
                        {row.expires_at ?? "—"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {isLocked ? (
                            <button
                              type="button"
                              onClick={() =>
                                submitRowAction("unlock", row.domain)
                              }
                              disabled={actionDisabled}
                              className="cursor-pointer rounded border border-white/10 px-2 py-1 text-xs whitespace-nowrap text-white/60 transition-colors hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Unlock
                            </button>
                          ) : null}

                          {isUnlocked ? (
                            <button
                              type="button"
                              onClick={() =>
                                submitRowAction("lock", row.domain)
                              }
                              disabled={actionDisabled}
                              className="cursor-pointer rounded border border-white/10 px-2 py-1 text-xs whitespace-nowrap text-white/60 transition-colors hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Lock
                            </button>
                          ) : null}

                          <button
                            type="button"
                            onClick={() =>
                              submitRowAction("revoke", row.domain)
                            }
                            disabled={actionDisabled}
                            className="border-maroon-500/50 bg-maroon-500/10 text-maroon-200 hover:border-maroon-400 hover:text-maroon-100 cursor-pointer rounded border px-2 py-1 text-xs whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/5 disabled:text-white/35 disabled:hover:border-white/10 disabled:hover:text-white/35"
                          >
                            Revoke
                          </button>

                          <button
                            type="button"
                            aria-label={`Refresh ${row.domain}`}
                            title="Refresh"
                            onClick={() =>
                              submitRowAction("refresh", row.domain)
                            }
                            disabled={actionDisabled || revokePending}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-white/10 text-white/60 transition-colors hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-8 rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-xl font-semibold">Transfer a domain in</h2>
        <p className="mt-2 text-sm text-white/55">
          Enter the domain and the authorization code from the current owner.
        </p>

        {actionData &&
        typeof actionData === "object" &&
        "error" in actionData ? (
          <p role="alert" className="text-maroon-300 mt-4 text-sm">
            {actionData.error}
          </p>
        ) : null}

        {actionData &&
        typeof actionData === "object" &&
        "transferRequested" in actionData ? (
          <p className="mt-4 text-sm text-white/70">
            {actionData.transferResponse ||
              `Transfer request submitted for ${actionData.transferRequested}.`}
          </p>
        ) : null}

        <Form method="post" className="mt-4 space-y-3">
          <input type="hidden" name="intent" value="transfer-in" />
          <div className="grid gap-3 md:grid-cols-[1.4fr_1fr]">
            <input
              type="text"
              name="domain"
              placeholder="example.ca"
              className="rounded border border-white/10 bg-transparent px-3 py-2 text-sm outline-none"
            />
            <input
              type="text"
              name="auth_code"
              placeholder="authorization code"
              className="rounded border border-white/10 bg-transparent px-3 py-2 text-sm outline-none"
            />
          </div>
          <button
            type="submit"
            className="border-maroon-500/50 bg-maroon-500/10 text-maroon-200 hover:border-maroon-400 hover:text-maroon-100 cursor-pointer rounded border px-4 py-2 text-sm transition-colors"
          >
            Request transfer
          </button>
        </Form>
      </section>
    </main>
  );
}
