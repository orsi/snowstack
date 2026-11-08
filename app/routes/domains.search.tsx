/**
 * .CA domain search page.
 *
 * Minimal UI over the general domain lookup operation. The loader reads an
 * optional ?q= query param and assumes the .ca suffix, so both "example" and
 * "example.ca" look up example.ca. Only .CA domains are supported right now.
 * Credentials come from the environment; when they are missing the page
 * renders a configuration notice instead of crashing.
 */
import { Form, Link } from "react-router";
import type { Route } from "./+types/domains.search";
import { lookupDomain } from "../.server/domain/lookup";
import type { DomainLookupResult } from "../.server/domain/lookup";

export async function loader({ request }: Route.LoaderArgs) {
  const rawQuery = new URL(request.url).searchParams
    .get("q")
    ?.trim()
    .toLowerCase();
  if (!rawQuery)
    return {
      query: "",
      result: null as DomainLookupResult | null,
      error: null as string | null,
    };

  // The .ca suffix is assumed, so accept either "example" or "example.ca".
  const query = rawQuery.endsWith(".ca") ? rawQuery.slice(0, -3) : rawQuery;
  const domain = `${query}.ca`;

  if (
    !/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(
      domain,
    )
  ) {
    return {
      query,
      result: null,
      error: "Enter a valid .ca name, like example.",
    };
  }

  try {
    return { query, result: await lookupDomain(domain), error: null };
  } catch (error) {
    console.error("[domains/search] lookup failed", error);
    return {
      query,
      result: null,
      error: error instanceof Error ? error.message : "Domain lookup failed.",
    };
  }
}

export function meta({}: Route.MetaArgs) {
  return [{ title: "Search a .CA domain" }];
}

export default function Page({ loaderData }: Route.ComponentProps) {
  const { query, result, error } = loaderData;

  return (
    <main className="m-auto w-full max-w-lg px-4 py-16">
      <h1 className="text-2xl font-semibold">Search a .CA domain</h1>
      <p className="mt-2 text-sm text-white/55">
        Only .CA domains are supported right now.
      </p>

      <Form method="get" className="mt-6 flex gap-2">
        <div className="flex min-w-0 flex-1 items-center rounded border">
          <input
            type="text"
            name="q"
            defaultValue={query}
            placeholder="example"
            autoFocus
            required
            className="min-w-0 flex-1 bg-transparent px-3 py-2 outline-none"
          />
          <span className="pr-3 font-mono text-sm text-white/45">.ca</span>
        </div>
        <button type="submit" className="rounded border px-4 py-2">
          Search
        </button>
      </Form>
      <p className="mt-2 text-xs text-white/40">
        .ca is assumed — type just the name.
      </p>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

      {result && (
        <div className="mt-6 rounded border border-white/10 p-4">
          <p className="font-mono">{result.domain}</p>
          <p className="mt-2 text-lg font-medium">
            {result.available === true &&
              `Available${result.isPremium ? " (premium)" : ""}`}
            {result.available === false &&
              `Taken${result.isPremium ? " (premium)" : ""}`}
            {result.available === null && "Unknown"}
          </p>
          {result.hasClaim && (
            <p className="mt-1 text-sm text-white/60">
              Matches a trademark in the Clearinghouse claims period.
            </p>
          )}
          {result.available === true && (
            <Link
              to={`/domains/register?domain=${encodeURIComponent(result.domain)}`}
              className="bg-maroon-600 hover:bg-maroon-500 mt-4 inline-block rounded-md px-4 py-2 font-mono text-xs text-white transition-colors"
            >
              register {result.domain} →
            </Link>
          )}
          <p className="mt-2 font-mono text-[11px] text-white/40">
            code {result.responseCode} · {result.responseText}
          </p>
        </div>
      )}
    </main>
  );
}
