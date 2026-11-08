/**
 * Root route and document shell.
 *
 * React Router renders <Outlet /> for the matched child route. `Layout` wraps
 * every page in <html>/<body> and loads the global CSS/entry scripts. The
 * ErrorBoundary gives the whole app one consistent place to render unexpected
 * loader/action/render errors.
 */
import "./app.css";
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

export default function App({ loaderData }: Route.ComponentProps) {
  const { user } = loaderData;

  return (
    <DebugContextProvider>
      <nav className="flex flex-wrap items-center gap-4 border-b border-white/10 px-4 py-2 text-sm">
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
                className="text-maroon-300/80 hover:text-maroon-300"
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
              className="bg-maroon-600 hover:bg-maroon-500 rounded px-3 py-1.5 text-sm font-medium text-white transition-colors"
            >
              Sign in
            </Link>
          )}
        </div>
      </nav>
      <Outlet />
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
      <body className="flex min-h-screen flex-col">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
