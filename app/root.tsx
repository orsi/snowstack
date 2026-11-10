/**
 * Root route and document shell.
 *
 * React Router renders <Outlet /> for the matched child route. `Layout` wraps
 * every page in <html>/<body> and loads the global CSS/entry scripts. The
 * ErrorBoundary gives the whole app one consistent place to render unexpected
 * loader/action/render errors.
 */
import "./app.css";
import { useEffect, useState } from "react";
import {
  Form,
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  redirect,
  Scripts,
  ScrollRestoration,
} from "react-router";
import type { Route } from "./+types/root";
import { getSessionUser, logout } from "./.server/auth/service";
import { assertSameOrigin, clearSessionCookies } from "./.server/auth/http";
import { DebugContextProvider } from "./components/DebugContext";
import { Snowfall } from "./components/Snowfall";

export function loader({ request }: Route.LoaderArgs) {
  try {
    return { user: getSessionUser(request) };
  } catch (error) {
    console.warn("[root] Unable to read session for navigation", error);
    return { user: null };
  }
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const form = await request.formData();
  if (form.get("intent") !== "logout") {
    return new Response("Unknown action", { status: 400 });
  }
  logout(request);
  const headers = new Headers({ "Cache-Control": "no-store" });
  clearSessionCookies(headers);
  return redirect("/", { headers });
}

const GLITCH_GLYPHS = "!<>-_\\/[]{}=+*^?#$%&@";

/**
 * Periodically scrambles the given text and resolves it left to right. The
 * initial render is always the plain text so server and client markup match;
 * all randomness starts in an effect after hydration.
 */
function GlitchText({ text }: { text: string }) {
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(text);
      return;
    }

    let timeout = 0;
    let frame = 0;

    const scramble = () => {
      frame += 1;
      const revealed = Math.floor((frame / 8) * text.length);
      setDisplay(
        Array.from(text, (char, index) => {
          if (char === " " || index < revealed) return char;
          const glyph = GLITCH_GLYPHS.charAt(
            Math.floor(Math.random() * GLITCH_GLYPHS.length),
          );
          return glyph;
        }).join(""),
      );

      if (frame < 8) {
        timeout = window.setTimeout(scramble, 45);
        return;
      }

      timeout = window.setTimeout(
        () => {
          frame = 0;
          scramble();
        },
        3500 + Math.random() * 4500,
      );
    };

    setDisplay(text);
    timeout = window.setTimeout(scramble, 700 + Math.random() * 1500);

    return () => window.clearTimeout(timeout);
  }, [text]);

  return <>{display}</>;
}

const ASCII_BORDER_UNIT = "..::--==++==--::..  ";
const ASCII_BORDER = ASCII_BORDER_UNIT.repeat(28);

export default function App({ loaderData }: Route.ComponentProps) {
  const { user } = loaderData;

  return (
    <DebugContextProvider>
      <Snowfall className="pointer-events-none absolute inset-0 block h-full w-full [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)]" />

      <nav className="relative z-10 flex flex-wrap items-center gap-4 border-b border-white/10 bg-black px-4 py-2 text-sm">
        <div className="flex items-center gap-4">
          {/* Public routes */}
          <Link to="/" className="font-medium text-white">
            Home
          </Link>
          <Link to="/domains/search" className="text-white/70 hover:text-white">
            Domain search
          </Link>
          {user && (
            <>
              <span aria-hidden className="h-4 w-px bg-white/15" />
              {/* Authenticated routes */}
              <Link
                to="/dashboard"
                className="text-frost-300/80 hover:text-frost-300"
              >
                Dashboard
              </Link>
            </>
          )}
        </div>

        <div className="ml-auto flex items-center gap-3">
          <Link to="/services" className="text-white/70 hover:text-white">
            Services
          </Link>
          {user ? (
            <>
              <span className="text-white/45">{user.email}</span>
              <Form method="post" action="/">
                <input type="hidden" name="intent" value="logout" />
                <button
                  type="submit"
                  className="cursor-pointer text-white/70 hover:text-white"
                >
                  Log out
                </button>
              </Form>
            </>
          ) : (
            <Link
              to="/login"
              className="bg-frost-600 hover:bg-frost-500 rounded px-3 py-1.5 text-sm font-medium text-white transition-colors"
            >
              Log in
            </Link>
          )}
        </div>
      </nav>
      <div className="relative z-10 flex flex-1 flex-col">
        <Outlet />
      </div>
      <footer className="relative z-10 bg-black pt-4 pb-3">
        <div className="flex items-center gap-4 px-6 font-mono text-[9px] tracking-[0.2em] text-white/30 uppercase sm:px-10 sm:text-[10px]">
          <span className="sr-only">
            {user ? "Session active." : "Awaiting log in."}
          </span>
          <span
            aria-hidden
            className="flex min-w-0 items-center gap-2 whitespace-nowrap"
          >
            <span className="text-frost-400/70">snowstack@edge:~$</span>
            <GlitchText text={user ? "session_active" : "awaiting_auth"} />
            <span className="animate-blink bg-frost-400/70 inline-block h-3 w-1.5 shrink-0" />
          </span>
        </div>
        <div
          aria-hidden
          className="text-frost-400/25 mt-3 overflow-hidden font-mono text-[10px] leading-none whitespace-nowrap"
        >
          <div className="animate-drift inline-block motion-reduce:animate-none">
            {ASCII_BORDER}
          </div>
        </div>
      </footer>
    </DebugContextProvider>
  );
}

/**
 * Global error UI. `isRouteErrorResponse` distinguishes expected HTTP-ish
 * responses thrown by routes from real bugs; only the latter show a stack in dev.
 */
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="container mx-auto p-4 pt-16">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full overflow-x-auto p-4">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}

/**
 * Document shell required by React Router. `<Links />` injects route CSS,
 * `<Scripts />` starts the client bundle, and `<ScrollRestoration />` preserves
 * scroll position across client-side navigations.
 */
export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html className="h-full" lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link
          rel="icon"
          href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🔐</text></svg>"
        ></link>
        <Meta />
        <Links />
      </head>
      <body className="relative flex min-h-screen flex-col">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
