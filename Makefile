# ==============================================================================
# Didactiq Workspace — Task Automation Makefile
# ==============================================================================

.PHONY: help check fix lint-backend fix-backend lint-frontend fix-frontend build-frontend setup-hooks \
        db-dump types deploy-functions deploy-functions-status \
        dev dev-backend dev-frontend

.DEFAULT_GOAL := help

help:
	@echo "Didactiq Development Commands:"
	@echo "  make check                    Run full workspace linter (backend, frontend)"
	@echo "  make fix                      Auto-fix and format lint issues across workspace (backend, frontend)"
	@echo "  make lint-backend             Run backend Ruff and BasedPyright checks"
	@echo "  make fix-backend              Auto-fix backend Ruff lint issues and format code"
	@echo "  make lint-frontend            Run frontend TypeScript check"
	@echo "  make fix-frontend             Auto-fix frontend Biome lint issues, imports, and formatting"
	@echo "  make build-frontend           Build frontend production Vite bundle"
	@echo "  make setup-hooks              Enable local .githooks/pre-commit checks"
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
check: lint-backend lint-frontend

fix: fix-backend fix-frontend

lint-backend:
	cd backend && uv run poe lint

fix-backend:
	cd backend && uv run ruff check --fix . && uv run ruff format .

lint-frontend:
	cd frontend && pnpm run lint

fix-frontend:
	cd frontend && pnpm run fix

build-frontend:
	cd frontend && pnpm run build

setup-hooks:
	git config core.hooksPath .githooks
	chmod +x .githooks/pre-commit
	@echo "Enabled git hooks from .githooks/"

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
