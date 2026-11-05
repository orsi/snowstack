# Self-Hosted Auth

A minimal, self-contained authentication service for same-origin applications. Clone it, configure a JWT secret, and embed it as your app's auth layer.

## Features

- Public registration with name, email, and password
- Login, logout, and protected pages
- Short-lived access JWTs and rotating refresh JWTs
- HttpOnly cookies (`SameSite=Lax`; `Secure` in production)
- Access-token revocation and refresh-token revocation
- Single-use password reset tokens
- Token introspection for other same-origin services
- SQLite persistence via Node's built-in `node:sqlite`
- Basic in-memory rate limiting

## Quick start

```sh
npm install
cp .env.example .env
# Set JWT_SECRET in production: openssl rand -hex 32
npm run dev
```

Open <http://localhost:5173> and create an account. See [`AUTH.md`](./AUTH.md) for endpoints, security behavior, and configuration.

## Development

```sh
npm run dev         # dev server
npm run db:seed     # replace auth tables with 25 mock rows per table (never production)
npm run db:empty    # clear auth table rows (never production)
npm run typecheck   # generated route types + TypeScript
npm run build       # production build
npm start           # serve the production build
```

See [`DEBUG_SEED.md`](./DEBUG_SEED.md) for the mock users and reset tokens used by `npm run db:seed`.

## Deployment

Set `JWT_SECRET`, then build and run:

```sh
npm ci
npm run build
JWT_SECRET=... npm start
```

The SQLite database always lives at `./data/auth.db`. That path is intentional: there is no `AUTH_DB_PATH` to misconfigure, and local development works without volume setup.

Container filesystems are ephemeral, so a container recreated during a deploy normally loses `/app/data`. If accounts and tokens must survive that, mount a volume:

```sh
docker volume create self-hosted-auth-data
docker run \
  -p 3000:3000 \
  -e JWT_SECRET=... \
  -v self-hosted-auth-data:/app/data \
  your-image
```

Non-container deployments use the regular filesystem and need no volume. Or use the provided Dockerfile, which writes to `/app/data`; mount that directory as a volume in production.
