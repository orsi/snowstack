# Multi-stage build for a small production image.
#
# Stage 1 installs all dependencies (including devDependencies) so the React
# Router build can run. Stage 2 installs only production deps for the final
# runtime. Stage 3 compiles the app. Stage 4 copies just the runtime assets.

# Development/build dependencies: needed for vite, react-router, typescript.
FROM node:24-alpine AS development-dependencies-env
COPY . /app
WORKDIR /app
RUN npm ci

# Production dependencies: keeps the final image lean and reduces attack surface.
FROM node:24-alpine AS production-dependencies-env
COPY ./package.json package-lock.json /app/
WORKDIR /app
RUN npm ci --omit=dev

# Build stage: full source + dev deps are available to produce client/server output.
FROM node:24-alpine AS build-env
COPY . /app/
COPY --from=development-dependencies-env /app/node_modules /app/node_modules
WORKDIR /app
RUN npm run build

# Runtime stage: no source, no dev dependencies, only build output + prod deps.
FROM node:24-alpine
COPY ./package.json package-lock.json /app/
COPY --from=production-dependencies-env /app/node_modules /app/node_modules
COPY --from=build-env /app/build /app/build
WORKDIR /app

# JWT_SECRET is required for auth operations in production. Persist /app/data as
# a volume so the container's writable layers can be replaced without losing
# SQLite. Example:
#   docker volume create self-hosted-auth-data
#   docker run -p 3000:3000 -e JWT_SECRET=... -v self-hosted-auth-data:/app/data your-image
# The app always uses ./data/auth.db inside the container (/app/data/auth.db).
CMD ["npm", "run", "start"]
