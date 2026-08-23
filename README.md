# CodeTools App

CodeTools is a full-stack Next.js app for developer tools. The app uses the App Router, localized routes (`/pt`, `/en`), Tailwind CSS v4, shadcn/Base UI primitives, and a layered `core` / `infra` / `presentation` / `modules` structure.

## Local Development

1. Copy `.env.example` to `.env.local` and fill the values you need.
2. Run `bun run db:migrate` when `DATABASE_URL` points to a reachable PostgreSQL database.
3. Start the dev server with `bun dev`.
4. Open `http://localhost:3000/pt`.

## Docker Compose

This repo also ships a local Docker Compose stack aligned with `codetools-cd`,
but optimized for app development: it builds `codetools-app:local` from this
checkout and uses `postgres:17-alpine` with an init script that creates the
least-privilege app role.

```bash
cp stack.env.example stack.env
docker compose --env-file stack.env up -d --build
```

Open `http://localhost:2020/pt`.

Services:

- `postgres`: PostgreSQL on host port `2010`, persistent volume `postgres_data`.
- `app`: Next.js standalone runtime on host port `2020`; boot migrations run with `RUN_MIGRATIONS_ON_BOOT=true`, and DNS lookups use Docker's embedded resolver by default.
- `cronjob`: optional one-shot monitoring tick, available through the `cron` profile:

```bash
docker compose --env-file stack.env --profile cron run --rm cronjob
```

Useful commands:

```bash
docker compose --env-file stack.env logs -f app
docker compose --env-file stack.env exec postgres psql -U codetools -d codetools
docker compose --env-file stack.env down
```

## Commands

- `bun dev`: start Next.js locally.
- `bun test`: run Bun unit tests.
- `bun run lint`: run ESLint.
- `bun run typecheck`: run TypeScript without emitting files.
- `bun run build`: create a production build.
- `bun run db:migrate`: apply SQL migrations.
- `bun run db:migrate:check`: validate migration files without connecting to a database.

## Tool Catalog

Codetools is a general developer toolbox. Every tool is declared in the central registry (`src/modules/catalog/domain/registry.ts`) with its category, slug, auth requirement, shareable-input support, icon, and related tools. Navigation, category pages, tool pages, SEO metadata, sitemap, and robots rules all derive from the registry.

- All tools index: `/pt/tools`
- Category landing: `/pt/tools/domain-tools` (today the only populated category; new categories plug into the registry)
- Tool pages are flat SEO routes: `/pt/tools/<tool>` — e.g. `/pt/tools/dns-lookup/google.com`, `/pt/tools/whois/google.com`
- Domain monitoring (requires Google login): `/pt/tools/domain-tools/monitoring`

Google login is only required for the monitoring dashboard — to persist monitored domains to an account and receive email notifications through the database-backed email outbox.

See `docs/domain-tools.md` for environment variables, API endpoints, cron setup, SMTP setup, and known limitations.
