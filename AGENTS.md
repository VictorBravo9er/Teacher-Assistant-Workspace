# Didactiq — Workspace Rules

Stack: React 19 / Vite / TS / Tailwind (`frontend/`) · Python 3.13 / FastAPI / LangChain / uv (`backend/`) · PostgreSQL / Supabase / RLS (`supabase/`).

## 1. Subsystem Boundaries & Verification
Use root `Makefile` automation to execute standard quality gates across subsystems:
- **Full-Suite Check**: Run `make check` (runs backend lint, frontend lint, and doc coverage).
- **Frontend changes**: Run `make lint-frontend` / `make build-frontend` (or `pnpm run lint` / `pnpm run build` in `frontend/`). Do not run backend checks. Subsystem rules: `frontend/AGENTS.md`.
- **Backend changes**: Run `make lint-backend` (or `uv run poe lint` in `backend/`). Do not run frontend checks. Subsystem rules: `backend/AGENTS.md`.
- **Database / Edge Functions**: Push migrations with `pnpx supabase db push --remote` (check status with `pnpx supabase migration list --remote`), dump schemas/data via `make db-dump`, regenerate contracts with `make types`, and deploy functions via `make deploy-functions` (`--use-api`, no Docker) / `make deploy-functions-status`. Subsystem rules: `supabase/AGENTS.md`.
- **Generated Types Are Read-Only**: Never edit `frontend/src/types/db.ts` or `backend/src/types/db.py`. Update SQL in `supabase/migrations/` and run `make types` (or `python scripts/_generate_types.py`).

## 2. Documentation Guidelines
- **Doc-First Discovery**: Before analyzing code or wandering through files to figure out the structure or purpose of an unfamiliar subsystem/file, search documentation first (`docs/` and module-level `code.md` files). They contain curated architectural context, schema summaries, and file responsibilities.
- **Core Micro-Docs (`code.md`)**: Maintained only in core architectural `src/` modules. Update `code.md` when adding/removing files or changing interfaces in those directories. Audit coverage with `make lint-docs`.
- **Macro Dossier (`docs/systems/*.md`, `docs/systems/workflows/*.md`)**: Consult as an advisory reference when exploring unfamiliar architecture. Update only when altering cross-cutting system designs, schemas, or end-to-end user workflows. Minor bug fixes, UI styling, and local refactors do not require macro-doc edits.
- **Developmental Plans (`docs/plans/`)**: Keep serial numbering (`NN-<slug>.md` / `NN.x-<slug>.md`; no timestamp prefix). Every plan must declare `> **Status:**` using one of `🔴 **INCOMPLETE / PLANNED**`, `🟡 **IN PROGRESS**`, `⚫ **DEFERRED**` (paused to return to later), or `🟢 **COMPLETED**`, maintain an objective checklist (`- [ ]` / `- [x]`), and stay indexed in `docs/plans/README.md`.
- **Documentation Boundary Invariants & Layer Separation**:
  - **Strict `docs/` boundary**: Only micro-docs (`code.md`) sit beside source code; all other documentation lives under `docs/`.
  - **`docs/systems/` ⟷ `docs/knowledge_store/`**: `docs/knowledge_store/` owns domain/ontology/RAG design concepts; `docs/systems/` focuses strictly on service topology and integration routes. Link rather than duplicate definitions.
  - **`docs/plans/` ⟷ `docs/tests/`**: `docs/plans/` owns milestone implementation checklists and exit criteria; `docs/tests/` owns persistent verification and E2E test matrices. Link pending AI implementation work from `docs/tests/` to the relevant plan in `docs/plans/` instead of maintaining duplicate roadmaps.

## 3. Workspace Conventions
- **Git**: Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
- **Logs**: Filter `./logs/*.jsonl` by level (`error`, `warn`) or `X-Request-ID`. Use project loggers (`logger.info/warn/error`); never `console.log` or `print()`.
- **Scratch**: Use `./.scratch/` for temp scripts (gitignored).
