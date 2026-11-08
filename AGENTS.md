# Project instructions

- Write code in one file and one function until splitting into more functions or files becomes obvious and necessary.
- Only create a function if the code is needed in multiple locations; even still, if the needed code is almost trivial or a one-liner, it can be duplicated
- Only add a new file when it serves multiple consumers or marks a clear boundary.
- No barrel files (`index.ts`/`index.tsx`) — import directly from the owning module.
- Don't write clever code, write understandable code

# Actions and services

- Route actions and loaders handle the request/response only: parse and validate request data (returning a 4xx when invalid), call a BE service with a typed input, then map the service result or thrown error to a response.
- BE services own the logic in between: all business rules and every database read and write.
- Actions and loaders must not import `getDb` or run SQL of any kind. If a route needs data, add or extend a service function.
- Services trust already-validated input. Do not put runtime input assertions or request validation in services.
- Pass what the service needs as one input object, including the signed-in user's id when the service reads or writes user-owned data.

# Code habits

- Nested ternaries are difficult to read. Prefer to write out if/else statements.
- Avoid using Regular Expressions as much as possible, if you can
- No cryptic aliases. A name like `const a = reply.attributes` tells the reader nothing and forces them to scroll back to find out what `a` is. Prefer using the original expression when the property chain is short (`reply.attributes.registry_createdate`), and only introduce a local when the chain is long enough that repeating it hurts readability — in that case use a descriptive name (`const attributes = reply.attributes`). Single letters and vague abbreviations (`a`, `r`, `tmp`, `data` for everything) are never acceptable names.

# Frontend routes

- When adding a new frontend route, evaluate whether the main navigation and/or home page should link to it so users can actually discover it.
