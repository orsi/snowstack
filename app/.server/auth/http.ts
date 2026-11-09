/**
 * HTTP-level helpers for the auth service.
 *
 * This module is the boundary between the business logic in service.ts and the
 * HTTP responses produced by routes. It owns cookie serialization, JSON
 * responses, same-origin checks, and basic request validation. Keeping these
 * rules here prevents each route from re-implementing (and subtly mis-setting)
 * cookie security attributes.
 */
import {
  ACCESS_TOKEN_SECONDS,
  ALLOW_INSECURE_COOKIES,
  IS_PRODUCTION,
  REFRESH_TOKEN_SECONDS,
} from "./config";
import { AuthError } from "./errors";

/**
 * Shape returned to browsers and other services. Never expose more than this;
 * `password_hash` and token data are server-side implementation details.
 */
export type PublicUser = {
  id: string;
  name: string;
  email: string;
};

export function publicUser(
  row: Record<string, unknown> | undefined,
): PublicUser | null {
  if (!row) return null;
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
  };
}

// Cookie parsing is deliberately small; the auth service only needs its own
// two cookies, not general RFC 6265 edge cases.
export function parseCookies(request: Request): Record<string, string> {
  const raw = request.headers.get("cookie") ?? "";
  const cookies: Record<string, string> = {};

  for (const part of raw.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const separator = trimmed.indexOf("=");
    if (separator < 0) continue;
    const name = trimmed.slice(0, separator);
    const value = trimmed.slice(separator + 1);
    cookies[name] = decodeURIComponent(value);
  }

  return cookies;
}

/**
 * Cookie names are deliberately generic so the service can be embedded by
 * different projects without carrying a product name into every header.
 */
export const ACCESS_COOKIE_NAME = "auth_access";
export const REFRESH_COOKIE_NAME = "auth_refresh";

/**
 * Refresh cookies are only needed by the API refresh/logout endpoints, not by
 * page requests. Sending them only under /api keeps them off ordinary traffic.
 */
export const API_COOKIE_PATH = "/api";

type CookieOptions = {
  path: string;
  maxAge: number;
};

/**
 * Serialize a hardened cookie header.
 *
 * - HttpOnly: JavaScript cannot read the token, reducing XSS impact.
 * - SameSite=Lax: browsers won't send it on cross-site POST requests.
 * - Secure: omitted only in local development or explicit test builds.
 * - Path: set by the caller; refresh tokens are scoped to /api.
 */
export function serializeCookie(
  name: string,
  value: string,
  { path, maxAge }: CookieOptions,
) {
  const attributes = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${path}`,
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.max(0, Math.floor(maxAge))}`,
  ];

  if (IS_PRODUCTION && !ALLOW_INSECURE_COOKIES) {
    attributes.push("Secure");
  }
  return attributes.join("; ");
}

export function accessCookie(token: string) {
  return serializeCookie(ACCESS_COOKIE_NAME, token, {
    path: "/",
    maxAge: ACCESS_TOKEN_SECONDS,
  });
}

export function refreshCookie(token: string) {
  // Refresh credentials are only useful for refresh/logout, so scope them away.
  return serializeCookie(REFRESH_COOKIE_NAME, token, {
    path: API_COOKIE_PATH,
    maxAge: REFRESH_TOKEN_SECONDS,
  });
}

export function clearAccessCookie() {
  return serializeCookie(ACCESS_COOKIE_NAME, "", { path: "/", maxAge: 0 });
}

export function clearRefreshCookie() {
  return serializeCookie(REFRESH_COOKIE_NAME, "", {
    path: API_COOKIE_PATH,
    maxAge: 0,
  });
}

export function setSessionCookies(
  headers: Headers,
  tokens: { accessToken: string; refreshToken: string },
) {
  headers.append("Set-Cookie", accessCookie(tokens.accessToken));
  headers.append("Set-Cookie", refreshCookie(tokens.refreshToken));
}

export function clearSessionCookies(headers: Headers) {
  headers.append("Set-Cookie", clearAccessCookie());
  headers.append("Set-Cookie", clearRefreshCookie());
}

/**
 * JSON responses are marked no-store because auth endpoints return tokens and
 * user state; caches must not reuse them.
 */
export function jsonResponse(
  body: unknown,
  init: ResponseInit = {},
  session?: { accessToken: string; refreshToken: string },
) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store");
  headers.set("Content-Type", "application/json; charset=utf-8");

  if (session) setSessionCookies(headers, session);

  return Response.json(body, { ...init, headers });
}

/**
 * Convert service errors to safe client responses. Known AuthErrors keep their
 * status and message; anything else is logged and returned as a generic 500.
 */
export function errorResponse(error: unknown) {
  if (error instanceof AuthError) {
    return jsonResponse({ error: error.message }, { status: error.status });
  }

  console.error("[auth] Unexpected error", error);
  return jsonResponse({ error: "Internal server error" }, { status: 500 });
}

/**
 * Bound and validate JSON bodies before parsing them. This prevents oversized
 * payloads and makes route handlers predictably deal with objects rather than
 * arbitrary JSON values.
 */
export async function readJson(
  request: Request,
  maxBytes = 16 * 1024,
): Promise<Record<string, unknown>> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new AuthError(413, "Request body too large");
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new AuthError(415, "Expected application/json");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new AuthError(400, "Invalid JSON body");
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AuthError(400, "Expected a JSON object");
  }

  return body as Record<string, unknown>;
}

/**
 * Same-origin guard for cookie-authenticated, state-changing requests.
 * Requests without Origin are allowed for server-to-server/curl clients;
 * browsers send Origin on state-changing requests in modern engines.
 */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin")?.toLowerCase();
  // Non-browser clients often omit Origin; browsers send it on state-changing
  // requests, which is the case this guard protects.
  if (!origin) return;

  const urlOrigin = new URL(request.url).origin.toLowerCase();

  const host = (
    request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  )
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const protocol = (
    request.headers.get("x-forwarded-proto") ??
    new URL(request.url).protocol.replace(/:$/, "")
  )
    .split(",")[0]
    ?.trim()
    .toLowerCase();
  const hostOrigin = host && protocol ? `${protocol}://${host}` : undefined;

  if (origin !== urlOrigin && origin !== hostOrigin) {
    throw new AuthError(403, "Cross-origin request rejected");
  }
}
