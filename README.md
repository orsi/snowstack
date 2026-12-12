# Snowstack

![Snowstack](./snowstack.png)

> [!WARNING]
> This repository is an experiment in using AI as a learning tool for standard development practices and systems. It is not a production-ready authentication, DNS, registrar, or payment platform.

Snowstack explores two implementation areas:

- **JWT authorization**: access and refresh tokens, secure cookies, revocation, password reset, and same-origin session handling.
- **DNS and domain operations**: domain lookup and registration concepts through the OpenSRS test environment, with a local SQLite-backed learning data model.

The project is intentionally small and inspectable. It is a place to study boundaries, data flow, security tradeoffs, and vendor integrations while developing with AI assistance.

## What is implemented

- Public registration, login, logout, and protected pages
- Short-lived access JWTs and rotating refresh JWTs
- HttpOnly cookies (`SameSite=Lax`; `Secure` in production)
- Access and refresh-token revocation
- Single-use password reset tokens
- SQLite persistence via Node's built-in `node:sqlite`
- OpenSRS test-endpoint domain lookup and registration flows
- A local-domain dashboard for basic domain operations

## Experimental and unfinished areas

The following areas are incomplete and must not be treated as production features:

- **Email delivery**: password reset email delivery is not configured for production.
- **Renewal UI**: renewal and domain pricing behavior needs additional implementation and user-facing validation.
- **Environment configuration**: real registrar and mail credentials belong only in local environment variables or a secret manager.
- **Payment processing**: a provider-neutral placeholder flow validates synthetic card fields but makes no payment request.

Additional unfinished items are listed in [`TODO.md`](./TODO.md). Look for `EXPERIMENT WARNING` comments before changing or extending integration code.

## Quick start

```sh
npm install
cp .env.example .env
# Set JWT_SECRET in production: openssl rand -hex 32
npm run dev
```

Open <http://localhost:5173> and create an account. See [`AUTH.md`](./AUTH.md) for auth endpoints and behavior.

## Development

```sh
npm run dev         # development server
npm run db:seed     # reset and reseed the local database (never production)
npm run typecheck   # generated route types + TypeScript
npm run build       # production build
npm start           # serve the production build
```

See [`DEBUG_SEED.md`](./DEBUG_SEED.md) for synthetic debug data. Never add real credentials or personal data to the seed files.

## Safety and repository policy

- Never commit `.env`, `.env.local`, database files, API keys, JWT secrets, or personal data.
- The fixed JWT secret in development configuration is fake and must never be used outside development.
- OpenSRS requests must remain on the test endpoint.
- Revoke exposed credentials immediately and rotate local or deployed secrets if they are accidentally shared.
