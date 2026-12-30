# Plan 14: System Configuration Overhaul

**Status:** Planned  
**Scope:** Multi-phase overhaul removing Docker scaffolding, aligning local dev ports and tooling, pruning redundant scripts/`Makefile` targets, consolidating `.env` into a single root SSOT with Pydantic Settings, cleaning up stale configs/dependencies, and hardening CI/CD & CORS.

---

## Core Decisions

- **Docker:** Remove all Docker configs, Dockerfiles, compose files, and container entrypoints (both production and local development).
- **Local Dev Orchestration:** Use `pnpx concurrently` via `make dev` — no extra dependencies added to `frontend/package.json`, `backend/pyproject.toml`, or a root `package.json`.
- **Frontend Package Manager:** Standardize on `pnpm` / `pnpx` (`frontend/` already uses `pnpm@11.3.0`).
- **Supabase:** Use remote Supabase for development and production (replace local `npx supabase start` container lifecycle).
- **Local Ports:** Standardize frontend to `3000` and backend to `3001` (single-port access preserved via Vite's `/api` proxy: `http://localhost:3000/api/*` → `http://localhost:3001/api/*`).
- **Keep Intentionally:**
  - Root [tsconfig.json](../../tsconfig.json) (VS Code / extension project-root detection).
  - `.uv_python/` (already gitignored via inner `*`).
  - `deno.importMap` in [.vscode/settings.json](../../.vscode/settings.json) (`supabase/functions/deno.json` will be added later for local smoke tests).
  - `pydantic-settings` in [backend/pyproject.toml](../../backend/pyproject.toml) (will back `backend/src/lib/config.py` as backend SSOT).

---

## Phase 1: Remove Docker Scaffolding & Align Ports

### 1. Delete Docker Files
- Root: `docker-compose.yml`, `docker-compose.dev.yml`
- Frontend: `frontend/Dockerfile`, `frontend/.dockerignore`, `frontend/default.conf.template`
- Backend: `backend/Dockerfile`, `backend/.dockerignore`, `backend/entrypoint.sh`
- Supabase: `supabase/Dockerfile.dev`, `supabase/dev-entrypoint.sh`

### 2. Update Task Automation & Local Ports (`3000` / `3001`)
- [Makefile](../../Makefile):
  - Remove `docker-dev` and `docker-prod` targets (plus `.PHONY` and `help` entries).
  - Add `dev` target using `pnpx concurrently`:
    ```makefile
    dev:
    	pnpx concurrently -n backend,frontend -c blue,green "make dev-backend" "make dev-frontend"
    ```
- [backend/pyproject.toml](../../backend/pyproject.toml): update `run-dev` from `--port 8000` to `--port 3001`.
- [frontend/vite.config.ts](../../frontend/vite.config.ts): update `server.port` from `8080` to `3000` and `/api` proxy default `BACKEND_PORT` from `8090` to `3001`.
- [.env.example](../../.env.example): remove Docker-only variables (`COMPOSE_FILE`, `HOST_PORT`); set `FRONTEND_PORT=3000`, `BACKEND_PORT=3001`.
- Verify no stray hardcoded `8000`, `8080`, or `8090` references remain in active configs/scripts.

### 3. Verify
- Run `make check`.
- Run `make dev` and confirm `frontend` (`:3000`) and `backend` (`:3001`) start cleanly with `http://localhost:3000/api/*` proxying to `:3001`.

---

## Phase 2: Prune Automation Scripts & Consolidate `Makefile`

### 1. Scripts (`scripts/`)
- **Drop**:
  - `collect_env_files.sh` (unnecessary once `.env` is consolidated)
  - `_setup_langchain_postgres.py` (one-off bootstrap covered by `supabase/migrations/`)
  - `verify_supabase.mjs` (redundant with remote Supabase healthcheck)
  - `_verify_enum_tooltips.py` (remove unless moved to CI)
- **Replace with direct Supabase CLI**:
  - `migrate.py` → `supabase db push` / `supabase migration list`
  - `db_setup.py` → `supabase db reset --linked` (slim or drop)
- **Keep**:
  - `_generate_types.py` (generates both TS and Python contracts)
  - `verify_doc_coverage.py` (enforced by lint gates)
  - `deploy_edge_functions.py` (hash-based drift guards via `deployed.json`)
  - `db_dump.py` (if still snapshotting remote schemas/`seed.sql`)
  - `_env_helper.py` (slimmed to root `.env` in Phase 3)

### 2. `Makefile` Targets (16 → ~8–9)
- **Remove**: `docker-dev`, `docker-prod`, `db-setup`, `db-reset`, `migrate-status`, `migrate`, `db-dump-schema`, `db-dump-data`.
- **Keep**: `dev`, `dev-backend`, `dev-frontend`, `check`, `lint-backend`, `lint-frontend`, `build-frontend`, `types`, `deploy-functions` (plus `db-dump` if kept).

---

## Phase 3: Consolidate Environment Files & Backend Settings SSOT

- **Single source of truth**: Keep only root `.env` and `.env.example`.
- **Delete duplicate env files/templates** (after merging any needed values into root `.env`):
  - `.env.local`
  - `backend/.env`, `backend/.env.example`
  - `frontend/.env`, `frontend/.env.example`
  - `scripts/.env`
- **Frontend** ([frontend/vite.config.ts](../../frontend/vite.config.ts)): set `envDir: '..'` (Vite exposes only `VITE_*` vars to client code).
- **Backend SSOT (`backend/src/lib/config.py`)**:
  - Create `backend/src/lib/config.py` using `pydantic-settings` (`SettingsConfigDict(env_file=<repo-root>/.env, extra="ignore")`) as the single source of truth for env vars and backend runtime constants (ports, DB URI, OpenRouter settings, CORS origins, logging).
  - Replace direct `load_dotenv()` / `os.getenv()` calls in [backend/src/main.py](../../backend/src/main.py), [backend/src/lib/db.py](../../backend/src/lib/db.py), and [backend/src/lib/llm.py](../../backend/src/lib/llm.py) with the shared `settings` instance.
  - Update [backend/src/lib/code.md](../../backend/src/lib/code.md) to catalog `config.py`.
- **Scripts** ([scripts/_env_helper.py](../../scripts/_env_helper.py)): remove the 4-path fallback loop (`break` on first match) and load exclusively from `<repo-root>/.env`.

---

## Phase 4: Clean Up Stale Configs, Editor Setup & Dependencies

- **Drop legacy/duplicate files**:
  - [metadata.json](../../metadata.json) (leftover Google AI Studio template referencing Gemini API).
  - [frontend/vercel.json](../../frontend/vercel.json) (confirm standalone frontend deploys aren't used; keep root [vercel.json](../../vercel.json)).
- **Trim [supabase/config.toml](../../supabase/config.toml)**:
  - Audit the full file (especially any `[functions.*]` / `verify_jwt` entries) before editing.
  - Remove local-only runtime blocks (`[studio]`, `[local_smtp]`, `[db.pooler]`, etc.) while keeping `project_id` and any remote/function config required by Supabase CLI.
- **Fix [.vscode/launch.json](../../.vscode/launch.json)**:
  - Point Python debugger to `${workspaceFolder}/backend/.venv/bin/python`.
  - Update Node launch command to run from `frontend/` (or invoke `make dev`).
- **Frontend dependency & config cleanup**:
  - [frontend/package.json](../../frontend/package.json): move `vite` from `dependencies` to `devDependencies`; remove redundant `autoprefixer` if unused with Tailwind v4 + LightningCSS.
  - [frontend/vite.config.ts](../../frontend/vite.config.ts): remove dead commented-out obfuscator imports and config blocks.

---

## Phase 5: Harden CI/CD Workflows & Backend CORS

- **[.github/workflows/ci.yml](../../.github/workflows/ci.yml)**:
  - Remove/replace the `node ../scripts/verify_supabase.mjs` step.
  - Keep `python scripts/verify_doc_coverage.py all`.
  - Verify/pin action tags (`actions/checkout`, `actions/setup-python`, `actions/setup-node`, `pnpm/action-setup`, `astral-sh/setup-uv`).
- **[.github/workflows/cd.yml](../../.github/workflows/cd.yml)**:
  - Replace `python scripts/migrate.py --yes --no-types` with direct Supabase CLI (`supabase db push --include-all`).
  - Keep `python scripts/deploy_edge_functions.py --yes --strict` and the `deployed.json` commit step.
  - Verify/pin action tags.
- **Backend CORS** ([backend/src/main.py](../../backend/src/main.py)):
  - Replace `allow_origins=["*"]` (paired with `allow_credentials=True`) with env-driven `settings.cors_origins` from Phase 3's `config.py`.

---

## Phase 6: Documentation Alignment & Final Verification

- Update [docs/systems/devops_and_deployment.md](../systems/devops_and_deployment.md) to reflect the non-Docker `make dev` (`pnpx concurrently`), remote Supabase, consolidated `.env`, and updated CI/CD workflow.
- Update [backend/AGENTS.md](../../backend/AGENTS.md), [supabase/AGENTS.md](../../supabase/AGENTS.md), and root [AGENTS.md](../../AGENTS.md) to match pruned targets, scripts, and `config.py`.
- Leave historical [09-docker-containerization-observability.md](./09-docker-containerization-observability.md) as-is (optionally mark superseded).
- Add Plan 14 to [docs/plans/README.md](./README.md).
- Run `make check` and `make build-frontend`.
