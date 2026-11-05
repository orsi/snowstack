/**
 * Tiny in-memory rate limiter.
 *
 * This is intentionally simple: it slows brute-force attempts on login and
 * password reset without introducing Redis or per-user lockout state. It resets
 * when the server restarts and is per-instance, so it is not a full abuse
 * defense system—just one sensible layer for a small self-hosted service.
 */
import { AuthError } from "./errors";

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

function prune(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/**
 * Resolve the client IP for rate limiting. Behind a reverse proxy this relies
 * on x-forwarded-for; direct local requests fall back to "unknown" rather than
 * pretending to know a private address.
 */
export function clientIp(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const firstForwardedIp = forwardedFor?.split(",")[0]?.trim();
  return firstForwardedIp || "unknown";
}

export function enforceRateLimit(
  scope: string,
  key: string,
  limit: number,
  windowSeconds: number,
) {
  const now = Date.now();
  prune(now);

  const bucketKey = `${scope}:${key}`;
  const existing = buckets.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    buckets.set(bucketKey, {
      count: 1,
      resetAt: now + windowSeconds * 1000,
    });
    return;
  }

  existing.count += 1;
  if (existing.count > limit) {
    throw new AuthError(429, "Too many attempts. Try again later.");
  }
}
