# Project instructions

## Coding standards

- Nested ternaries are difficult to read. Prefer to write out if/else statements.
- Never build arrays or objects with spread + conditional ternary expressions to assemble branch-specific values. That pattern is hard to read and hard to maintain; use explicit if/else blocks or simple push logic instead.
- Avoid using Regular Expressions as much as possible, if you can.
- Favor direct validation and normalization over noisy boilerplate patterns that add repetition without improving safety or clarity.
- No cryptic aliases. A name like `const a = reply.attributes` tells the reader nothing and forces them to scroll back to find out what `a` is. Prefer using the original expression when the property chain is short (`reply.attributes.registry_createdate`), and only introduce a local when the chain is long enough that repeating it hurts readability — in that case use a descriptive name (`const attributes = reply.attributes`). Single letters and vague abbreviations (`a`, `r`, `tmp`, `data` for everything) are never acceptable names.

## Architecture

- Write code in one file and one function until splitting into more functions or files becomes obvious and necessary.
- Only create a function if the code is needed in multiple locations; even still, if the needed code is almost trivial or a one-liner, it can be duplicated.
- Only add a new file when it serves multiple consumers or marks a clear boundary.
- No barrel files (`index.ts`/`index.tsx`) — import directly from the owning module.
- Don't write clever code, write understandable code.

## Actions and services

- Route actions and loaders handle the request/response only: parse and validate request data (returning a 4xx when invalid), call a BE service with typed arguments, then map the service result or thrown error to a response.
- BE services own the logic in between: all business rules and every database read and write.
- Actions and loaders must not import `getDb` or run SQL of any kind. If a route needs data, add or extend a service function.
- Services trust already-validated input. Do not put runtime input assertions or request validation in services.
- Prefer explicit function arguments over one flat input object when the required values are meaningful on their own; keep only genuinely optional settings in a trailing options object so the API stays clear and the call site reads naturally.
- After a successful registrar/payment call, local bookkeeping writes run inside a try/catch that only logs: a completed external operation must never be reported as failed because a local row could not be written.

## Frontend routes

- Routes are flat files in `app/routes/` (fs-routes; see the map in `app/routes.ts`). A `_` suffix opts out of parent nesting; the pathless `_authenticated.tsx` layout guards pages and reads the user with `getSessionUser(request)`.
- Route types are generated into `.react-router/types`. Run `npm run typecheck` (which runs `react-router typegen && tsc`) after route changes — never bare `tsc`.
- When adding a new frontend route, evaluate whether the main navigation and/or home page should link to it so users can actually discover it.

## Stack and layout

- React Router v7 SSR app (no prerendering — `/` and pages read the session cookie at request time) with Tailwind v4 via Vite.
- All server-only code lives under `app/.server/` (dotted directories are excluded from the client bundle): `db.ts` (shared SQLite schema/connection), `auth/` (sessions, tokens), `domain/` (domain-registration services), `payments/` (Helcim), `third-party/`.
- `app/.server/third-party/` owns all vendor protocol details (OpenSRS XML/XCP, Helcim API). The services in `domain/` and `payments/` call it with neutral types; never leak vendor request/response shapes upward.
- SQLite via Node's built-in `node:sqlite`, fixed path `./data/app.db` (not configurable). The schema is one string, `AUTH_SCHEMA` in `app/.server/db.ts`, applied as `CREATE TABLE IF NOT EXISTS` on first `getDb()`. There is no migration tooling: new tables appear on next boot automatically, but adding a column to an existing table is not handled — recreate the DB or write a manual `ALTER` instead.

## Commands

- `npm run dev` — dev server. The React Router Vite plugin auto-loads `.env` into `process.env` for `npm run dev` and `npm run build`; `npm start` (`react-router-serve`) does not, so a production server needs real env vars.
- `npm run db:seed` — destructive: wipes and reseeds all tables with 25 deterministic mock users (credentials and token states in `DEBUG_SEED.md`). Refuses to run when production environment markers are set.
- Tests have no npm script. They are `node:test` + `node:assert/strict` in `.test.ts` files co-located with the module they cover. Run one with `node --test --experimental-strip-types app/.server/domain/revoke.test.ts`.
- `npm run typecheck` — `react-router typegen && tsc`.
- There is no linter. Prettier (with prettier-plugin-tailwindcss) is the formatter: `npx prettier --check <changed files>`, and `--write` when formatting your own changes.

## Environment

- `JWT_SECRET` is required outside development; in dev it falls back to a fixed fake secret so sessions survive dev-server restarts. An unset `JWT_SECRET` with `NODE_ENV` not set to `development` fails closed.
- OpenSRS: `OPENSRS_RESELLER_USERNAME` + `OPENSRS_API_KEY`; anything other than `OPENSRS_ENV=live` (including unset) hits the test endpoint (`horizon.opensrs.net`).
- Helcim payments default to sandbox (`HELCIM_ENV`); developer test cards are hardcoded in `app/.server/third-party/helcim.ts`.
- `AUTH_ALLOW_INSECURE_COOKIES=true` is only for local production-build smoke tests over plain HTTP; never in real deployments (see `AUTH.md` for endpoint and security details).
