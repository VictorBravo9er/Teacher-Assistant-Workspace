# DevOps, Deployment & Automation Subsystem

The **DevOps, Deployment & Automation Subsystem** governs local development orchestration, remote Supabase lifecycle management, serverless hosting on Vercel, environment configuration consolidation, and CI/CD pipelines across the Didactiq platform.

---

## 1. Local Development Architecture (`make dev`)

Local development runs directly on the host without Docker containers, using `pnpx concurrently` to orchestrate the Vite frontend and FastAPI backend against a remote Supabase project:

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
flowchart TD
    DevCmd["make dev (pnpx concurrently)"]
    subgraph Frontend["Frontend Dev Server (:3000)"]
        Vite["Vite 6 + React 19 (pnpm run dev)"]
        Proxy["/api/* Dev Proxy"]
        Vite --> Proxy
    end

    subgraph Backend["Backend API Server (:3001)"]
        Uvicorn["Uvicorn / FastAPI (uv run poe run-dev)"]
        Config["src/lib/config.py (Pydantic Settings)"]
        Uvicorn --> Config
    end

    Client["Browser Client"] -->|http://localhost:3000| Vite
    Proxy -->|http://localhost:3001/api/*| Uvicorn
    Vite -->|PostgREST / Auth / Storage| Supabase[("Remote Supabase Project")]
    Uvicorn -->|POSTGRES_URI| Supabase
```

### 1.1 Environment Single Source of Truth (`.env`)
- All runtime variables live in a single repository-root `.env` file (template: [`.env.example`](../../.env.example)).
- **Frontend**: [`frontend/vite.config.ts`](../../frontend/vite.config.ts) sets `envDir: '..'` and calls `loadEnv(mode, rootEnvDir, '')` so both `VITE_*` client vars and dev-server settings (`FRONTEND_PORT`, `BACKEND_HOST`, `BACKEND_PORT`, `DISABLE_HMR`, `VITE_LOGS_DIR`, `VITE_LOG_MAX_ENTRIES`) are read from root `.env`.
- **Backend**: [`backend/src/lib/config.py`](../../backend/src/lib/config.py) uses `pydantic-settings` to load root `.env` once and expose typed runtime settings (`backend_port`, `environment`, `cors_origins_list`, `postgres_uri`, `llm_*` with legacy `openrouter_*` fallbacks, and logging flags).
- **Scripts**: [`scripts/_env_helper.py`](../../scripts/_env_helper.py) loads exclusively from `<repo-root>/.env` and resolves Supabase CLI remote target flags.

### 1.2 Standard Ports
| Service | Default Port | Env Variable |
| :--- | :--- | :--- |
| Frontend (Vite + `/api` proxy) | `3000` | `FRONTEND_PORT` |
| Backend (FastAPI / Uvicorn) | `3001` | `BACKEND_PORT` |

---

## 2. Automation & Provisioning Scripts (`scripts/`)

The `scripts/` directory contains focused CLI utilities aligned with `pnpx supabase` and `--remote`:

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
flowchart TD
    EnvHelper["_env_helper.py (Root .env & Target Flags)"]
    SupabaseCLI["pnpx supabase (--remote)"]

    GenTypes["_generate_types.py (Concurrent TS & Python Gen)"]
    TooltipAudit["_verify_enum_tooltips.py"]
    EdgeDeploy["deploy_edge_functions.py (Guarded Edge Deployer)"]
    DBDump["db_dump.py (Parallel DDL & Fixture Dumper)"]
    VerifySB["verify_supabase.mjs (CI Static Gate)"]

    EnvHelper --> EdgeDeploy
    EnvHelper --> DBDump
    EnvHelper --> GenTypes
    GenTypes --> TooltipAudit
    SupabaseCLI --> GenTypes
    SupabaseCLI --> EdgeDeploy
    SupabaseCLI --> DBDump

    GenTypes -->|Supabase CLI| TypeScriptTypes["frontend/src/types/db.ts"]
    GenTypes -->|Python Contract Gen| PythonTypes["backend/src/types/db.py"]
    EdgeDeploy -->|SHA-256 Diff + Guardrails| Manifest["supabase/functions/deployed.json"]
    EdgeDeploy -->|Bounded Concurrency (max_workers=4)| SupabaseEdge["Supabase Edge Functions Runtime"]
```

### Automation Tools:
1. **`deploy_edge_functions.py`**:
   - Guarded incremental Supabase Edge Functions deployer using `pnpx supabase functions list` and `pnpx supabase functions deploy`:
     - Tracks deployment state in version-controlled [`supabase/functions/deployed.json`](../../supabase/functions/deployed.json) with composite SHA-256 digests (`hash`), remote sequential versions (`version`), and ISO 8601 UTC timestamps (`updated_at`).
     - Detects out-of-band remote drift and prevents accidental overwrites without explicit confirmation.
     - Passes `--use-api` by default so functions are bundled server-side without Docker (`--no-use-api` opts out) and targets `--remote=<project_ref>`.
     - Implements bounded internal concurrency (`--concurrency 4`, default). Available via `make deploy-functions` and `make deploy-functions-status`.
2. **`_generate_types.py`** & **`_verify_enum_tooltips.py`**:
   - Concurrently generates TypeScript (`frontend/src/types/db.ts`) and Python (`backend/src/types/db.py`) database contracts via `pnpx supabase` and validates enum tooltip coverage. Available via `make types`.
3. **`db_dump.py`**:
   - Dumps per-schema DDL (`schema.<name>.sql` for `public`, `ai`, and `langgraph` in `supabase/schemas/`) and table fixtures (`supabase/seed.sql`) via `pnpx supabase --remote`. Available via `make db-dump`.
4. **`verify_supabase.mjs`**:
   - CI static gate validating migration filename format/uniqueness/non-empty contents, `deployed.json` validity, and TypeScript transpilation of `supabase/functions/**/*.ts`.

Database migrations and resets are run directly via the Supabase CLI:
- `pnpx supabase migration list --remote` — inspect applied vs. pending migrations.
- `pnpx supabase db push --remote --include-all` — push pending migrations.
- `pnpx supabase db reset --remote` — reset the remote database.
- `supabase/schemas/schema-reset.sql` — local teardown script that drops/recreates `public`, `ai`, and `langgraph` schemas and resets `supabase_migrations.schema_migrations` alongside `schema.<name>.sql` DDL dumps.

---

## 3. Serverless Multi-Service Hosting (Vercel)

For external serverless deployments, the repository-level [`vercel.json`](../../vercel.json) orchestrates both the Vite frontend and Python FastAPI backend as distinct services. The top-level rules select the backend for `/api/*` and the frontend for all other public paths; the frontend service then owns its SPA fallback so every client-side route returns the built `index.html` shell.

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "services": {
    "frontend": {
      "root": "frontend/",
      "framework": "vite",
      "outputDirectory": "dist",
      "cleanUrls": false,
      "rewrites": [
        {
          "source": "/(.*)",
          "destination": "/index.html"
        }
      ]
    },
    "backend": {
      "root": "backend/",
      "entrypoint": "src.main:app"
    }
  },
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": {
        "service": "backend"
      }
    },
    {
      "source": "/(.*)",
      "destination": {
        "service": "frontend"
      }
    }
  ]
}
```

This configuration ensures:
1. **REST API Routing**: All `/api/*` HTTP requests are directed to the FastAPI service (`backend/src.main:app`).
2. **SPA Client Routing**: All web and deep client-side routes (`/(.*)`) route to the frontend service, whose service-level rewrite serves `dist/index.html` for non-asset requests. `cleanUrls` remains disabled so the explicit `.html` fallback is not transformed unexpectedly.

### 3.1 Ignored Build Step Filtering (`bash-decide.sh`)

To prevent unnecessary serverless builds and save Vercel build minutes, [`bash-decide.sh`](../../bash-decide.sh) is configured as the Vercel **Ignored Build Step** command:

1. **Branch Filter**: Builds only run on `preview`, `main`, and `master` branches. Other branches exit with code `0` (skipping deployment).
2. **First-Time Deployment**: If `$VERCEL_GIT_PREVIOUS_SHA` is unset, it proceeds with build (exit code `1`).
3. **Targeted Diff Detection**: Compares `$VERCEL_GIT_PREVIOUS_SHA` against `HEAD` scoping `frontend/`, `backend/`, and `vercel.json`:
   - If diff is empty: exits `0` (deployment skipped).
   - If changes are detected in deployable code or configuration: exits `1` (deployment proceeds).

---

## 4. Continuous Integration & Deployment (`.github/workflows/`)

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
flowchart LR
    PushMain([Merge to main]) --> CD[CD Pipeline]
    subgraph CD[".github/workflows/cd.yml"]
        Link["1. Link Project<br/>(pnpx supabase link)"]
        MigrateDB["2. Database Migration<br/>(pnpx supabase db push --remote --include-all --yes)"]
        DeployEdge["3. Edge Functions Deployment<br/>(deploy_edge_functions.py --use-api --yes --strict)"]
        CommitManifest["4. Manifest Synchronization<br/>(git commit deployed.json)"]
        Link --> MigrateDB --> DeployEdge --> CommitManifest
    end
    PushMain -.->|Managed Externally via bash-decide.sh| Vercel["Vercel Hosting<br/>(Frontend SPA + FastAPI)"]
```

1. **Database Migrations Stage**:
   - Sets up `pnpm` (`pnpm/action-setup@v6` reading `frontend/package.json`), Node 24, Python 3.13, and `python-dotenv`.
   - Links the remote Supabase project via `pnpx supabase link --project-ref "$SUPABASE_PROJECT_REF"` and runs `pnpx supabase db push --remote --include-all --yes` authenticated with `SUPABASE_ACCESS_TOKEN`.
2. **Edge Functions Deployment Stage**:
   - Executes `python scripts/deploy_edge_functions.py --use-api --yes --strict` authenticated with `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_REF`.
   - Uses `supabase/functions/deployed.json` composite hashes to deploy only changed or unregistered functions non-interactively, then commits and pushes updated `deployed.json` with `permissions: contents: write` and `[skip ci]`. Also supports manual triggers via `workflow_dispatch`.
3. **CI Validation Gate (`.github/workflows/ci.yml`)**:
   - Validates backend (`uv run poe lint`), frontend (`pnpm run lint` + Vite build), and Supabase migration ordering + Edge Function TypeScript syntax (`scripts/verify_supabase.mjs`).
4. **Application Hosting Stage**:
   - Managed automatically by Vercel's Git integration using [`bash-decide.sh`](../../bash-decide.sh) as the Ignored Build Step.
