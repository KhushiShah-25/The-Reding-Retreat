# The Reading Retreat

> **Live preview:** [Open The Reading Retreat](https://retreat.52.62.61.16.nip.io/)
> Temporary AWS Lightsail preview using Clerk development keys. See [AWS preview details](deploy/aws/README.md).

The project contains a Next.js frontend and three Express microservices:

- `frontend`: Next.js and Clerk on port 3000.
- `services/user`: Clerk session exchange, profiles, and MongoDB on port 5000.
- `services/author`: blog authoring, Gemini helpers, Cloudinary uploads, and RabbitMQ publishing on port 5001.
- `services/blog`: blog reads, comments, saved posts, Redis caching, and RabbitMQ consumption on port 5002.

## Run the complete local stack

Docker Desktop must be running. The local environment files must already be present in `frontend/.env.local` and each `services/*/.env` directory. They are ignored by Git and excluded from Docker build contexts.

Stop any frontend or service processes already running on ports 3000–5002 before starting the containerized stack.

On a fresh local setup, copy each `.env.example` to `.env`, copy `frontend/.env.example` to `.env.local`, set the provider values, then run `npm run keys:rotate:local` once to generate a local RS256 key pair. That command removes the older shared `JWT_SEC` setting, stores the private signing key only in `services/user/.env`, and shares only the public verification key with author/blog. Running it again invalidates existing application sessions, so users will need to sign in again.

From the repository root, run:

```powershell
npm run stack:up
```

This builds and starts all four application containers plus MongoDB, Redis, and RabbitMQ. Compose reads the frontend Clerk publishable key from `frontend/.env.local`, and reads each service's private settings from its local `.env` file. The app containers use Docker network hostnames for MongoDB, Redis, and RabbitMQ; the browser uses the published localhost URLs.

After the first sign-in, add a small starter library to the dedicated TheReadingRetreat database:

```powershell
npm run seed:demo
```

This adds three stories under the configured admin account, is safe to run again, and asks the cache outbox to refresh the public feed. The cover art is served from the frontend's local `public/reading-covers` folder.

Open <http://localhost:3000>. The admin dashboard is at <http://localhost:3000/admin> and is restricted to the configured `ADMIN_EMAIL`. It displays live dependency health, a recent user directory, and blog moderation actions. RabbitMQ management is at <http://localhost:15672> using the local-only `blogapp` / `local-dev-password` credentials.

Useful commands:

```powershell
npm run stack:status
npm run check:health
npm run check:security
npm run check:flows
npm test
npm run backup:data
npm run stack:down
```

`check:health` checks the frontend and all three service readiness endpoints. `check:security` verifies that sensitive API routes reject requests without a bearer token. `check:flows` runs disposable authenticated blog, image, comment, saved-post, cache, and admin authorization checks against the local Compose stack; it deletes its test records and uploaded image. Gemini calls are also attempted, but reported as temporary warnings if Google returns a transient unavailable response. `npm test` runs the service unit tests. `backup:data` writes MongoDB and Neon dumps to the ignored local `backups/` folder. `stack:down` stops containers but preserves their data volumes. Do not publish the local RabbitMQ credentials or expose the Compose ports to the public internet.

Authors can save in-progress drafts without a cover image at `/blog/drafts`, then publish them when ready. Published stories support up to eight tags and an estimated reading time. Author profiles list published stories; each story links to category/tag recommendations. Admins can hide and restore a story without deleting it, or permanently remove it. Public feed, detail, and author queries exclude drafts and hidden stories.

MongoDB is stored in the `TheReadingRetreat` database on the Compose instance. The backend uses the dedicated Neon project and `TheReadingRetreat` database for Postgres; Neon is external and is not created by Compose. The author service creates the required Postgres tables on startup. Redis and RabbitMQ use persistent local volumes.

The author service applies versioned Postgres schema migrations from `services/author/src/migrations` at startup. Migrations are forward-only and recorded in `schema_migrations`. Blog create/update/hide/delete writes a durable cache-invalidation outbox record; the author service retries pending publishes after broker failures. The blog consumer retries failed invalidations three times, then sends them to the `cache-invalidation.dead-letter` queue. Invalidation is idempotent by event ID. `/metrics` exposes request totals; author metrics also include the pending/retrying outbox count, and blog metrics include processed/retried/dead-lettered consumer totals. Keep metrics endpoints private in production. `npm run backup:data` creates compressed MongoDB and custom-format Neon dumps under `backups/`; the dump files are ignored by Git. Restore into a separate database first and verify it before changing the application connection. Neon also provides managed restore points in its console.

## Run without application containers

To work on the frontend alone, start the local infrastructure and services separately:

```powershell
docker compose --env-file frontend/.env.local up -d mongodb redis rabbitmq
```

Then run `npm install` and `npm run dev` from `frontend`, `services/user`, `services/author`, and `services/blog` in separate terminals. For service production builds, run `npm run build` followed by `npm start` in each service folder.

## Configuration

Keep provider credentials in the ignored local env files. The frontend needs `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `ADMIN_EMAIL`, and its public service URLs. The user service needs its Mongo URI, matching Clerk keys, Cloudinary credentials, `ADMIN_EMAIL`, the RS256 private signing key, and the public verification key. Author needs Neon `DB_URL`, Gemini and Cloudinary credentials, RabbitMQ settings, `ADMIN_EMAIL`, and the public verification key. Blog needs Neon `DB_URL`, `REDIS_URL`, RabbitMQ settings, and the public verification key.

Keep the existing `Rabbimq_*` spelling because the service code reads those names. Local Compose overrides RabbitMQ and Mongo/Redis hosts with container network names. For non-Compose development, the service `.env` files should point to localhost for the local Docker dependencies. Neon Postgres remains a hosted dependency.

Google OAuth is not used. Authentication uses Clerk. The `/admin` page checks the signed-in primary email against server-only `ADMIN_EMAIL`; backend admin APIs independently check the email in the signed JWT. In Compose, the frontend uses internal service URLs for health checks, while browser API requests use the public localhost URLs.

## Production deployment checklist

The local Compose stack is not a production deployment. Before deployment, configure production Clerk keys and allowed domains, public frontend/service URLs, `CORS_ORIGIN` for the production frontend origin, TLS, private provider connection strings, and managed production MongoDB/Redis/RabbitMQ resources. Replace Compose development RabbitMQ credentials with secrets provided by the deployment platform. Restrict network access to databases and brokers, and back up persistent data.

Each API exposes `/health/live` for process liveness and `/health/ready` for dependency readiness. Keep these checks private or restrict access at the edge if the hosting platform exposes them publicly. Admin API credentials and `ADMIN_EMAIL` must be set in the user and author service environments.

The user service verifies the Clerk session and exchanges it for a one-hour internal application JWT. It signs with an RS256 private key; author and blog verify the issuer, audience, subject, expiry, and user claims using only the public key. Sign in again after updating to a build with the stricter token checks so the app can replace any older session cookie. The AI helper routes require a valid app JWT and share a per-user limit of 10 requests per 15 minutes. Story HTML is sanitized before storage. Feed invalidation uses Redis SCAN in batches to clear search/category/tag variants without blocking Redis with `KEYS`.

## Live AWS preview

The app is available at [https://retreat.52.62.61.16.nip.io](https://retreat.52.62.61.16.nip.io/). It runs on AWS Lightsail in Sydney, with HTTPS handled by Caddy. The preview uses Clerk development keys and a temporary nip.io hostname; availability depends on the preview instance remaining running.

See [deploy/aws/README.md](deploy/aws/README.md) for deployment setup and operating notes.
