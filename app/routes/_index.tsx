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
      content: "Snowstack — the internet stack in the frostbelt.",
    },
  ];
}

export default function Page({ loaderData }: Route.ComponentProps) {
  const { user } = loaderData;

  return (
    <main className="relative flex flex-1 flex-col overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(121,175,228,0.18),transparent_42%),linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:auto,44px_44px,44px_44px] select-none"
      />

      <section className="relative z-10 flex flex-1 items-center justify-center px-6 py-28 sm:px-10 sm:py-36 lg:py-48">
        <div className="relative w-full max-w-xl">
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[clamp(4rem,14vw,18rem)] font-semibold tracking-tighter whitespace-nowrap text-white/[0.03] select-none"
          >
            snowstack
          </span>

          <span
            aria-hidden
            className="border-frost-400/25 absolute -top-8 -left-4 h-8 w-8 border-t border-l sm:-top-10 sm:-left-8 sm:h-10 sm:w-10"
          />
          <span
            aria-hidden
            className="border-frost-400/25 absolute -top-8 -right-4 h-8 w-8 border-t border-r sm:-top-10 sm:-right-8 sm:h-10 sm:w-10"
          />
          <span
            aria-hidden
            className="border-frost-400/25 absolute -bottom-8 -left-4 h-8 w-8 border-b border-l sm:-bottom-10 sm:-left-8 sm:h-10 sm:w-10"
          />
          <span
            aria-hidden
            className="border-frost-400/25 absolute -right-4 -bottom-8 h-8 w-8 border-r border-b sm:-right-8 sm:-bottom-10 sm:h-10 sm:w-10"
          />

          <div
            aria-hidden
            className="absolute inset-y-0 -left-16 hidden w-px bg-gradient-to-b from-transparent via-white/10 to-transparent lg:block"
          >
            <span className="absolute top-[20%] left-0 h-px w-2 bg-white/20" />
            <span className="absolute top-1/2 left-0 h-px w-3 bg-white/25" />
            <span className="absolute top-[80%] left-0 h-px w-2 bg-white/20" />
          </div>
          <div
            aria-hidden
            className="absolute inset-y-0 -right-16 hidden w-px bg-gradient-to-b from-transparent via-white/10 to-transparent lg:block"
          >
            <span className="absolute top-[20%] right-0 h-px w-2 bg-white/20" />
            <span className="absolute top-1/2 right-0 h-px w-3 bg-white/25" />
            <span className="absolute top-[80%] right-0 h-px w-2 bg-white/20" />
          </div>

          <div className="relative flex flex-col items-center text-center">
            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              snow<span className="text-frost-400">stack</span>
            </h1>
            <p className="mt-5 w-full max-w-lg text-sm leading-7 text-white/45 sm:text-base">
              The internet stack in the frostbelt — digital infrastructure built
              north of the 49th parallel.
            </p>

            {user ? (
              <div className="mt-10 flex justify-center">
                <Link
                  to="/dashboard"
                  className="bg-frost-600 hover:bg-frost-500 focus-visible:outline-frost-400 rounded-md px-4 py-2 font-mono text-xs text-white shadow-[0_0_30px_-10px_rgba(121,175,228,0.55)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  go to your dashboard →
                </Link>
              </div>
            ) : (
              <div className="mt-10 flex flex-wrap justify-center gap-2">
                <Link
                  to="/signup"
                  className="bg-frost-600 hover:bg-frost-500 focus-visible:outline-frost-400 rounded-md px-4 py-2 font-mono text-xs text-white shadow-[0_0_30px_-10px_rgba(121,175,228,0.55)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  create account →
                </Link>
                <Link
                  to="/login"
                  className="focus-visible:outline-frost-400 rounded-md border border-white/10 px-4 py-2 font-mono text-xs text-white/65 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  log in
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
