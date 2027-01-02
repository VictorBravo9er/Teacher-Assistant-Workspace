# Backend Rules — Python 3.13 / FastAPI / uv

Inherits `/AGENTS.md`.

- **Deps / Dev / Verify**: `uv add <pkg>` · `make dev-backend` (`uv run poe run-dev`) · `make lint-backend` (`uv run poe lint`: Ruff + BasedPyright). Do not run frontend checks.
- **Types**: Never edit `src/types/db.py`; put API models in `schemas.py` / `ai.py`.
- **Layers (`backend/src/`)**: `server/` (routers & HTTP exceptions only) · `service/` (business logic & LLM workflows; no FastAPI `Request`) · `types/` (Pydantic v2: `db.py`, `schemas.py`, `ai.py`) · `lib/` (DB pools, `get_llm`, logger, config).
- **Handlers**: `async def`, `Depends(...)`, `src.lib.logger` (`backend-*.jsonl` with `X-Request-ID`).
