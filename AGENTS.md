# Project instructions

## 1. Architecture

- Write code in one file and one function until splitting into more functions or files becomes obvious and necessary.
- Only create a function if the code is needed in multiple locations; even still, if the needed code is almost trivial or a one-liner, it can be duplicated.
- Only add a new file when it serves multiple consumers or marks a clear boundary.
- No barrel files (`index.ts`/`index.tsx`) — import directly from the owning module.
- Don't write clever code, write understandable code.

## 2. Actions and services

- Route actions and loaders handle the request/response only: parse and validate request data (returning a 4xx when invalid), call a BE service with typed arguments, then map the service result or thrown error to a response.
- BE services own the logic in between: all business rules and every database read and write.
- Actions and loaders must not import `getDb` or run SQL of any kind. If a route needs data, add or extend a service function.
- Services trust already-validated input. Do not put runtime input assertions or request validation in services.
- Prefer explicit function arguments over one flat input object when the required values are meaningful on their own; keep only genuinely optional settings in a trailing options object so the API stays clear and the call site reads naturally.

## 3. Code habits

- Nested ternaries are difficult to read. Prefer to write out if/else statements.
- Never build arrays or objects with spread + conditional ternary expressions to assemble branch-specific values. That pattern is hard to read and hard to maintain; use explicit if/else blocks or simple push logic instead.
- Avoid using Regular Expressions as much as possible, if you can.
- Favor direct validation and normalization over noisy boilerplate patterns that add repetition without improving safety or clarity.
- No cryptic aliases. A name like `const a = reply.attributes` tells the reader nothing and forces them to scroll back to find out what `a` is. Prefer using the original expression when the property chain is short (`reply.attributes.registry_createdate`), and only introduce a local when the chain is long enough that repeating it hurts readability — in that case use a descriptive name (`const attributes = reply.attributes`). Single letters and vague abbreviations (`a`, `r`, `tmp`, `data` for everything) are never acceptable names.

## 4. Frontend routes

- When adding a new frontend route, evaluate whether the main navigation and/or home page should link to it so users can actually discover it.
