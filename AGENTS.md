# Didactiq — Workspace Rules

Stack: React 19 / Vite / TS / Tailwind (`frontend/`) · Python 3.13 / FastAPI / LangChain / uv (`backend/`) · PostgreSQL / Supabase / RLS (`supabase/`).

## 1. Subsystem Rules & Verification
- Check only changed subsystems (full suite: `make check`). Details live in `frontend/AGENTS.md`, `backend/AGENTS.md`, `supabase/AGENTS.md`.
- Generated types are read-only: never edit `frontend/src/types/db.ts` or `backend/src/types/db.py`; update `supabase/migrations/` and run `make types`.

## 2. Documentation
- **Doc-First**: Check `docs/` before exploring unfamiliar subsystems.
- **Macro Docs (`docs/systems/`)**: Advisory reference; update only for cross-cutting architecture, schema, or workflow changes (not minor fixes/styling/local refactors).
- **Plans (`docs/plans/`)**: Serial names (`NN-<slug>.md` / `NN.x-<slug>.md`, no timestamps). Include `> **Status:**` (`🔴 **INCOMPLETE / PLANNED**` | `🟡 **IN PROGRESS**` | `⚫ **DEFERRED**` | `🟢 **COMPLETED**`), checklist (`- [ ]`/`- [x]`), and index in `docs/plans/README.md`.
- **Boundaries**: All docs live under `docs/` (except root/subsystem `README.md` & `AGENTS.md`). `docs/knowledge_store/` owns domain/ontology/RAG concepts; `docs/systems/` owns topology/routes (link, don't duplicate). `docs/plans/` owns milestone checklists; `docs/tests/` owns persistent test matrices (link pending work to plans).

## 3. Conventions
- **Git**: Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
- **Logs**: Use project loggers (no `console.log`/`print()`); filter `./logs/*.jsonl` by level or `X-Request-ID`.
- **Scratch**: `./.scratch/` (gitignored).
