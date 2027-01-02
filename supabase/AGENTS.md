# Supabase Rules — PostgreSQL & Edge Functions

Inherits `/AGENTS.md`.

- **Layout**: `migrations/` (`YYYYMMDDHHMMSS_<name>.sql`) · `schemas/schema.<public|ai|langgraph>.sql` · `schemas/schema-reset.sql` · `seed.sql` · `functions/<name>/index.ts` & `_shared/` · `functions/deployed.json`.
- **Migrations / Schemas / Types**: `pnpx supabase db push --remote` (status: `migration list --remote`, reset: `db reset --remote`) · `make db-dump` (`scripts/db_dump.py`) · `make types` (`scripts/_generate_types.py`).
- **Edge Functions**: `make deploy-functions` (`--use-api`, no Docker; drift-guarded) · `make deploy-functions-status`. State tracked in `functions/deployed.json`.
- **DDL Invariants**: Enable RLS with scoped `SELECT`/`INSERT`/`UPDATE`/`DELETE` policies. Index every FK (`idx_<table>_<col>`). Add `created_at`/`updated_at` (`TIMESTAMPTZ`) + `trg_<table>_updated_at`. ENUMs for domain values only (UI labels in frontend). Identity via `auth.users` / `auth.uid()`.
- **Edge Invariants**: Handle `OPTIONS` via `corsHeaders` & `jsonResponse` (`_shared/cors.ts`). Validate JWTs via `supabaseClient.auth.getUser(token)`; `service_role` for background/webhook tasks only. Secrets via `Deno.env.get(...)`; keep ESM imports lean.
