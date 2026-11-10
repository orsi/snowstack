/**
 * Authenticated dashboard.
 *
 * The parent `_authenticated` pathless layout verifies the session and supplies
 * it through Outlet context, so this page reads the user from context rather
 * than trusting a cookie or duplicating the guard. The action remains here
 * because signing out is specific to this page's UI. It still verifies the
 * session and Origin before revoking it.
 */
import { Check, Copy, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  data,
  Form,
  Link,
  redirect,
  useFetcher,
  useOutletContext,
  useRevalidator,
} from "react-router";
import type { Route } from "./+types/_authenticated.dashboard";
import type { AuthenticatedOutletContext } from "./_authenticated";
import { getSessionUser, logout } from "../.server/auth/service";
import { assertSameOrigin, clearSessionCookies } from "../.server/auth/http";
import {
  getDomain,
  getDomainAuthCode,
  getUserDomains,
  userOwnsDomain,
} from "../.server/domain/get";
import { revokeDomain } from "../.server/domain/revoke";
import {
  lockDomain,
  transferDomain,
  unlockDomain,
} from "../.server/domain/transfer";

const DOMAINS_PAGE_SIZE = 5;

export async function loader({ request }: Route.LoaderArgs) {
  const user = getSessionUser(request);
  if (!user) throw redirect("/login");

  const url = new URL(request.url);
  const pageParam = url.searchParams.get("page");
  const limitParam = url.searchParams.get("limit");
  const page = pageParam ? Number(pageParam) : 0;
  const limit = limitParam ? Number(limitParam) : DOMAINS_PAGE_SIZE;

  if (!Number.isInteger(page) || page < 0) {
    throw new Response("Page must be a non-negative integer.", { status: 400 });
  }
  if (limit !== DOMAINS_PAGE_SIZE) {
    throw new Response(`Limit must be ${DOMAINS_PAGE_SIZE}.`, { status: 400 });
  }

  const { domains, total } = await getUserDomains(user.id, page, limit);

  return {
    user,
    domains,
    page,
    limit,
    total,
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
      if (!userOwnsDomain(user.id, domain)) {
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

  if (intent === "set-auto-renew") {
    try {
      const info = await getDomain(domain, user.id);
      if (!info) {
        return data({ error: "Not your domain." }, { status: 403 });
      }
      const rawValue = form.get("autoRenew");
      const autoRenew = rawValue === "1" || rawValue === "true";
      const { modifyDomain } = await import("../.server/domain/modify");
      const result = await modifyDomain(
        domain,
        "auto-renew",
        autoRenew,
        info.letExpire,
      );
      if (!result.isSuccess) {
        return data(
          {
            error: `Could not update auto-renew (code ${result.responseCode}): ${result.responseText}`,
          },
          { status: 502 },
        );
      }
      return data({
        autoRenewUpdated: domain,
        autoRenew,
        autoRenewResponse: result.responseText,
      });
    } catch (error) {
      return data(
        {
          error:
            error instanceof Error
              ? error.message
              : "Could not update auto-renew.",
        },
        { status: 502 },
      );
    }
  }

  if (intent === "get-auth-code") {
    try {
      const result = await getDomainAuthCode(domain, user.id);
      if (!result) {
        return data({ error: "Not your domain." }, { status: 403 });
      }
      if (!result.isSuccess) {
        return data(
          {
            error: `Could not get auth code (code ${result.responseCode}): ${result.responseText}`,
          },
          { status: 502 },
        );
      }
      if (!result.authCode) {
        return data(
          { error: "The registrar did not return an auth code." },
          { status: 502 },
        );
      }
      return data({ authCodeDomain: domain, authCode: result.authCode });
    } catch (error) {
      return data(
        {
          error:
            error instanceof Error ? error.message : "Could not get auth code.",
        },
        { status: 502 },
      );
    }
  }

  if (intent === "unlock" || intent === "lock") {
    try {
      if (!userOwnsDomain(user.id, domain)) {
        return data({ error: "Not your domain." }, { status: 403 });
      }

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
  const { domains, page, limit, total } = loaderData;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const hasPreviousPage = page > 0;
  const hasNextPage = page + 1 < totalPages;
  let emptyMessage = (
    <p className="mt-4 text-white/55">No domains on this page.</p>
  );
  if (total === 0) {
    emptyMessage = (
      <p className="mt-4 text-white/55">
        No domains yet.{" "}
        <Link to="/domains/search" className="underline">
          Search for one
        </Link>
        .
      </p>
    );
  }
  const revalidator = useRevalidator();
  const [copiedDomain, setCopiedDomain] = useState<string | null>(null);
  const [authCodes, setAuthCodes] = useState<Record<string, string>>({});
  const lastCopiedAuthCodeRef = useRef<string | null>(null);
  const revokeFetcher = useFetcher();
  const unlockFetcher = useFetcher();
  const autoRenewFetcher = useFetcher();
  const authCodeFetcher = useFetcher();
  const refreshPending = revalidator.state !== "idle";

  useEffect(() => {
    const data = authCodeFetcher.data;
    if (
      !data ||
      typeof data !== "object" ||
      !("authCode" in data) ||
      !("authCodeDomain" in data)
    ) {
      return;
    }
    const domain = String(data.authCodeDomain);
    const authCode = String(data.authCode);
    const key = `${domain}:${authCode}`;
    setAuthCodes((current) =>
      current[domain] === authCode
        ? current
        : { ...current, [domain]: authCode },
    );
    if (lastCopiedAuthCodeRef.current === key) {
      return;
    }
    lastCopiedAuthCodeRef.current = key;
    void navigator.clipboard.writeText(authCode).then(() => {
      setCopiedDomain(domain);
      window.setTimeout(() => {
        setCopiedDomain((current) => (current === domain ? null : current));
      }, 1500);
    });
  }, [authCodeFetcher.data]);

  const submitRowAction = (
    intent: "revoke" | "unlock" | "lock" | "set-auto-renew" | "get-auth-code",
    domain: string,
    value?: string,
  ) => {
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

    if (intent === "set-auto-renew") {
      autoRenewFetcher.submit(
        { intent, domain, autoRenew: value ?? "0" },
        { method: "post" },
      );
      return;
    }

    if (intent === "get-auth-code") {
      authCodeFetcher.submit({ intent, domain }, { method: "post" });
    }
  };

  const fetcherError =
    (revokeFetcher.data &&
    typeof revokeFetcher.data === "object" &&
    "error" in revokeFetcher.data
      ? revokeFetcher.data.error
      : undefined) ??
    (unlockFetcher.data &&
    typeof unlockFetcher.data === "object" &&
    "error" in unlockFetcher.data
      ? unlockFetcher.data.error
      : undefined) ??
    (autoRenewFetcher.data &&
    typeof autoRenewFetcher.data === "object" &&
    "error" in autoRenewFetcher.data
      ? autoRenewFetcher.data.error
      : undefined) ??
    (authCodeFetcher.data &&
    typeof authCodeFetcher.data === "object" &&
    "error" in authCodeFetcher.data
      ? authCodeFetcher.data.error
      : undefined);

  const revokeMessage =
    revokeFetcher.data &&
    typeof revokeFetcher.data === "object" &&
    "revoked" in revokeFetcher.data
      ? revokeFetcher.data.revokeResponse ||
        `Revocation requested for ${revokeFetcher.data.revoked}.`
      : undefined;

  const autoRenewMessage = (() => {
    if (
      !autoRenewFetcher.data ||
      typeof autoRenewFetcher.data !== "object" ||
      !("autoRenewUpdated" in autoRenewFetcher.data)
    ) {
      return undefined;
    }
    const enabled =
      "autoRenew" in autoRenewFetcher.data && autoRenewFetcher.data.autoRenew;
    return `Auto-renew ${enabled ? "enabled" : "disabled"} for ${autoRenewFetcher.data.autoRenewUpdated}.`;
  })();

  const lockMessage = (() => {
    if (!unlockFetcher.data || typeof unlockFetcher.data !== "object") {
      return undefined;
    }
    if ("locked" in unlockFetcher.data) {
      return (
        unlockFetcher.data.lockResponse ||
        `Lock requested for ${unlockFetcher.data.locked}.`
      );
    }
    if ("unlocked" in unlockFetcher.data) {
      return (
        unlockFetcher.data.unlockResponse ||
        `Unlock requested for ${unlockFetcher.data.unlocked}.`
      );
    }
    return undefined;
  })();

  return (
    <main className="m-auto w-full max-w-3xl px-6 py-12">
      <h1 className="mt-2 text-3xl font-semibold">Welcome, {user.name}</h1>
      <p className="mt-2 text-white/55">{user.email}</p>

      <section className="mt-8">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">Your domains</h2>
          <div className="flex items-center gap-3">
            <Link
              to="/domains/search"
              className="text-maroon-300 hover:text-maroon-200 text-sm"
            >
              Search for a domain
            </Link>
            <button
              type="button"
              aria-label="Refresh domains"
              title="Refresh"
              onClick={() => revalidator.revalidate()}
              disabled={refreshPending}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-white/10 text-white/60 transition-colors hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshPending ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {fetcherError ? (
          <p role="alert" className="text-maroon-300 mt-4 text-sm">
            {fetcherError}
          </p>
        ) : null}

        {revokeMessage ? (
          <p className="mt-4 text-sm text-white/70">{revokeMessage}</p>
        ) : null}

        {autoRenewMessage ? (
          <p className="mt-4 text-sm text-white/70">{autoRenewMessage}</p>
        ) : null}

        {lockMessage ? (
          <p className="mt-4 text-sm text-white/70">{lockMessage}</p>
        ) : null}

        {total > 0 ? (
          <div className="mt-4 flex items-center justify-between text-sm text-white/60">
            <span>
              Page {page + 1} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              {hasPreviousPage ? (
                <Link
                  to={`/dashboard?page=${page - 1}&limit=${limit}`}
                  className="rounded border border-white/10 px-3 py-1.5 transition-colors hover:border-white/25 hover:text-white"
                >
                  Previous
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded border border-white/10 px-3 py-1.5 text-white/30">
                  Previous
                </span>
              )}
              {hasNextPage ? (
                <Link
                  to={`/dashboard?page=${page + 1}&limit=${limit}`}
                  className="rounded border border-white/10 px-3 py-1.5 transition-colors hover:border-white/25 hover:text-white"
                >
                  Next
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded border border-white/10 px-3 py-1.5 text-white/30">
                  Next
                </span>
              )}
            </div>
          </div>
        ) : null}

        {domains.length === 0 ? (
          emptyMessage
        ) : (
          <div className="mt-3 overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full table-fixed text-left text-sm">
              <thead className="bg-white/[0.02] text-white/55">
                <tr>
                  <th className="w-[15%] px-3 py-2 font-medium">Domain</th>
                  <th className="w-[10%] px-3 py-2 font-medium">Status</th>
                  <th className="w-[10%] px-3 py-2 font-medium">Locked</th>
                  <th className="w-[10%] px-3 py-2 font-medium">Renews</th>
                  <th className="w-[15%] px-3 py-2 font-medium">Registered</th>
                  <th className="w-[15%] px-3 py-2 font-medium">Expires</th>
                  <th className="px-3 py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {domains.map((row) => {
                  const isLocked = row.lockState === true;
                  const isUnlocked = row.lockState === false;
                  const revokePending =
                    revokeFetcher.state !== "idle" &&
                    revokeFetcher.formData?.get("domain") === row.domain;
                  const lockPending =
                    unlockFetcher.state !== "idle" &&
                    unlockFetcher.formData?.get("domain") === row.domain;
                  const authCodePending =
                    authCodeFetcher.state !== "idle" &&
                    authCodeFetcher.formData?.get("domain") === row.domain;
                  const autoRenewPending =
                    autoRenewFetcher.state !== "idle" &&
                    autoRenewFetcher.formData?.get("domain") === row.domain;
                  const fetchedAuthCode = authCodes[row.domain] ?? null;
                  const actionDisabled =
                    lockPending ||
                    refreshPending ||
                    revokePending ||
                    authCodePending ||
                    autoRenewPending;
                  const lockIntent = isLocked ? "unlock" : "lock";
                  const lockKnown = row.lockState !== null;

                  return (
                    <tr key={row.domain} className="border-t border-white/8">
                      <td className="truncate px-3 py-3 font-mono">
                        {row.domain}
                      </td>
                      <td className="px-3 py-3 text-white/70">
                        {row.status ?? "—"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isLocked}
                            aria-label={
                              isLocked
                                ? `Unlock ${row.domain}`
                                : `Lock ${row.domain}`
                            }
                            title={
                              isLocked
                                ? "Locked"
                                : isUnlocked
                                  ? "Unlocked"
                                  : "Lock state unknown"
                            }
                            disabled={actionDisabled || !lockKnown}
                            onClick={() =>
                              submitRowAction(lockIntent, row.domain)
                            }
                            className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <span
                              aria-hidden="true"
                              className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors ${
                                isLocked
                                  ? "border-emerald-500/60 bg-emerald-500/70"
                                  : "border-white/15 bg-white/10"
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                                  isLocked ? "translate-x-4" : "translate-x-0"
                                }`}
                              />
                            </span>
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={row.autoRenew}
                          aria-label={
                            row.autoRenew
                              ? `Disable auto-renew for ${row.domain}`
                              : `Enable auto-renew for ${row.domain}`
                          }
                          title={
                            row.autoRenew ? "Auto-renew on" : "Auto-renew off"
                          }
                          disabled={actionDisabled}
                          onClick={() =>
                            submitRowAction(
                              "set-auto-renew",
                              row.domain,
                              row.autoRenew ? "0" : "1",
                            )
                          }
                          className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors ${
                              row.autoRenew
                                ? "border-emerald-500/60 bg-emerald-500/70"
                                : "border-white/15 bg-white/10"
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                                row.autoRenew
                                  ? "translate-x-4"
                                  : "translate-x-0"
                              }`}
                            />
                          </span>
                        </button>
                      </td>
                      <td
                        className="px-3 py-3 text-white/70"
                        title={new Date(row.registered_at * 1000).toISOString()}
                      >
                        {new Date(row.registered_at * 1000)
                          .toISOString()
                          .slice(0, 10)}
                      </td>
                      <td
                        className="px-3 py-3 text-white/70"
                        title={row.expires_at ?? undefined}
                      >
                        {row.expires_at ? row.expires_at.split(" ")[0] : "—"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {isUnlocked ? (
                            <button
                              type="button"
                              aria-label={
                                fetchedAuthCode
                                  ? copiedDomain === row.domain
                                    ? `Auth code copied for ${row.domain}`
                                    : `Copy auth code for ${row.domain}`
                                  : `Get auth code for ${row.domain}`
                              }
                              title={
                                fetchedAuthCode
                                  ? copiedDomain === row.domain
                                    ? "Copied"
                                    : "Copy auth code"
                                  : authCodePending
                                    ? "Getting auth code…"
                                    : "Get auth code"
                              }
                              onClick={async () => {
                                if (fetchedAuthCode) {
                                  await navigator.clipboard.writeText(
                                    fetchedAuthCode,
                                  );
                                  setCopiedDomain(row.domain);
                                  window.setTimeout(() => {
                                    setCopiedDomain((current) =>
                                      current === row.domain ? null : current,
                                    );
                                  }, 1500);
                                  return;
                                }
                                submitRowAction("get-auth-code", row.domain);
                              }}
                              disabled={actionDisabled}
                              className="flex cursor-pointer items-center gap-1.5 rounded border border-white/10 px-2 py-1 text-xs whitespace-nowrap text-white/70 transition-colors hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {fetchedAuthCode ? (
                                <>
                                  <span className="font-mono">
                                    {fetchedAuthCode}
                                  </span>
                                  {copiedDomain === row.domain ? (
                                    <Check className="h-3.5 w-3.5 shrink-0" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5 shrink-0" />
                                  )}
                                </>
                              ) : (
                                <>
                                  <span>Get auth code</span>
                                  <Copy
                                    className={`h-3.5 w-3.5 shrink-0 ${authCodePending ? "animate-pulse" : ""}`}
                                  />
                                </>
                              )}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            aria-label={`Revoke ${row.domain}`}
                            title={`Revoke ${row.domain}`}
                            onClick={() =>
                              submitRowAction("revoke", row.domain)
                            }
                            disabled={actionDisabled}
                            className="border-maroon-500/50 bg-maroon-500/10 text-maroon-200 hover:border-maroon-400 hover:text-maroon-100 flex h-8 w-8 cursor-pointer items-center justify-center rounded border transition-colors disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/5 disabled:text-white/35 disabled:hover:border-white/10 disabled:hover:text-white/35"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
