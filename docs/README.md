# Didactiq Documentation

Welcome to the Didactiq platform documentation repository. This directory houses architectural specifications, operational plans, system designs, and visual diagrams for the entire workspace.

---

## 📚 Documentation Sections

| Section | Description | Key Documents |
| :--- | :--- | :--- |
| [**`systems/`**](./systems/README.md) | **System Architecture & Workflows**<br>Comprehensive technical macro-dossier covering backend services, frontend architecture, database & storage, AI evaluation pipelines, edge functions, and deployment topology. | • [`database_and_storage.md`](./systems/database_and_storage.md)<br>• [`ai_and_ontology_subsystem.md`](./systems/ai_and_ontology_subsystem.md)<br>• [`backend_service.md`](./systems/backend_service.md)<br>• [`frontend_architecture.md`](./systems/frontend_architecture.md)<br>• [`edge_functions.md`](./systems/edge_functions.md)<br>• [`workflows/`](./systems/workflows/README.md) |
| [**`plans/`**](./plans/README.md) | **Implementation & Verification Plans**<br>Detailed step-by-step engineering plans, checkpoints, and verification audits for completed, deferred, and in-progress milestones. | • [`01-database-schema-alignment.md`](./plans/01-database-schema-alignment.md)<br>• [`07-student-portal-architecture.md`](./plans/07-student-portal-architecture.md)<br>• [`08-extended-lms-modules.md`](./plans/08-extended-lms-modules.md)<br>• [`08.5-classroom-notifications-resend.md`](./plans/08.5-classroom-notifications-resend.md)<br>• [`10-local-storage-ttl-revalidation.md`](./plans/10-local-storage-ttl-revalidation.md)<br>• [`13.5-knowledge-store-implementation.md`](./plans/13.5-knowledge-store-implementation.md)<br>• [`14-system-overhaul-remove-docker.md`](./plans/14-system-overhaul-remove-docker.md) |
| [**`knowledge_store/`**](./knowledge_store/README.md) | **Knowledge Store & RAG Architecture**<br>Design specifications for curriculum tree indexing, student submission stores, ontological concept mastery, and RAG copilot retrieval pipelines. | • [`materials_store.md`](./knowledge_store/materials_store.md)<br>• [`submissions_store.md`](./knowledge_store/submissions_store.md)<br>• [`retrieval_and_rag.md`](./knowledge_store/retrieval_and_rag.md) |
| [**`tests/`**](./tests/README.md) | **Test Suites & Verification Matrices**<br>Persistent end-to-end multi-role test matrices, database state verification evidence, and deferred integration test prerequisites. | • [`README.md`](./tests/README.md)<br>• [`plan-e2e-testing.md`](./tests/plan-e2e-testing.md) |
| [**`lms-ui-component-architecture.drawio`**](./lms-ui-component-architecture.drawio) | **UI Architecture Diagram**<br>Visual component hierarchy and interface flow diagram. | Open with Draw.io / Diagrams.net |

---

## 🛠️ Workspace Automation & Makefile Reference

The workspace includes a root [`Makefile`](../Makefile) to streamline quality gates, database operations, and development servers:

| Target | Description | Equivalent Underlying Command |
| :--- | :--- | :--- |
| **`make check`** | Run full workspace quality gate | `make lint-backend && make lint-frontend && make lint-docs` |
| **`make lint-backend`** | Verify Python types & formatting | `cd backend && uv run poe lint` |
| **`make lint-frontend`** | Verify TypeScript types & contracts | `cd frontend && pnpm run lint` |
| **`make build-frontend`** | Compile production Vite bundle | `cd frontend && pnpm run build` |
| **`make lint-docs`** | Audit 100% `code.md` micro-doc coverage | `python scripts/verify_doc_coverage.py all` |
| **`make db-dump`** | Dump both schemas and table data | `python scripts/db_dump.py --both` |
| **`make types`** | Regenerate TS & Python DB contracts | `python scripts/_generate_types.py` |
| **`make deploy-functions`** | Deploy modified Supabase Edge Functions (no Docker) | `python scripts/deploy_edge_functions.py --use-api` |
| **`make deploy-functions-status`** | Audit status & remote drift of Edge Functions | `python scripts/deploy_edge_functions.py --status` |
| **`make dev`** | Start backend (`:3001`) and frontend (`:3000`) concurrently | `pnpx concurrently -n backend,frontend -c blue,green "make dev-backend" "make dev-frontend"` |
| **`make dev-backend`** | Start FastAPI backend server | `cd backend && uv run poe run-dev` |
| **`make dev-frontend`** | Start Vite frontend dev server | `cd frontend && pnpm run dev` |
