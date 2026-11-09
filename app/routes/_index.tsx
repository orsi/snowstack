/**
 * Landing page.
 *
 * The page is auth-aware at render time: the loader reads the same access
 * cookie as the rest of the app and renders the right call-to-action. Logged
 * out visitors see signup/sign-in; signed-in visitors are sent to their
 * dashboard instead. This requires SSR at request time, so `/` is not
 * prerendered (see react-router.config.ts).
 */
import { Link } from "react-router";
import type { Route } from "./+types/_index";
import { getSessionUser } from "../.server/auth/service";

export function loader({ request }: Route.LoaderArgs) {
  try {
    return { user: getSessionUser(request) };
  } catch (error) {
    // A broken auth backend should not take the public landing page down with it.
    console.warn("[home] Unable to read session for landing page", error);
    return { user: null };
  }
}

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Home" },
    {
      name: "description",
      content: "What is set up right now.",
    },
  ];
}

export default function Page({ loaderData }: Route.ComponentProps) {
  const { user } = loaderData;

  return (
    <main className="relative flex flex-1 flex-col overflow-hidden bg-black">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(230,0,0,0.16),transparent_42%),linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:auto,44px_44px,44px_44px] select-none"
      />

      <section className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-2xl">
          <p className="font-mono text-[10px] tracking-[0.25em] text-white/35 uppercase">
            set up
          </p>

          <ol className="mt-4 border-t border-white/8">
            {[
              { index: "01", label: "signup", detail: "public registration" },
              { index: "02", label: "login", detail: "email + password" },
              {
                index: "03",
                label: "sessions",
                detail: "jwt access + refresh cookies",
              },
              {
                index: "04",
                label: "token rotation",
                detail: "refresh tokens rotate on use",
              },
              {
                index: "05",
                label: "sign out",
                detail: "revokes tokens, clears cookies",
              },
              {
                index: "06",
                label: "password reset",
                detail: "single-use, expiring tokens",
              },
              {
                index: "07",
                label: "introspection api",
                detail: "session check for other services",
              },
              {
                index: "08",
                label: "protected dashboard",
                detail: "pathless guard layout",
              },
              {
                index: "09",
                label: "sqlite storage",
                detail: "./data/app.db, built-in driver",
              },
              {
                index: "10",
                label: "rate limiting",
                detail: "in-memory, per ip + email",
              },
            ].map((item) => (
              <li
                key={item.index}
                className="group flex items-baseline gap-4 border-b border-white/8 py-2.5 transition-colors hover:bg-white/[0.02] sm:gap-6"
              >
                <span className="text-maroon-400/80 w-6 shrink-0 font-mono text-[10px] tabular-nums">
                  {item.index}
                </span>
                <span className="text-sm font-medium tracking-tight text-gray-50 transition-colors group-hover:text-white">
                  {item.label}
                </span>
                <span className="ml-auto hidden text-right font-mono text-[10px] tracking-wide text-white/35 transition-colors group-hover:text-white/55 sm:block">
                  {item.detail}
                </span>
              </li>
            ))}
          </ol>

          {user ? (
            <div className="mt-6 rounded-lg border border-white/10 bg-white/[0.03] p-4">
              <p className="text-maroon-400 font-mono text-[10px] tracking-[0.2em] uppercase">
                signed in as {user.name}
              </p>
              <p className="mt-3 leading-6 text-pretty text-white/70">
                You already have a session, so there is nothing to sign up for.
                Head to your dashboard to continue.
              </p>
              <Link
                to="/dashboard"
                className="bg-maroon-600 hover:bg-maroon-500 focus-visible:outline-maroon-400 mt-5 inline-block rounded-md px-4 py-2 font-mono text-xs text-white shadow-[0_0_30px_-10px_rgba(255,26,26,0.7)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                go to your dashboard →
              </Link>
            </div>
          ) : (
            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                to="/signup"
                className="bg-maroon-600 hover:bg-maroon-500 focus-visible:outline-maroon-400 rounded-md px-4 py-2 font-mono text-xs text-white shadow-[0_0_30px_-10px_rgba(255,26,26,0.7)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                create account →
              </Link>
              <Link
                to="/login"
                className="focus-visible:outline-maroon-400 rounded-md border border-white/10 px-4 py-2 font-mono text-xs text-white/65 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                sign in
              </Link>
            </div>
          )}
        </div>
      </section>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-6 py-4 font-mono text-[9px] tracking-[0.2em] text-white/25 uppercase sm:px-10 sm:text-[10px]">
        <span>{user ? "session active" : "in progress"}</span>
        <span className="hidden sm:inline">account · session · reset</span>
        <span>more to come</span>
      </footer>
    </main>
  );
}
