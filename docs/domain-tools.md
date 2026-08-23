# Domain Tools MVP

## Overview

Domain Tools is one category of the Codetools developer toolbox, implemented under `src/modules/domain-tools` and registered in the central tool catalog (`src/modules/catalog/domain/registry.ts`). Public tools live at flat SEO routes (`/[locale]/tools/<tool>`); the category landing lives at `/[locale]/tools/domain-tools`.

Public lookup tools do not require login. Domain monitoring requires Google login: unauthenticated visitors to the monitoring dashboard are redirected to the centralized login route, and monitoring API endpoints return `401` without a valid session. Authenticated ownership is stored by internal CodeTools user ID, not by raw Google `sub`.

## Routes

Canonical user-facing routes:

- Category landing: `/en/tools/domain-tools`
- DNS lookup empty form: `/en/tools/dns-lookup`
- DNS lookup result: `/en/tools/dns-lookup/google.com`
- WHOIS lookup empty form: `/en/tools/whois`
- WHOIS lookup result: `/en/tools/whois/google.com`
- Registrar checker empty form: `/en/tools/registrar`
- Registrar checker result: `/en/tools/registrar/google.com`
- Expiration checker empty form: `/en/tools/domain-expiration`
- Expiration checker result: `/en/tools/domain-expiration/google.com`
- Monitoring dashboard: `/en/tools/domain-tools/monitoring` (historical URL, kept as the auth `returnTo` contract)

Legacy grouped tool routes (`/tools/domain-tools/<tool>`) and old aliases 301 to the flat canonical routes through `next.config.ts`.

Subdomain handling: DNS lookup accepts subdomains (`/tools/dns-lookup/admin.google.com`). WHOIS, registrar, expiration, and monitoring operate at the registration level — subdomain input is reduced to the registrable domain (Public Suffix List via `tldts`): the middleware 308s tool URLs (`/tools/whois/admin.google.com` → `/tools/whois/google.com`), the lookup services normalize API input (with a `subdomain_reduced` info warning), and monitoring stores the registrable domain.

Submitting a public lookup form navigates to the canonical GET result URL. Result URLs are refresh-safe and shareable.

## Persistence And Migrations

Persistence is PostgreSQL-backed. Apply migrations with:

```bash
bun run db:migrate
```

Validate migration files without a DB connection with:

```bash
bun run db:migrate:check
```

Migration `migrations/0001_domain_tools.sql` introduces:

- `users`
- `user_oauth_accounts`
- `monitored_domains`
- `domain_notifications`
- `email_outbox`

No file-backed repositories are used for production behavior.

## Environment Variables

- `DATABASE_URL`: PostgreSQL connection string.
- `NEXT_PUBLIC_APP_URL`: public base URL for metadata, redirects, OAuth callback, sitemap, and robots.
- `AUTH_SECRET`: signed session secret. Required in production and at least 32 random characters.
- `GOOGLE_CLIENT_ID`: Google OAuth client ID.
- `GOOGLE_CLIENT_SECRET`: Google OAuth client secret.
- `DOMAIN_LOOKUP_TIMEOUT_MS`: DNS/RDAP/WHOIS timeout in milliseconds. Defaults to `6000`.
- `DOMAIN_DNS_RESOLVERS`: comma-separated public DNS resolvers. Defaults to `1.1.1.1,8.8.8.8`.
- `DOMAIN_MONITORING_CRON_SECRET`: bearer token required by monitoring and outbox cron routes.
- `DOMAIN_MONITORING_THRESHOLDS_DAYS`: comma-separated expiration notification thresholds. Defaults to `30,15,7,1`.
- `DOMAIN_MONITORING_INTERVAL_HOURS`: interval before a monitored domain is checked again. Defaults to `24`.
- `DOMAIN_MONITORING_BATCH_LIMIT`: maximum domains checked per monitoring cron run. Defaults to `100`.
- `EMAIL_OUTBOX_BATCH_LIMIT`: maximum outbox messages claimed per worker run. Defaults to `50`.
- `EMAIL_OUTBOX_MAX_ATTEMPTS`: maximum send attempts before dead-letter. Defaults to `3`.
- `EMAIL_OUTBOX_RETRY_INTERVAL_MS`: retry delay after email failure. Defaults to `900000`.
- `EMAIL_OUTBOX_CLAIM_STALE_MS`: processing claim stale timeout. Defaults to `600000`.
- `SMTP_HOST`: SMTP host. Required in production for notifications.
- `SMTP_PORT`: SMTP port. Defaults by security mode.
- `SMTP_SECURITY`: `plain`, `starttls`, or `tls`. Use `plain` only for local development.
- `SMTP_USERNAME`: optional SMTP username.
- `SMTP_PASSWORD`: optional SMTP password.
- `SMTP_FROM`: sender email address. Required in production for notifications.
- `SMTP_TIMEOUT_MS`: SMTP connection/read timeout. Defaults to `10000`.
- `SMTP_HELO_DOMAIN`: domain used in `EHLO`. Defaults to `codetools.local`.

## Google Login

Create a Google OAuth Web application and configure this redirect URI:

```text
${NEXT_PUBLIC_APP_URL}/api/auth/google/callback
```

The implementation uses OAuth state validation, signed state payloads, nonce cookies, PKCE S256, verified Google email, and signed HTTP-only session cookies.

Tools should start login through the centralized route:

```text
/api/auth/login?locale=pt&returnTo=/pt/tools/domain-tools/monitoring
```

## Email Outbox

Monitoring checks do not send email directly. The monitoring flow:

1. Checks due monitored domains.
2. Updates `monitored_domains` with the latest normalized lookup state.
3. Inserts a unique `domain_notifications.fingerprint` for threshold/event dedupe.
4. Inserts `email_outbox` rows in the same DB transaction for newly inserted notification fingerprints.
5. The outbox worker atomically claims pending rows with `FOR UPDATE SKIP LOCKED` and marks them `processing`.
6. On success, rows become `sent`.
7. On failure, attempts increment and rows become `failed` with `next_retry_at`.
8. When attempts reach `EMAIL_OUTBOX_MAX_ATTEMPTS`, rows become `dead`.

Run monitoring plus one outbox processing pass:

```bash
curl -X POST \
  -H "Authorization: Bearer $DOMAIN_MONITORING_CRON_SECRET" \
  "$NEXT_PUBLIC_APP_URL/api/domain-tools/monitoring/cron"
```

Run only the outbox worker:

```bash
curl -X POST \
  -H "Authorization: Bearer $DOMAIN_MONITORING_CRON_SECRET" \
  "$NEXT_PUBLIC_APP_URL/api/domain-tools/email-outbox/process"
```

## Public API Endpoints

Public lookup APIs are still available for client-side integrations:

- `POST /api/domain-tools/dns`
- `POST /api/domain-tools/whois`
- `POST /api/domain-tools/registrar`
- `POST /api/domain-tools/expiration`

Request body:

```json
{ "domain": "example.com" }
```

Responses expose normalized DTOs only, never raw provider responses.

Application-level rate limiting is intentionally not implemented. The WAF owns rate limiting and abuse protection for these public endpoints.

## Monitoring API Endpoints

These endpoints require a valid session cookie and return `401` otherwise:

- `GET /api/domain-tools/monitoring/domains`
- `POST /api/domain-tools/monitoring/domains`
- `DELETE /api/domain-tools/monitoring/domains/:id`

Mutation endpoints reject cross-origin browser requests.

## Testing

Unit and route-boundary tests (no database required):

```bash
bun test
```

Repository integration tests run against a real PostgreSQL and skip automatically when `INTEGRATION_DATABASE_URL` is not set:

```bash
docker run -d --name codetools-it-pg \
  -e POSTGRES_PASSWORD=it -e POSTGRES_USER=it -e POSTGRES_DB=codetools_it \
  -p 54329:5432 postgres:17-alpine

INTEGRATION_DATABASE_URL="postgresql://it:it@localhost:54329/codetools_it" bun run test:integration
```

They cover the user repo (OAuth upsert/linking), the monitoring repo (ownership isolation, due scheduling, notification dedupe, transactional rollback), and the email outbox (atomic concurrent claiming, retries, dead-letter, stale-claim recovery). In CI, the `integration-test` job provides the database as a service container.

End-to-end browser tests (Playwright, Chromium) cover the canonical route flows — form submit navigation, direct result URLs, old-route redirects, invalid domains, and the monitoring login gate:

```bash
bun run test:e2e
```

The E2E web server uses a separate `.next-e2e` build directory (`NEXT_DIST_DIR`) so it never fights over the `.next` lock with a running dev server.

## Known Limitations

- RDAP is preferred, but not all TLDs expose complete RDAP data.
- WHOIS fallback is best-effort and registry formats vary widely.
- Some registries redact registrar or expiration fields.
- Provider rate limits and timeouts are normalized instead of exposing raw provider responses.
- A reachable PostgreSQL database is required for Google login, monitoring, notification dedupe, and outbox processing.
- The SMTP adapter supports direct TLS and STARTTLS, but does not implement every SMTP authentication mechanism.

## Future Improvements

- Add richer monitoring signals, such as DNS record diffs and nameserver changes.
- Add deployment-level WAF documentation for public lookup abuse protection.
- Flip the CI `e2e` job to `allow_failure: false` after the first green pipeline run.
