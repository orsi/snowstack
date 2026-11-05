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
import { getSessionUser } from "../.server/auth";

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
    { title: "Self-hosted Auth" },
    {
      name: "description",
      content:
        "A minimal, self-hosted authentication service for same-origin apps.",
    },
  ];
}

export default function Page({ loaderData }: Route.ComponentProps) {
  const { user } = loaderData;

  return (
    <main className="relative flex min-h-svh flex-col overflow-hidden bg-black">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(230,0,0,0.16),transparent_42%),linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:auto,44px_44px,44px_44px] select-none"
      />

      <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10">
        <span className="font-mono text-xs tracking-[0.22em] text-white/45 uppercase">
          auth service
        </span>
        <Link
          className="font-mono text-xs tracking-[0.18em] text-white/45 uppercase transition-colors hover:text-white"
          to={user ? "/dashboard" : "/login"}
        >
          {user ? "dashboard →" : "sign in →"}
        </Link>
      </header>

      <section className="relative z-10 flex flex-1 items-center px-6 py-16 sm:px-10 lg:px-20">
        <div className="max-w-3xl">
          <p className="text-maroon-400 font-mono text-xs tracking-[0.25em] uppercase">
            self-hosted · same-origin · minimal
          </p>

          <h1 className="mt-5 text-4xl leading-[1.05] font-semibold tracking-tight text-balance text-gray-50 sm:text-6xl lg:text-7xl">
            Simple authentication you can clone and run.
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-8 text-pretty text-white/60">
            A small auth service with signup, login, sessions, rotating refresh
            tokens, revocation, and password reset — built to be embedded in
            same-origin apps and reused by the services around them.
          </p>

          {user ? (
            <div className="mt-8 rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <p className="text-maroon-400 font-mono text-[10px] tracking-[0.2em] uppercase">
                signed in as {user.name}
              </p>
              <p className="mt-3 leading-6 text-pretty text-white/70">
                You already have a session, so there is nothing to sign up for.
                Head to your dashboard to continue.
              </p>
              <Link
                to="/dashboard"
                className="bg-maroon-600 hover:bg-maroon-500 focus-visible:outline-maroon-400 mt-5 inline-block rounded-lg px-5 py-3 font-mono text-sm text-white shadow-[0_0_36px_-10px_rgba(255,26,26,0.7)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                go to your dashboard →
              </Link>
            </div>
          ) : (
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/signup"
                className="bg-maroon-600 hover:bg-maroon-500 focus-visible:outline-maroon-400 rounded-lg px-5 py-3 font-mono text-sm text-white shadow-[0_0_36px_-10px_rgba(255,26,26,0.7)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                create account →
              </Link>
              <Link
                to="/login"
                className="focus-visible:outline-maroon-400 rounded-lg border border-white/10 px-5 py-3 font-mono text-sm text-white/65 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                sign in
              </Link>
            </div>
          )}
        </div>
      </section>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-6 py-5 font-mono text-[9px] tracking-[0.2em] text-white/25 uppercase sm:px-10 sm:text-[10px]">
        <span>{user ? "session active" : "self-hosted auth"}</span>
        <span className="hidden sm:inline">jwt · sqlite · same-origin</span>
        <span>clone & configure</span>
      </footer>
    </main>
  );
}
