/**
 * Build-time rendering strategy.
 *
 * No routes are prerendered: `/` reads the auth cookie to decide which CTAs to
 * show, so serving it as a frozen unauthenticated page would be wrong for
 * signed-in visitors. Dynamic routes are server-rendered at request time.
 */
import type { Config } from "@react-router/dev/config";

export default {
  async prerender() {
    return [];
  },
} satisfies Config;
