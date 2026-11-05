/**
 * Route discovery via file conventions.
 *
 * Pages are flat files in app/routes; the backend API is one splat route:
 *
 *   routes/_index.tsx             -> /
 *   routes/login.tsx              -> /login
 *   routes/signup.tsx             -> /signup
 *   routes/_authenticated.tsx     -> pathless auth layout
 *   routes/_authenticated.dashboard.tsx -> /dashboard (child of layout)
 *   routes/password-reset.tsx      -> /password-reset
 *   routes/password-reset_.$token.tsx -> /password-reset/:token
 *                                      (`_` after a segment opts out of parent nesting)
 *   routes/api.auth.$.tsx         -> /api/auth/*
 *
 * API endpoints:
 *   POST /api/auth/signup
 *   POST /api/auth/login
 *   POST /api/auth/refresh
 *   POST /api/auth/logout
 *   POST /api/auth/introspect
 *   POST /api/auth/password-reset/request
 *   POST /api/auth/password-reset/confirm
 */
import { type RouteConfig } from "@react-router/dev/routes";
import { flatRoutes } from "@react-router/fs-routes";

export default flatRoutes() satisfies RouteConfig;
