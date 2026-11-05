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
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import type { Route } from "./+types/root";

export default function App() {
  return <Outlet />;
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
