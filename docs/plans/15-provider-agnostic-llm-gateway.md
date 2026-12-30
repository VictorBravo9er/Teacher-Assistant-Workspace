# Plan 15: Provider-Agnostic LLM Gateway

> **Status:** 🟢 **COMPLETED**  
> **Created:** 2026-12-30  
> **Last Updated:** 2026-12-30  
> **Scope:** Decouple the FastAPI backend and Supabase Edge Functions from hardcoded OpenRouter URLs/headers/env vars so any OpenAI-compatible provider (e.g. OpenRouter, NVIDIA NIM, vLLM, Ollama) can be configured via environment variables with full backward compatibility for legacy `OPENROUTER_*` settings.  
> **Prerequisites:** [Plan 14: System Configuration Overhaul](./14-system-overhaul-remove-docker.md)

## 📋 Objectives & Verification Checklist

- [x] **Backend Configuration:** Add provider-agnostic `LLM_*` settings and `resolved_llm_*` fallbacks to `backend/src/lib/config.py`.
- [x] **Backend Client Helper:** Replace `get_openrouter_llm` with `get_llm` in `backend/src/lib/llm.py`, gating OpenRouter attribution headers to `openrouter.ai`.
- [x] **Backend Call Sites:** Migrate `router.py`, `chat.py`, `evaluator.py`, `consolidation.py`, and `tree_indexer.py` to `get_llm` and `settings.resolved_llm_*`.
- [x] **Edge Functions Shared Extractor:** Parameterize base URL, API key, and model in `supabase/functions/_shared/documentExtractor.ts` (`callVisionLlm`, `resolveVisionLlmConfig`).
- [x] **Edge Function Callers:** Update `extract-material-text`, `trigger-material-analysis`, and `trigger-submission-evaluation` to resolve `LLM_*` env vars with `OPENROUTER_*` fallbacks.
- [x] **Templates & Micro-Docs:** Update `.env.example`, `supabase/functions/.env.example`, `backend/AGENTS.md`, and `code.md` files in `backend/src/{lib,server,service}/`.
- [x] **Verification:** Pass `make lint-backend` (Ruff, BasedPyright, backend `code.md` coverage) and `node scripts/verify_supabase.mjs`.
- [x] **Deployment:** Redeploy all 11 affected Supabase Edge Functions via `scripts/deploy_edge_functions.py --use-api --yes --strict` and update `supabase/functions/deployed.json`.

---

## Core Decisions

- **OpenAI-Compatible Default:** Standardize on `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_VISION_MODEL` (Edge Functions), and `LLM_TEMPERATURE`, defaulting to OpenRouter (`https://openrouter.ai/api/v1`, `google/gemini-2.5-flash`) when unset.
- **Backward Compatibility:** Retain `OPENROUTER_*` environment variable fallbacks in both Pydantic Settings and Deno Edge Functions (plus deprecated `openRouterApiKey` / `openRouterModel` fields in `ExtractOptions`).
- **Conditional Provider Headers:** Attach `HTTP-Referer` and `X-Title` only when the resolved base URL targets `openrouter.ai` to avoid unexpected header rejections on strict OpenAI-compatible gateways (e.g. NVIDIA NIM).
- **NVIDIA NIM Usage Notes:** Use dot-notation model ID `moonshotai/kimi-k3.1-pro` (not the URL slug `kimi-k3_1-pro`) with `LLM_BASE_URL=https://integrate.api.nvidia.com/v1`.

---

## Implementation Summary

### 1. Backend (`backend/src/`)
- [config.py](../../backend/src/lib/config.py): Added `llm_base_url`, `llm_api_key`, `llm_model`, `llm_temperature` (`0.7`), `llm_http_referer`, `llm_title`, legacy `openrouter_base_url` (`https://openrouter.ai/api/v1`), and `resolved_llm_*` properties.
- [llm.py](../../backend/src/lib/llm.py): Replaced `get_openrouter_llm` with `get_llm(model, api_key, base_url, temperature)` reading `settings.resolved_llm_*`, stripping trailing slashes, and conditionally passing `model_kwargs["extra_headers"]` only for `openrouter.ai`.
- Migrated callers in [router.py](../../backend/src/server/router.py), [chat.py](../../backend/src/service/chat.py), [evaluator.py](../../backend/src/service/evaluator.py), [consolidation.py](../../backend/src/service/consolidation.py), and [tree_indexer.py](../../backend/src/service/tree_indexer.py).

### 2. Supabase Edge Functions (`supabase/functions/`)
- [documentExtractor.ts](../../supabase/functions/_shared/documentExtractor.ts): Added `llmBaseUrl`, `llmApiKey`, and `llmModel` to `ExtractOptions` (with deprecated `openRouter*` fallbacks), added `resolveVisionLlmConfig`, renamed `callOpenRouterVision` → `callVisionLlm` with conditional OpenRouter headers, and threaded `baseUrl` into `analyzeVisualAssetWithVision`, `parsePdfBytes`, `parseImageBytes`, and `enrichAssetsWithDescriptions`.
- Updated [extract-material-text](../../supabase/functions/extract-material-text/index.ts), [trigger-material-analysis](../../supabase/functions/trigger-material-analysis/index.ts), and [trigger-submission-evaluation](../../supabase/functions/trigger-submission-evaluation/index.ts) with env precedence:
  - Base URL: `LLM_BASE_URL` → `OPENROUTER_BASE_URL` → `https://openrouter.ai/api/v1`
  - API Key: `LLM_API_KEY` → `OPENROUTER_API_KEY`
  - Model: `LLM_VISION_MODEL` → `LLM_MODEL` → `OPENROUTER_VISION_MODEL` → `OPENROUTER_MODEL` → `google/gemini-2.5-flash`

### 3. Documentation & Environment Templates
- Updated [.env.example](../../.env.example) (including an NVIDIA NIM configuration example) and [supabase/functions/.env.example](../../supabase/functions/.env.example).
- Updated [backend/AGENTS.md](../../backend/AGENTS.md) and micro-docs: [backend/src/lib/code.md](../../backend/src/lib/code.md), [backend/src/server/code.md](../../backend/src/server/code.md), [backend/src/service/code.md](../../backend/src/service/code.md).

---

## Verification & Deployment

- `make lint-backend`: passed (`ruff check`, `basedpyright` 0 errors / 0 warnings, backend `code.md` coverage).
- `node scripts/verify_supabase.mjs`: passed (24 SQL migrations, Edge Functions manifest, 18 TypeScript files).
- `python scripts/deploy_edge_functions.py --use-api --yes --strict`: deployed 11 / 11 functions to project `iphwbwpdvngkxrvxckse` (including `extract-material-text` `v13`, `trigger-material-analysis` `v12`, `trigger-submission-evaluation` `v12`, and the remaining 8 resynced due to the shared `_shared/documentExtractor.ts` hash); updated [deployed.json](../../supabase/functions/deployed.json).

---

## Known Limitations / Follow-Ups

- **Scanned PDF OCR on Non-OpenRouter Endpoints:** `parsePdfBytes` in [documentExtractor.ts](../../supabase/functions/_shared/documentExtractor.ts) sends OpenRouter's `{ type: "file", file: ... }` content part for scanned PDFs; non-OpenRouter endpoints (such as NVIDIA NIM) typically require rasterized page images (`image_url`) instead. Errors are caught and surfaced in `warnings`.
- **Active Environment Secrets:** Set `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL` in the local root `.env` and Supabase Edge Function secrets when switching away from OpenRouter.
