import json
import re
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
    enable_thinking: bool | None = None,
    json_mode: bool = True,
) -> ChatOpenAI:
    """Instantiate and return a LangChain ChatOpenAI client for any OpenAI-compatible provider."""
    resolved_model = model or settings.resolved_llm_model
    resolved_api_key = api_key or settings.resolved_llm_api_key
    resolved_base_url = (base_url or settings.resolved_llm_base_url).rstrip("/")
    resolved_temperature = (
        temperature if temperature is not None else settings.llm_temperature
    )
    resolved_enable_thinking = (
        enable_thinking
        if enable_thinking is not None
        else settings.llm_enable_thinking
    )

    llm_logger.info(
        "Configuring LLM client: base_url=%s, model=%s, timeout=%.1fs, max_retries=%d, enable_thinking=%s, json_mode=%s",
        resolved_base_url,
        resolved_model,
        settings.llm_timeout,
        settings.llm_max_retries,
        resolved_enable_thinking,
        json_mode,
    )

    base_url_lower = resolved_base_url.lower()
    model_kwargs: dict[str, object] = {}
    extra_body: dict[str, object] = {}

    if json_mode:
        model_kwargs["response_format"] = {"type": "json_object"}

    if "openrouter.ai" in base_url_lower:
        extra_headers: dict[str, str] = {"X-Title": settings.resolved_llm_title}
        if settings.resolved_llm_http_referer:
            extra_headers["HTTP-Referer"] = settings.resolved_llm_http_referer
        model_kwargs["extra_headers"] = extra_headers
        if resolved_enable_thinking is not None:
            extra_body["reasoning"] = {"enabled": resolved_enable_thinking}
    elif resolved_enable_thinking is not None:
        extra_body["chat_template_kwargs"] = {
            "enable_thinking": resolved_enable_thinking
        }

    return ChatOpenAI(
        model=resolved_model,
        api_key=SecretStr(resolved_api_key),
        base_url=resolved_base_url,
        model_kwargs=model_kwargs,
        extra_body=extra_body or None,
        temperature=resolved_temperature,
        timeout=settings.llm_timeout,
        max_retries=settings.llm_max_retries,
    )


_JSON_ESCAPE_RE = re.compile(r'\\(["\\/bfnrt]|u[0-9a-fA-F]{4}|\\)|\\')


def _repair_invalid_json_escapes(text: str) -> str:
    """Double-escape lone backslashes that are invalid JSON escapes (e.g., LaTeX `\\sqrt`, `\\pm`)."""
    return _JSON_ESCAPE_RE.sub(
        lambda m: m.group(0) if m.group(1) is not None else r"\\",
        text,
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
    except json.JSONDecodeError as first_err:
        repaired_text = _repair_invalid_json_escapes(clean_text)
        try:
            parsed = cast(object, json.loads(repaired_text))
            llm_logger.warning(
                "Repaired invalid backslash escapes in LLM JSON response (original error: %s)",
                str(first_err),
            )
        except json.JSONDecodeError as err:
            llm_logger.error(
                "❌ Failed to parse LLM JSON response: %s\n--- RAW OUTPUT START ---\n%s\n--- RAW OUTPUT END ---",
                str(err),
                clean_text,
                exc_info=True,
            )
            raise ValueError(f"LLM returned malformed JSON: {err}") from err

    if isinstance(parsed, dict):
        dict_val = cast(dict[str, object], parsed)
        llm_logger.debug(
            "Successfully parsed LLM JSON response (keys=%s)", list(dict_val.keys())
        )
        return dict_val
    llm_logger.warning("LLM response parsed into non-dict type: %s", type(parsed).__name__)
    return {"raw": parsed}
