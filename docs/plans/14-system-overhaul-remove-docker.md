# Plan 14: System Configuration Overhaul

> **Status:** 🟢 **COMPLETED**  
> **Created:** 2026-12-30  
> **Last Updated:** 2026-12-30  
> **Scope:** Multi-phase overhaul removing Docker scaffolding, aligning local dev ports and tooling, pruning redundant scripts/`Makefile` targets, consolidating `.env` into a single root SSOT with Pydantic Settings, cleaning up stale configs/dependencies, and hardening CI/CD & CORS.

## 📋 Objectives & Verification Checklist

- [x] **Phase 1:** Remove Docker scaffolding and align local dev ports (`3000` / `3001`).
- [x] **Phase 2:** Prune automation scripts and consolidate `Makefile` targets (`19 → 13`).
- [x] **Phase 3:** Consolidate `.env` into root SSOT and create `backend/src/lib/config.py` (`pydantic-settings`).
- [x] **Phase 4:** Clean up stale configs, editor setup, and frontend dependencies.
- [x] **Phase 5:** Harden CI/CD workflows and env-driven backend CORS.
- [x] **Phase 6:** Align documentation and verify with `make check` and `make build-frontend`.
- [x] Merge/delete remaining duplicate local `.env` files (`.env.local`, `backend/.env`, `frontend/.env`, `scripts/.env`).
- [x] Reconcile drifted Edge Functions before relying on `--strict` in CD (deployed all 11 with `--use-api --yes --strict`; updated `deploy_edge_functions.py`, `Makefile`, `cd.yml`, and docs).
- [x] Update remaining `8000`→`3001` port fallbacks in Edge Functions, tests, and notebooks.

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

## Phase 1: Remove Docker Scaffolding & Align Ports ✅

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

### 3. Remaining Port Carryovers (Non-Core Configs) ✅
- Edge functions (`8000` → `3001`, deployed via `--use-api`):
  - [supabase/functions/trigger-submission-evaluation/index.ts](../../supabase/functions/trigger-submission-evaluation/index.ts)
  - [supabase/functions/trigger-material-analysis/index.ts](../../supabase/functions/trigger-material-analysis/index.ts)
- Tests & notebooks (`8090` → `3001`):
  - [backend/tests/test_fastapi_endpoints.py](../../backend/tests/test_fastapi_endpoints.py)
  - [backend/tests/README.md](../../backend/tests/README.md)
  - [backend/notebooks/knowledge_base_demo.py](../../backend/notebooks/knowledge_base_demo.py)
  - [backend/notebooks/00_knowledge_base_in_action.ipynb](../../backend/notebooks/00_knowledge_base_in_action.ipynb)

### 4. Verify ✅
- `lint-backend`, `lint-frontend`, and `lint-docs` all passed.
- `make dev` verified on `:3000`, `:3001`, and `http://localhost:3000/api/health` proxying to `:3001`.

---

## Phase 2: Prune Automation Scripts & Consolidate `Makefile` ✅

### 1. Scripts (`scripts/`)
- **Dropped**:
  - `collect_env_files.sh`
  - `_setup_langchain_postgres.py`
  - `migrate.py` (replaced by `pnpx supabase db push --remote` / `pnpx supabase migration list --remote`)
  - `db_setup.py` (replaced by `pnpx supabase db reset --remote`)
- **Kept** (aligned to `pnpx supabase` + `--remote`; `--linked` is deprecated and default is `--local`):
  - `verify_supabase.mjs` (CI static gate validating migration filename format/uniqueness/non-empty, `deployed.json` validity, and TypeScript transpilation of `supabase/functions/**/*.ts` — not redundant with remote healthchecks)
  - `_verify_enum_tooltips.py` (called by `scripts/_generate_types.py` during `make types`)
  - `_generate_types.py` (switched to `pnpx supabase`)
  - `verify_doc_coverage.py` (enforced by lint gates)
  - `deploy_edge_functions.py` (switched to `pnpx supabase`; hash-based drift guards via `deployed.json`)
  - `db_dump.py` (switched to `pnpx supabase` and `--remote`; banner hint updated to `make db-dump`)
  - `_env_helper.py` (slimmed to root `.env` and without `host.docker.internal` in Phase 3)

### 2. `Makefile` Targets (19 defined + dead `lint` in `.PHONY` → 13)
- **Removed**: `lint` (dead `.PHONY` entry), `db-setup`, `db-reset`, `migrate-status`, `migrate`, `db-dump-schema`, `db-dump-data` (`docker-dev` and `docker-prod` removed in Phase 1).
- **Kept**: `help`, `dev`, `dev-backend`, `dev-frontend`, `check`, `lint-backend`, `lint-frontend`, `lint-docs`, `build-frontend`, `db-dump`, `types`, `deploy-functions`, `deploy-functions-status`.

---

## Phase 3: Consolidate Environment Files & Backend Settings SSOT (Code Complete)

- **Single source of truth**: Keep only root `.env` and `.env.example` (add `CORS_ORIGINS` to `.env.example` for Phase 5's `settings.cors_origins`).
- **Delete duplicate env files/templates** (after merging any needed values into root `.env`):
  - `.env.local`
  - `backend/.env`, `backend/.env.example`
  - `frontend/.env`, `frontend/.env.example`
  - `scripts/.env`
- **Frontend** ([frontend/vite.config.ts](../../frontend/vite.config.ts)):
  - Set `envDir: '..'` (Vite exposes only `VITE_*` vars to client code).
  - Switch to `defineConfig(({ mode }) => ...)` and call `loadEnv(mode, path.resolve(__dirname, '..'), '')` so Vite config reads `VITE_LOGS_DIR`, `VITE_LOG_MAX_ENTRIES`, `FRONTEND_PORT`, `BACKEND_HOST`, `BACKEND_PORT`, and `DISABLE_HMR` from root `.env` (which `envDir` does not inject into `process.env`).
- **Backend SSOT (`backend/src/lib/config.py`)**:
  - Create `backend/src/lib/config.py` using `pydantic-settings` (`SettingsConfigDict(env_file=Path(__file__).resolve().parents[3] / ".env", extra="ignore")`) as the single source of truth for env vars and backend runtime constants (ports, DB URI, OpenRouter settings, CORS origins, logging).
  - Replace direct `load_dotenv()` / `os.getenv()` / `os.environ.get()` calls with the shared `settings` instance in:
    - [backend/src/main.py](../../backend/src/main.py)
    - [backend/src/lib/db.py](../../backend/src/lib/db.py)
    - [backend/src/lib/llm.py](../../backend/src/lib/llm.py)
    - [backend/src/lib/logger.py](../../backend/src/lib/logger.py) (`ENVIRONMENT`, `ENABLE_FILE_LOGGING`, `LOGS_DIR`, `LOG_MAX_ENTRIES` — also fixes import-order read before `load_dotenv()`)
    - [backend/src/server/router.py](../../backend/src/server/router.py) (`OPENROUTER_MODEL`, `OPENROUTER_API_KEY`)
    - [backend/src/service/chat.py](../../backend/src/service/chat.py), [backend/src/service/consolidation.py](../../backend/src/service/consolidation.py), and [backend/src/service/evaluator.py](../../backend/src/service/evaluator.py) (`OPENROUTER_API_KEY`)
  - Update [backend/src/lib/code.md](../../backend/src/lib/code.md) to catalog `config.py` and [backend/src/server/code.md](../../backend/src/server/code.md) (remove `os.getenv` note).
- **Tests** ([backend/tests/_harness.py](../../backend/tests/_harness.py)): remove the `BACKEND_DIR / ".env"` load line and load only `REPO_ROOT / ".env"`.
- **Scripts** ([scripts/_env_helper.py](../../scripts/_env_helper.py)): remove the 4-path fallback loop (`break` on first match), load exclusively from `<repo-root>/.env`, and remove the leftover `"host.docker.internal"` check.

---

## Phase 4: Clean Up Stale Configs, Editor Setup & Dependencies ✅

- **Drop legacy/duplicate files**:
  - [metadata.json](../../metadata.json) (unreferenced leftover from initial Google AI Studio scaffold `f4c08df`; declares `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`, unused by Vite/FastAPI/Vercel/CI).
  - [frontend/vercel.json](../../frontend/vercel.json) (confirm standalone frontend deploys aren't used; keep root [vercel.json](../../vercel.json)).
- **Trim [supabase/config.toml](../../supabase/config.toml)**:
  - No `[functions.*]` entries currently exist; keep `project_id` and any remote/CLI blocks required (`[db.migrations]`, `[db.seed]`).
  - Remove local-only runtime blocks (`[studio]`, `[local_smtp]`, `[db.pooler]`, `[analytics]`, `[api]`/`[db]` local ports, `[edge_runtime]` `inspector_port`, etc.).
  - Fix Supabase CLI v3.8.0 deprecation warnings (removed in v4): replace `enable_signup` with `enabled` in `[auth.email]` and `[auth.sms]` (or drop those blocks if unused).
- **Fix [.vscode/launch.json](../../.vscode/launch.json)**:
  - Point Python debugger to `${workspaceFolder}/backend/.venv/bin/python`.
  - Update Node launch command to run from `frontend/` (or invoke `make dev`).
- **Frontend dependency & config cleanup**:
  - [frontend/package.json](../../frontend/package.json): move `vite` from `dependencies` to `devDependencies`; remove redundant `autoprefixer` if unused with Tailwind v4 + LightningCSS; regenerate `frontend/pnpm-lock.yaml` so `pnpm install --frozen-lockfile` in CI passes.
  - [frontend/vite.config.ts](../../frontend/vite.config.ts): remove dead commented-out obfuscator imports and config blocks.

---

## Phase 5: Harden CI/CD Workflows & Backend CORS ✅

- **[.github/workflows/ci.yml](../../.github/workflows/ci.yml)**:
  - Keep the `node ../scripts/verify_supabase.mjs` step (unless replaced with an equivalent static validator).
  - Keep `python scripts/verify_doc_coverage.py all`.
  - Verify/pin action tags (`actions/checkout`, `actions/setup-python`, `actions/setup-node`, `pnpm/action-setup`, `astral-sh/setup-uv`).
- **[.github/workflows/cd.yml](../../.github/workflows/cd.yml)**:
  - Add `pnpm/action-setup` with `package_json_file: frontend/package.json` to match `ci.yml` (required because both `pnpx supabase` and `deploy_edge_functions.py` now invoke `pnpx`).
  - Replace `python scripts/migrate.py --yes --no-types` with explicit remote linking + Supabase CLI (`pnpx supabase link --project-ref "$SUPABASE_PROJECT_REF"` followed by `pnpx supabase db push --remote --include-all`, or pass `--remote="$SUPABASE_PROJECT_REF"` / `--db-url`), since `migrate.py` previously handled target resolution and `supabase` defaults to `--local` (`--linked` is deprecated).
  - Keep `python scripts/deploy_edge_functions.py --use-api --yes --strict` (defaults to `--use-api` server-side bundling without Docker and uses `--remote=<ref>`) and the `deployed.json` commit step (keep `pip install python-dotenv` if needed for scripts). All 11 functions reconciled and synced with `deployed.json`.
  - Verify/pin action tags.
- **Backend CORS** ([backend/src/main.py](../../backend/src/main.py)):
  - Replace `allow_origins=["*"]` (paired with `allow_credentials=True`) with env-driven `settings.cors_origins_list` from Phase 3's `config.py`.

---

## Phase 6: Documentation Alignment & Final Verification ✅

- Update [docs/systems/devops_and_deployment.md](../systems/devops_and_deployment.md) to reflect the non-Docker `make dev` (`pnpx concurrently`), remote Supabase, consolidated `.env`, updated CI/CD workflow, remove stale `npx --yes supabase start`/`stop` references, and remove `frontend/vercel.json` mentions (if dropped in Phase 4).
- Update stale Docker, old-port (`8000`/`8080`/`8090`), `npx`, and pruned-script references in:
  - [docs/README.md](../README.md)
  - [docs/systems/backend_service.md](../systems/backend_service.md)
  - [docs/systems/edge_functions.md](../systems/edge_functions.md) (also replace stale `npx -y supabase functions list`)
  - [docs/tests/README.md](../tests/README.md) and [docs/tests/plan-e2e-testing.md](../tests/plan-e2e-testing.md)
  - [docs/plans/13.5-knowledge-store-implementation.md](./13.5-knowledge-store-implementation.md) *(relocated from `docs/knowledge_store/implementation_roadmap.md`)*
  - [supabase/schemas/code.md](../../supabase/schemas/code.md)
  - [backend/notebooks/01_langchain_and_langgraph_in_memory.ipynb](../../backend/notebooks/01_langchain_and_langgraph_in_memory.ipynb) (`backend/.env` mention)
- Update [supabase/AGENTS.md](../../supabase/AGENTS.md) and root [AGENTS.md](../../AGENTS.md) to match pruned targets and scripts (and optionally note `config.py` in [backend/AGENTS.md](../../backend/AGENTS.md)).
- Leave historical [09-docker-containerization-observability.md](./09-docker-containerization-observability.md) as-is (optionally mark superseded).
- Add Plan 14 to [docs/plans/README.md](./README.md).
- Run `make check` and `make build-frontend`.
