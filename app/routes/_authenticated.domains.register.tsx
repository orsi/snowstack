/**
 * .CA domain registration page.
 *
 * GET renders the happy-path registration form for an available .CA domain
 * passed as ?domain=. POST validates the submission and calls the general
 * domain registration operation with handle=process. Requires an authenticated
 * session (guarded by the pathless `_authenticated` layout, which preserves
 * this URL in `returnTo` across login/signup).
 *
 * Only .CA domains are supported right now. One contact is submitted for every
 * contact role to keep the form small. Nameservers use the registrar's
 * defaults.
 */
import { data, Form, Link, useSearchParams } from "react-router";
import type { Route } from "./+types/_authenticated.domains.register";
import { getSessionUser } from "../.server/auth/service";
import { registerDomain } from "../.server/domain/register";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Register domain" }];
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const domain = String(form.get("domain") ?? "")
    .trim()
    .toLowerCase();

  // Accept standard hostnames while staying within DNS label/length limits.
  const MIN_TLD_LENGTH = 2;
  const MAX_DOMAIN_LENGTH = 253;
  const MAX_LABEL_LENGTH = 63;
  const LOWERCASE_A = "a".charCodeAt(0);
  const LOWERCASE_Z = "z".charCodeAt(0);
  const ZERO = "0".charCodeAt(0);
  const NINE = "9".charCodeAt(0);

  const labels = domain.split(".");
  const isValidHostname =
    !!domain &&
    domain.length <= MAX_DOMAIN_LENGTH &&
    labels.length >= 2 &&
    labels.every((label, index) => {
      const isTld = index === labels.length - 1;

      if (!label || label.length > MAX_LABEL_LENGTH) {
        return false;
      }

      if (isTld) {
        return (
          label.length >= MIN_TLD_LENGTH &&
          [...label].every(
            (character) => character >= "a" && character <= "z",
          )
        );
      }

      if (label.startsWith("-") || label.endsWith("-")) {
        return false;
      }

      return [...label].every((character) => {
        const code = character.charCodeAt(0);

        return (
          (code >= LOWERCASE_A && code <= LOWERCASE_Z) ||
          (code >= ZERO && code <= NINE) ||
          character === "-"
        );
      });
    });

  if (!isValidHostname) {
    return data({ error: "Missing or invalid domain." }, { status: 400 });
  }

  if (!domain.endsWith(".ca")) {
    return data(
      { error: "Only .CA domains are supported right now." },
      { status: 400 },
    );
  }

  const country = form.get("country")?.toString().trim().toUpperCase() ?? "";
  const state = form.get("state")?.toString().trim() ?? "";

  const contact = {
    firstName: form.get("firstName")?.toString().trim() ?? "",
    lastName: form.get("lastName")?.toString().trim() ?? "",
    orgName: form.get("orgName")?.toString().trim() || undefined,
    email: form.get("email")?.toString().trim() ?? "",
    phone: form.get("phone")?.toString().trim() ?? "",
    address1: form.get("address1")?.toString().trim() ?? "",
    address2: form.get("address2")?.toString().trim() || undefined,
    city: form.get("city")?.toString().trim() ?? "",
    state: state || undefined,
    postalCode: form.get("postalCode")?.toString().trim() ?? "",
    country,
  };

  const missing = [
    ["first name", contact.firstName],
    ["last name", contact.lastName],
    ["email", contact.email],
    ["phone", contact.phone],
    ["address", contact.address1],
    ["city", contact.city],
    ["postal code", contact.postalCode],
    ["country", contact.country],
  ].filter(([, value]) => !value);

  if (missing.length > 0) {
    return data(
      {
        error: `Missing required fields: ${missing.map(([label]) => label).join(", ")}.`,
      },
      { status: 400 },
    );
  }

  // .CA requires state when country is CA or US; CIRA expects the two-letter code.
  if (country === "CA" || country === "US") {
    if (!state) {
      return data(
        {
          error:
            "State/province is required for .CA registrations in CA or US.",
        },
        { status: 400 },
      );
    }
    if (state.length !== 2) {
      return data(
        {
          error:
            'Use the two-letter code for the state/province, e.g. "ON" for Ontario.',
        },
        { status: 400 },
      );
    }
  }

  const legalType = form.get("legalType")?.toString().trim() ?? "";
  if (!legalType) {
    return data(
      { error: "Legal type is required for .CA registrations." },
      { status: 400 },
    );
  }

  const period = Number.parseInt(
    form.get("period")?.toString().trim() || "1",
    10,
  );
  if (!Number.isInteger(period) || period < 1 || period > 10) {
    return data(
      { error: "Registration period must be between 1 and 10 years." },
      { status: 400 },
    );
  }

  const whoisPrivacy = form.get("whoisPrivacy") === "on";

  const user = getSessionUser(request);
  if (!user) {
    return data(
      { error: "You must be signed in to register a domain." },
      { status: 401 },
    );
  }

  const sent = {
    domain,
    contact,
    periodYears: period,
    legalType,
    whoisPrivacy,
  };

  let result;
  try {
    result = await registerDomain({ ...sent, userId: user.id });
  } catch (error) {
    return data(
      {
        error: "Registration request failed before the registrar replied.",
        raw: String(
          error instanceof Error ? (error.stack ?? error.message) : error,
        ),
        sent,
      },
      { status: 502 },
    );
  }

  if (!result.isSuccess) {
    return data(
      {
        error: `Registration failed (code ${result.responseCode}): ${result.responseText}`,
        raw: JSON.stringify(
          {
            attributes: result.raw,
            responseCode: result.responseCode,
            responseText: result.responseText,
          },
          null,
          2,
        ),
        sent,
      },
      { status: 502 },
    );
  }

  return data({
    success: true as const,
    domain,
    orderId: result.orderId,
    responseText: result.responseText,
    account: result.account,
  });
}

export default function Page({ actionData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  const domain = searchParams.get("domain")?.trim().toLowerCase() ?? "";

  if (actionData && "success" in actionData && actionData.success) {
    return (
      <main className="m-auto w-full max-w-lg px-4 py-16">
        <p className="font-mono text-[10px] tracking-[0.25em] text-white/35 uppercase">
          registered
        </p>
        <h1 className="mt-2 font-mono text-2xl">{actionData.domain}</h1>
        <p className="mt-4 text-white/60">{actionData.responseText}</p>
        <dl className="mt-6 rounded border border-white/10 p-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-white/45">Order ID</dt>
            <dd className="font-mono">{actionData.orderId || "—"}</dd>
          </div>
          {actionData.account ? (
            <>
              <div className="mt-2 flex justify-between gap-4">
                <dt className="text-white/45">Registrar username</dt>
                <dd className="font-mono">{actionData.account.username}</dd>
              </div>
              <div className="mt-2 flex justify-between gap-4">
                <dt className="text-white/45">Registrar password</dt>
                <dd className="font-mono">{actionData.account.password}</dd>
              </div>
            </>
          ) : null}
        </dl>
        {actionData.account ? (
          <p className="mt-4 text-xs text-white/40">
            Save these credentials now — they are shown only once. They are the
            registrant's login with the domain registrar, not your account here.
          </p>
        ) : null}
        <Link
          to="/domains/search"
          className="mt-6 inline-block text-sm text-white/55 hover:text-white"
        >
          ← back to search
        </Link>
      </main>
    );
  }

  if (!domain) {
    return (
      <main className="m-auto w-full max-w-lg px-4 py-16">
        <p className="text-white/60">
          Pick an available domain from the search page first.
        </p>
        <Link
          to="/domains/search"
          className="mt-6 inline-block text-sm text-white/55 hover:text-white"
        >
          ← domain search
        </Link>
      </main>
    );
  }

  const input = "rounded border bg-transparent px-2 py-1";
  const label = "text-sm";

  return (
    <main className="m-auto w-full max-w-lg px-4 py-16">
      <p className="font-mono text-[10px] tracking-[0.25em] text-white/35 uppercase">
        register .ca
      </p>
      <h1 className="mt-2 font-mono text-2xl">{domain}</h1>
      <p className="mt-2 text-sm text-white/55">
        Only .CA domains are supported right now.
      </p>

      <Form method="post" className="mt-6 flex flex-col gap-3">
        <input type="hidden" name="domain" value={domain} />

        <div className="flex gap-2">
          <input
            name="firstName"
            placeholder="First name"
            required
            className={`${input} min-w-0 flex-1`}
            aria-label="First name"
          />
          <input
            name="lastName"
            placeholder="Last name"
            required
            className={`${input} min-w-0 flex-1`}
            aria-label="Last name"
          />
        </div>
        <input
          name="orgName"
          placeholder="Organization (optional)"
          className={input}
          aria-label="Organization"
        />
        <input
          name="email"
          type="email"
          placeholder="Contact email"
          required
          className={input}
          aria-label="Contact email"
        />
        <input
          name="phone"
          placeholder="Phone, e.g. 4165550123"
          required
          className={input}
          aria-label="Phone"
        />
        <input
          name="address1"
          placeholder="Address line 1"
          required
          className={input}
          aria-label="Address line 1"
        />
        <input
          name="address2"
          placeholder="Address line 2 (optional)"
          className={input}
          aria-label="Address line 2"
        />
        <div className="flex gap-2">
          <input
            name="city"
            placeholder="City"
            required
            className={`${input} min-w-0 flex-1`}
            aria-label="City"
          />
          <input
            name="state"
            placeholder="ON"
            className={`${input} w-28`}
            aria-label="State/province"
          />
          <input
            name="postalCode"
            placeholder="Postal code"
            required
            className={`${input} w-28`}
            aria-label="Postal code"
          />
        </div>
        <input
          name="country"
          placeholder="Country (2-letter, e.g. CA)"
          required
          maxLength={2}
          defaultValue="CA"
          className={input}
          aria-label="Country"
        />

        <select
          name="legalType"
          required
          className={input}
          aria-label="Legal type"
          defaultValue=""
        >
          <option value="" disabled>
            Legal type (.CA)
          </option>
          <option value="CCT">CCT — Canadian citizen</option>
          <option value="RES">RES — Permanent resident</option>
          <option value="CCO">CCO — Canadian corporation</option>
          <option value="EDU">EDU — Educational institution</option>
          <option value="GOV">GOV — Government</option>
          <option value="ASS">ASS — Association</option>
          <option value="PRT">PRT — Partnership</option>
          <option value="TDM">TDM — Trademark owner</option>
          <option value="TRS">TRS — Trust</option>
          <option value="LGR">LGR — Legal representative</option>
        </select>

        <div className="flex items-center gap-3">
          <label className={label} htmlFor="period">
            Period
          </label>
          <select name="period" id="period" defaultValue="1" className={input}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((years) => (
              <option key={years} value={years}>
                {years} year{years === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm text-white/70">
          <input type="checkbox" name="whoisPrivacy" defaultChecked />
          Enable WHOIS privacy
        </label>

        {actionData && "error" in actionData && actionData.error ? (
          <div role="alert" className="text-maroon-300 text-sm">
            <p>{actionData.error}</p>
            {"raw" in actionData && "sent" in actionData ? (
              <>
                <p className="mt-3 font-mono text-[10px] tracking-wide text-white/45 uppercase">
                  Sent
                </p>
                <pre className="mt-1 max-h-64 overflow-auto rounded border border-white/10 bg-black/40 p-2 text-[11px] text-white/70">
                  {JSON.stringify(actionData.sent, null, 2)}
                </pre>
                <p className="mt-3 font-mono text-[10px] tracking-wide text-white/45 uppercase">
                  Response / error
                </p>
                <pre className="mt-1 max-h-64 overflow-auto rounded border border-white/10 bg-black/40 p-2 text-[11px] text-white/70">
                  {String(actionData.raw)}
                </pre>
              </>
            ) : null}
          </div>
        ) : null}

        <button
          type="submit"
          className="bg-maroon-600 hover:bg-maroon-500 cursor-pointer rounded px-3 py-2 text-sm text-white transition-colors"
        >
          Register {domain}
        </button>
      </Form>
    </main>
  );
}
