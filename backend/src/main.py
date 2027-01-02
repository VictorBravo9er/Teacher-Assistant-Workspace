import time
import uuid
from collections.abc import AsyncGenerator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import Response

from src.lib.config import settings
from src.lib.db import close_db_pool, init_db_pool
from src.lib.logger import http_logger, request_id_ctx
from src.server.router import router


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
    try:
        _ = await init_db_pool()
    except Exception as exc:  # noqa: BLE001
        http_logger.warning("DB pool initialization deferred: %s", exc)
    yield
    await close_db_pool()


_is_prod = settings.environment.lower() == "production"

app = FastAPI(
    title="Didactiq RAG API",
    docs_url=None if _is_prod else "/docs",
    redoc_url=None,
    openapi_url=None if _is_prod else "/api/internal-data/openapi.json",
    lifespan=lifespan,
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request logging middleware
@app.middleware("http")
async def log_requests(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    # 1. Extract from client header or generate new ID
    req_id = request.headers.get("x-request-id", f"req-{uuid.uuid4().hex[:10]}")
    token = request_id_ctx.set(req_id)
    start_time = time.perf_counter()

    client_ip = request.client.host if request.client else "unknown"
    query_str = f"?{request.query_params}" if request.query_params else ""

    is_health_probe = request.url.path == "/api/health"
    if is_health_probe:
        http_logger.debug(
            "--> %s %s%s (client=%s)",
            request.method,
            request.url.path,
            query_str,
            client_ip,
        )
    else:
        http_logger.info(
            "--> %s %s%s (client=%s)",
            request.method,
            request.url.path,
            query_str,
            client_ip,
        )

    try:
        response: Response = await call_next(request)
        duration_ms = (time.perf_counter() - start_time) * 1000.0

        if is_health_probe and response.status_code < 400:
            http_logger.debug(
                "<-- %s %s | status=%d | duration=%.1fms",
                request.method,
                request.url.path,
                response.status_code,
                duration_ms,
                extra={"duration_ms": round(duration_ms, 2)},
            )
        elif is_health_probe:
            http_logger.warning(
                "<-- %s %s | status=%d | duration=%.1fms",
                request.method,
                request.url.path,
                response.status_code,
                duration_ms,
                extra={"duration_ms": round(duration_ms, 2)},
            )
        else:
            http_logger.info(
                "<-- %s %s | status=%d | duration=%.1fms",
                request.method,
                request.url.path,
                response.status_code,
                duration_ms,
                extra={"duration_ms": round(duration_ms, 2)},
            )
        response.headers["x-request-id"] = req_id
        return response

    except Exception as err:
        duration_ms = (time.perf_counter() - start_time) * 1000.0
        http_logger.error(
            "Request failed: %s %s | duration=%.1fms | error=%s",
            request.method,
            request.url.path,
            duration_ms,
            str(err),
            exc_info=True,
            extra={"duration_ms": round(duration_ms, 2)},
        )
        raise
    finally:
        request_id_ctx.reset(token)


# Include endpoint routes
app.include_router(router)
