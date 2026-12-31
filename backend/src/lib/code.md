# Backend Support Library — `src/lib/`

This directory provides shared infrastructure utilities, prompt formatters, LLM client initializers, and structured application loggers for the backend service.

---

## 📁 Directory Files

- [`config.py`](./config.py): Typed Pydantic Settings single source of truth (`Settings` / `settings`) loading configuration from the repository root `.env` (server port, environment, CORS origins, PostgreSQL URI, provider-agnostic OpenAI-compatible `LLM_*` settings with legacy `OPENROUTER_*` fallbacks, and logging settings).
- [`db.py`](./db.py): High-performance asynchronous database pool manager using `psycopg_pool.AsyncConnectionPool` and `psycopg.AsyncConnection` configured with dictionary row factory (`dict_row`), connection lifecycle controls (`init_db_pool`, `close_db_pool`), and helper query executors (`fetch_all`, `fetch_one`, `execute`).
- [`formatter.py`](./formatter.py): Pure transformation functions that format incoming classroom data (`format_classroom_context`), student portfolios and grade histories (`format_students_context`), and custom session configs (`format_analysis_config_context`) into structured, token-efficient text prompts for LLM consumption.
- [`llm.py`](./llm.py): Contains `get_llm` for instantiating LangChain's `ChatOpenAI` client against any OpenAI-compatible provider (OpenRouter by default, attaching `HTTP-Referer`/`X-Title` only for `openrouter.ai`), and `parse_llm_response` for sanitizing markdown-wrapped JSON text blocks into typed Python dictionaries.
- [`logger.py`](./logger.py): Production-grade structured logging engine featuring context-aware request ID tracing (`x-request-id`), dual stream and rotating file output, coordinated 5000-entry timestamped cohorts, JSON Lines telemetry, and async execution measurement (`measure_async`).

---

## Architecture & Data Flow

### 1. Prompt Transformation & LLM Gateway Architecture

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
flowchart LR
    Payload["ChatPayload (Pydantic)"] --> Formatter["formatter.py Functions"]
    Formatter --> ClassCtx["Class Context String"]
    Formatter --> StudentCtx["Student Portfolio String"]
    Formatter --> ConfigCtx["Session Config String"]
    
    ClassCtx & StudentCtx & ConfigCtx --> PromptBuilder["ChatPromptTemplate"]
    PromptBuilder --> LLMClient["llm.get_llm()"]
    LLMClient --> OpenRouter["OpenAI-Compatible LLM API"]
    OpenRouter --> RawResponse["Raw LLM Output (Markdown/JSON)"]
    RawResponse --> Parser["llm.parse_llm_response()"]
    Parser --> ParsedJSON["Validated Dict Payload"]
```

---

### 2. Component Design & Structural Invariants

### 1. `formatter.py` Pure Functions:
- **`format_classroom_context(payload)`**: Serializes active workspace metadata, subject, teacher name, teaching style, materials list, and instructional rubrics into markdown lists.
- **`format_students_context(students)`**: Formats student records, performance indicators, attendance percentages, grades, custom attributes, and parent notes.
- **`format_analysis_config_context(config)`**: Formats targeted analysis types, scope filters, and custom instructions.

### 2. `llm.py` Transport & Sanitization:
- **`get_llm(model, api_key, base_url, temperature, enable_thinking, json_mode)`**: Instantiates `ChatOpenAI` configured with resolved `settings.resolved_llm_*` values (defaulting to OpenRouter), JSON output mode (`response_format: {"type": "json_object"}` by default), conditionally attaching `HTTP-Referer` and `X-Title` only when targeting `openrouter.ai`, optional reasoning-toggle `extra_body` (`reasoning.enabled` on OpenRouter; `chat_template_kwargs.enable_thinking` on NVIDIA NIM/vLLM-compatible APIs), and configurable temperature (`0.7` default).
- **`parse_llm_response(raw_content)`**: Implements defensive JSON extraction by stripping leading/trailing markdown code fences (```json ... ```) prior to `json.loads` parsing.

### 3. `logger.py` Observability & Diagnostic Engine:
- **Request ID Tracing**: ContextVar-backed `RequestIdFilter` injects active `x-request-id` into all log records across thread-local and async tasks.
- **Coordinated Cohort Rotation**: Synchronizes file rotation across human-readable `.log`, dedicated `-error.log`, and structured `.jsonl` streams every 5,000 primary entries.
- **Structured JSON Lines Formatting**: Serializes log level, timestamp, logger name, message, request ID, duration, and exception tracebacks into ndjson format for automated log analysis.
- **Execution Telemetry**: `measure_async` context helper measures async execution durations in milliseconds and logs performance metrics.

### 4. `db.py` Asynchronous Database Pool & Lifecycle:
- **`init_db_pool()`**: Initializes and opens global `psycopg_pool.AsyncConnectionPool` configured with `row_factory=dict_row`, reading `POSTGRES_URI` from the environment during FastAPI lifespan startup.
- **`close_db_pool()`**: Closes active database connections gracefully during server shutdown.
- **`get_postgres_uri()`**: Retrieves `settings.postgres_uri` from `config.py`.
- **`get_db_pool()`**: Returns the active connection pool instance, calling `init_db_pool()` on demand if uninitialized or closed.
- **`get_connection()`**: Async context manager acquiring a dictionary-row connection from the pool.
- **Query Helpers**: `fetch_all`, `fetch_one`, and `execute` acquire connections asynchronously from the pool, execute parameterized SQL queries, and release connections automatically back to the pool.
