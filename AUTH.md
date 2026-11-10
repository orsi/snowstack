# Auth service

This repository contains a small, self-contained auth server for same-origin applications, now extended with .CA domain registration (via OpenSRS) and payment checkout (via Helcim). It is intended for projects hosted on one domain and reused as the bootstrapping auth layer for other services.

## What is included

- Public user registration: name, email, password
- Login, logout, dashboard session
- Short-lived access JWTs and rotating refresh JWTs
- HttpOnly cookie delivery (`SameSite=Lax`; `Secure` in production)
- Refresh cookie scoped to `/api`, so ordinary page requests never send it
- Access-token revocation (`jti`) and refresh-token revocation
- Password reset request/confirm with single-use, hashed, expiring tokens
- Token introspection for other same-origin services
- Basic in-memory rate limiting
- SQLite persistence via Node's built-in `node:sqlite`

## Setup

```sh
cp .env.example .env
# Set JWT_SECRET in production; generate with `openssl rand -hex 32`.
npm install
npm run dev
```

The database always lives at `./data/app.db`; the path is intentionally not configurable.

That works without extra setup on a normal host because files written to the project persist across restarts. It is not enough by itself inside a container: container filesystems are usually ephemeral, so recreating the container during a deploy would discard `/app/data`. For container deployments, mount a volume:

```sh
docker volume create self-hosted-auth-data
docker run -p 3000:3000 -e JWT_SECRET=... -v self-hosted-auth-data:/app/data your-image
```

Local development uses the same path; no volume is required there.

For local testing, `npm run db:seed` replaces all auth rows with 25 deterministic mock rows per table. It is destructive — there is no separate empty script; run `db:seed` to reset. The script refuses to run when common production environment markers are set; [`DEBUG_SEED.md`](./DEBUG_SEED.md) documents the mock users.
If you run a production build over plain local HTTP for smoke tests, set `AUTH_ALLOW_INSECURE_COOKIES=true`, but never set it in real deployments.
The domain registration and payment features additionally read `OPENSRS_*` (test endpoint unless `OPENSRS_ENV=live`) and `HELCIM_*` (sandbox by default) from the environment; see `.env.example`.

## HTTP endpoints

All endpoints are same-origin and accept/return JSON. State-changing requests reject cross-origin `Origin` headers.

- `POST /api/auth/signup` — `{ name, email, password }` → `201 { user }` + cookies
- `POST /api/auth/login` — `{ email, password }` → `{ user }` + cookies
- `POST /api/auth/refresh` — uses refresh cookie → rotates it + access cookie
- `POST /api/auth/logout` — revokes current access/refresh tokens and clears cookies
- `POST /api/auth/introspect` — validates access cookie → `{ active, user? }`
- `POST /api/auth/password-reset/request` — `{ email }` → generic response; dev may include a reset link
- `POST /api/auth/password-reset/confirm` — `{ token, password }` → `{ ok: true }`, clears cookies and revokes sessions

Other services should call `POST /api/auth/introspect` with the browser's cookies forwarded, or pass the cookie through the original request. They should not access the SQLite database directly.

## Pages

- `/` — home; shows signed-out CTAs or a link to the dashboard
- `/signup` — create account
- `/login` — sign in
- `/dashboard` — protected page; also lists the user's registered domains and supports session and domain actions (lock/unlock, transfer-in)
- `/domains/search` — .CA domain availability search (registration links from results)
- `/domains/register?domain=...` — registration form for an available .CA domain
- `/services` — static explainer page about the services behind the stack (payments etc.)
- `/password-reset` — request reset link
- `/password-reset/:token` — set a new password

## Security notes

- Passwords are bcrypt-hashed (cost 12) and must be at least 12 characters.
- JWT secrets come from `JWT_SECRET`; auth-token operations fail closed unless `NODE_ENV` is `development`, so a production server must be started with one. Development falls back to a fixed fake secret so sessions survive dev-server restarts.
- Access tokens live 15 minutes; refresh tokens live 30 days and rotate on refresh.
- Password reset bumps the user's token version and revokes refresh tokens.
- Reset responses do not reveal whether an email exists.
- Public registration is enabled; protect downstream resources by requiring authentication/authorization there.
- Email delivery is a placeholder. In development, reset links are shown in the UI/logged; in production they must be wired to an email service.

## Minimal validation loop

```sh
npm run typecheck
npm run build
```
