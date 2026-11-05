/**
 * Pathless authenticated layout.
 *
 * This route has no URL segment. It runs before child routes such as
 * `/dashboard` render, verifies the session once, and provides the user through
 * Outlet context. Moving the guard here means future `_authenticated.*` pages
 * inherit the same protection without repeating loader checks.
 */
import { Outlet, redirect } from "react-router";
import type { Route } from "./+types/_authenticated";
import { getSessionUser } from "../.server/auth/service";
import type { PublicUser } from "../.server/auth/http";

export type AuthenticatedOutletContext = {
  user: PublicUser;
};

export function loader({ request }: Route.LoaderArgs) {
  const user = getSessionUser(request);
  if (!user) throw redirect("/login");
  return { user };
}

export default function AuthenticatedLayout({
  loaderData,
}: Route.ComponentProps) {
  return (
    <Outlet
      context={{ user: loaderData.user } satisfies AuthenticatedOutletContext}
    />
  );
}
