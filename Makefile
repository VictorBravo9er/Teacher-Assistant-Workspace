# ==============================================================================
# Didactiq Workspace — Task Automation Makefile
# ==============================================================================

.PHONY: help check lint-backend lint-frontend build-frontend lint-docs \
        db-dump types deploy-functions deploy-functions-status \
        dev dev-backend dev-frontend

.DEFAULT_GOAL := help

help:
	@echo "Didactiq Development Commands:"
	@echo "  make check                    Run full workspace linter (backend, frontend, doc coverage)"
	@echo "  make lint-backend             Run backend Ruff, BasedPyright, and micro-doc checks"
	@echo "  make lint-frontend            Run frontend TypeScript and micro-doc checks"
	@echo "  make build-frontend           Build frontend production Vite bundle"
	@echo "  make lint-docs                Verify 100% code.md documentation coverage"
	@echo ""
	@echo "Supabase & Database Commands:"
	@echo "  make db-dump                  Dump schemas and data (via scripts/db_dump.py)"
	@echo "  make types                    Regenerate TypeScript and Python types via Supabase CLI"
	@echo "  make deploy-functions         Deploy modified Supabase Edge Functions (--use-api, no Docker)"
	@echo "  make deploy-functions-status  Check diff status of Supabase Edge Functions"
	@echo ""
	@echo "Local Development:"
	@echo "  make dev                      Start backend (:3001) and frontend (:3000) concurrently"
	@echo "  make dev-backend              Start FastAPI backend with live hot-reloading"
	@echo "  make dev-frontend             Start Vite frontend dev server"

# ------------------------------------------------------------------------------
# Quality Gates & Linting
# ------------------------------------------------------------------------------
check: lint-backend lint-frontend lint-docs

lint-backend:
	cd backend && uv run poe lint

lint-frontend:
	cd frontend && pnpm run lint

build-frontend:
	cd frontend && pnpm run build

lint-docs:
	python scripts/verify_doc_coverage.py all

# ------------------------------------------------------------------------------
# Database & Supabase CLI
# ------------------------------------------------------------------------------
db-dump:
	python scripts/db_dump.py --both $(if $(DIR),-d $(DIR),) $(if $(SCHEMA),-s $(SCHEMA),) $(if $(FILE),-f $(FILE),) $(ARGS)

types:
	python scripts/_generate_types.py

deploy-functions:
	python scripts/deploy_edge_functions.py --use-api

deploy-functions-status:
	python scripts/deploy_edge_functions.py --status

# ------------------------------------------------------------------------------
# Local Development & Orchestration
# ------------------------------------------------------------------------------
dev:
	pnpx concurrently -n backend,frontend -c blue,green "make dev-backend" "make dev-frontend"

dev-backend:
	cd backend && uv run poe run-dev

dev-frontend:
	cd frontend && pnpm run dev
