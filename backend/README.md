# Backend starter

This directory contains a deliberately safe Cloudflare Worker foundation.

## What works in this scaffold
- Health endpoint: GET /health.
- Public capability catalog: GET /api/v1/catalog.
- Supabase Auth session validation for GET /api/v1/me and GET /api/v1/credits.
- D1 schema for accounts, credit ledger, generation jobs, assets, subscriptions and payment events.
- CORS allow-list support through ALLOWED_ORIGINS.

## What is intentionally disabled
- Paid AI generation.
- Credit reservation/capture/refunds.
- Payment checkout and webhooks.
- Public account registration UI.

These features must not be enabled until provider adapters, verified payment webhooks, idempotency, rate limits and end-to-end tests are complete. The API returns an explicit unavailable response instead of pretending to generate media.

## Deployment preparation

1. Create a Cloudflare Worker and D1 database in the project owner's Cloudflare account.
2. Replace the placeholder D1 database_id in wrangler.toml.
3. Apply migrations/0001_init.sql and then migrations/0002_credit_ledger_triggers.sql, in order.
4. Configure Supabase Auth and set SUPABASE_URL and SUPABASE_ANON_KEY as Worker secrets/variables.
5. Set ALLOWED_ORIGINS to the exact production website origin.
6. Add AI provider credentials only as Worker Secrets after the relevant adapters are implemented.
7. Test account validation and ledger access before connecting any paid generation.

Example commands (run by the project owner in a terminal with Wrangler authenticated):

```bash
npx wrangler d1 create creator-ua
npx wrangler d1 execute creator-ua --remote --file=backend/migrations/0001_init.sql
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_ANON_KEY
npx wrangler secret put ALLOWED_ORIGINS
npx wrangler deploy
```

The commands are documentation only; no account, database, or paid service has been created by this commit.

## Generation request validation

- `POST /api/v1/generations/validate` checks the JSON request shape for text, image, video and music tasks.
- It rejects non-JSON bodies, malformed JSON, unsupported task types, prompts shorter than 3 characters or longer than 4,000 characters, and request bodies larger than 16 KB.
- This endpoint does not call an AI provider, reserve credits, or start a generation job. Its response explicitly reports `generationEnabled: false` and `estimatedCredits: null`.
- `POST /api/v1/generations` remains disabled until credit reservation/capture/refund, idempotency, provider adapters, abuse controls and end-to-end tests are implemented.

## Credit ledger safeguards

Migration `0002_credit_ledger_triggers.sql` keeps the cached account balance synchronized with signed ledger entries. A debit that would make the balance negative is rejected by the database, and ledger entries cannot be updated or deleted. This is a database-level safeguard, not yet a complete reservation/capture/refund workflow; generation and paid credits remain disabled.
