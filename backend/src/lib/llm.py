import json
from typing import cast

from langchain_openai import ChatOpenAI
from pydantic import SecretStr
from src.lib.config import settings
from src.lib.logger import llm_logger


def get_llm(
    model: str | None = None,
    api_key: str | None = None,
    base_url: str | None = None,
    temperature: float | None = None,
) -> ChatOpenAI:
    """Instantiate and return a LangChain ChatOpenAI client for any OpenAI-compatible provider."""
    resolved_model = model or settings.resolved_llm_model
    resolved_api_key = api_key or settings.resolved_llm_api_key
    resolved_base_url = (base_url or settings.resolved_llm_base_url).rstrip("/")
    resolved_temperature = (
        temperature if temperature is not None else settings.llm_temperature
    )

    llm_logger.info(
        "Configuring LLM client: base_url=%s, model=%s, timeout=%.1fs, max_retries=%d",
        resolved_base_url,
        resolved_model,
        settings.llm_timeout,
        settings.llm_max_retries,
    )

    model_kwargs: dict[str, object] = {}
    if "openrouter.ai" in resolved_base_url.lower():
        extra_headers: dict[str, str] = {"X-Title": settings.resolved_llm_title}
        if settings.resolved_llm_http_referer:
            extra_headers["HTTP-Referer"] = settings.resolved_llm_http_referer
        model_kwargs["extra_headers"] = extra_headers

    return ChatOpenAI(
        model=resolved_model,
        api_key=SecretStr(resolved_api_key),
        base_url=resolved_base_url,
        model_kwargs=model_kwargs,
        temperature=resolved_temperature,
        timeout=settings.llm_timeout,
        max_retries=settings.llm_max_retries,
    )


def parse_llm_response(raw_content: str | list[str | dict[str, object]]) -> dict[str, object]:
    """Clean Markdown formatting blocks and load string payload into structured dict with diagnostic logging."""
    if not isinstance(raw_content, str):
        raw_content = str(raw_content)

    clean_text = raw_content.strip()
    if clean_text.startswith("```json"):
        clean_text = clean_text[7:]
    if clean_text.endswith("```"):
        clean_text = clean_text[:-3]
    clean_text = clean_text.strip()

    try:
        parsed = cast(object, json.loads(clean_text))
        if isinstance(parsed, dict):
            dict_val = cast(dict[str, object], parsed)
            llm_logger.debug(
                "Successfully parsed LLM JSON response (keys=%s)", list(dict_val.keys())
            )
            return dict_val
        llm_logger.warning("LLM response parsed into non-dict type: %s", type(parsed).__name__)
        return {"raw": parsed}
    except json.JSONDecodeError as err:
        llm_logger.error(
            "❌ Failed to parse LLM JSON response: %s\n--- RAW OUTPUT START ---\n%s\n--- RAW OUTPUT END ---",
            str(err),
            clean_text,
            exc_info=True,
        )
        raise ValueError(f"LLM returned malformed JSON: {err}") from err
