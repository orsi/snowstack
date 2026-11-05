/**
 * Backend API dispatcher.
 *
 * All machine-facing endpoints live behind a single route:
 *
 *   POST /api/auth/signup
 *   POST /api/auth/login
 *   POST /api/auth/refresh
 *   POST /api/auth/logout
 *   POST /api/auth/introspect
 *   POST /api/auth/password-reset/request
 *   POST /api/auth/password-reset/confirm
 *
 * The route file intentionally does transport work only: method checks, Origin
 * checks, JSON parsing, cookies, and response shaping. Security rules (password
 * verification, token rotation, revocation, hashing, resets) stay in the
 * service under app/.server/auth.
 */
import type { Route } from "./+types/api.auth.$";
import {
  ACCESS_COOKIE_NAME,
  assertSameOrigin,
  clearSessionCookies,
  errorResponse,
  jsonResponse,
  parseCookies,
  readJson,
} from "../.server/auth/http";
import { clientIp } from "../.server/auth/rate-limit";
import {
  confirmPasswordReset,
  introspectAccessToken,
  login,
  logout,
  refreshSession,
  requestPasswordReset,
  signup,
} from "../.server/auth/service";

export async function action({ request, params }: Route.ActionArgs) {
  // Only POST is supported. File-route splat excludes leading/trailing slashes,
  // but normalize anyway so `/api/auth/login/` behaves like `/api/auth/login`.
  const endpoint = params["*"]?.replace(/^\/+|\/+$/g, "") ?? "";
  const origin = new URL(request.url).origin;

  if (request.method !== "POST") {
    return jsonResponse(
      { error: "Method not allowed" },
      { status: 405, headers: { Allow: "POST" } },
    );
  }

  try {
    switch (endpoint) {
      case "signup": {
        assertSameOrigin(request);
        const body = await readJson(request);
        const result = await signup(body, clientIp(request));
        return jsonResponse(
          { user: result.user },
          { status: 201 },
          result.session,
        );
      }

      case "login": {
        assertSameOrigin(request);
        const body = await readJson(request);
        const result = await login(body, clientIp(request));
        return jsonResponse({ user: result.user }, {}, result.session);
      }

      case "refresh": {
        assertSameOrigin(request);
        const result = refreshSession(request);
        return jsonResponse({ user: result.user }, {}, result.session);
      }

      case "logout": {
        assertSameOrigin(request);
        logout(request);

        const headers = new Headers({ "Cache-Control": "no-store" });
        clearSessionCookies(headers);
        return Response.json({ ok: true }, { headers });
      }

      case "introspect": {
        const token = parseCookies(request)[ACCESS_COOKIE_NAME];
        const user = token ? introspectAccessToken(token) : null;
        return jsonResponse({ active: Boolean(user), user });
      }

      case "password-reset/request": {
        assertSameOrigin(request);
        const body = await readJson(request);
        const result = await requestPasswordReset(
          body,
          clientIp(request),
          origin,
        );

        return jsonResponse({
          message:
            "If an account with that email exists, password reset instructions have been sent.",
          ...result,
        });
      }

      case "password-reset/confirm": {
        assertSameOrigin(request);
        const body = await readJson(request);
        const token = typeof body.token === "string" ? body.token : "";
        await confirmPasswordReset(token, body.password, clientIp(request));

        const headers = new Headers({ "Cache-Control": "no-store" });
        clearSessionCookies(headers);
        return Response.json({ ok: true }, { headers });
      }

      default:
        return jsonResponse({ error: "Not found" }, { status: 404 });
    }
  } catch (error) {
    return errorResponse(error);
  }
}

export function loader() {
  // Every endpoint is POST-only; use the same response shape as the action.
  return jsonResponse(
    { error: "Method not allowed" },
    { status: 405, headers: { Allow: "POST" } },
  );
}
