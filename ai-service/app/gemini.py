
import json
import logging
import os
import re
from typing import Any, Dict

from fastapi import HTTPException


logger = logging.getLogger(__name__)

# Gemini 3.1 Flash-Lite standard paid-tier pricing.
# USD per 1 million text tokens.
INPUT_PRICE_PER_MILLION = 0.25
OUTPUT_PRICE_PER_MILLION = 1.50


def _extract_json(text: str) -> Any:
    cleaned = text.strip()

    cleaned = re.sub(
        r"^```(?:json)?\s*",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )

    cleaned = re.sub(r"\s*```$", "", cleaned)

    try:
        return json.loads(cleaned)

    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")

        if start >= 0 and end > start:
            return json.loads(cleaned[start:end + 1])

        raise


def generate_with_gemini(
    prompt: str,
    expect_json: bool = False,
) -> Dict[str, Any]:

    api_key = os.getenv(
        "GEMINI_API_KEY",
        "",
    ).strip()

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured",
        )

    try:
        from google import genai
        from google.genai import types

    except ImportError as exc:
        logger.exception("Google GenAI SDK is missing")

        raise HTTPException(
            status_code=500,
            detail="google-genai package is not installed",
        ) from exc

    model_name = os.getenv(
        "GEMINI_MODEL",
        "gemini-3.1-flash-lite",
    ).strip()

    try:
        client = genai.Client(
            api_key=api_key,
        )

        config = types.GenerateContentConfig(
            temperature=0.3,
            max_output_tokens=4096,
        )

        if expect_json:
            config.response_mime_type = "application/json"

        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=config,
        )

        text = response.text or ""

        if not text.strip():
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response",
            )

        if expect_json:
            try:
                result = _extract_json(text)

            except (json.JSONDecodeError, ValueError):
                logger.exception(
                    "Gemini returned invalid JSON"
                )

                raise HTTPException(
                    status_code=502,
                    detail="Gemini returned invalid JSON",
                )

        else:
            result = text.strip()

        usage_meta = getattr(
            response,
            "usage_metadata",
            None,
        )

        input_tokens = int(
            getattr(
                usage_meta,
                "prompt_token_count",
                0,
            ) or 0
        )

        output_tokens = int(
            getattr(
                usage_meta,
                "candidates_token_count",
                0,
            ) or 0
        )

        # Estimated standard-tier text generation cost.
        input_cost = (
            input_tokens
            * INPUT_PRICE_PER_MILLION
            / 1_000_000
        )

        output_cost = (
            output_tokens
            * OUTPUT_PRICE_PER_MILLION
            / 1_000_000
        )

        estimated_cost = round(
            input_cost + output_cost,
            10,
        )

        return {
            "result": result,
            "usage": {
                "model": model_name,
                "input_tokens": input_tokens,
                "output_tokens": output_tokens,
                "estimated_cost_usd": estimated_cost,
            },
        }

    except HTTPException:
        raise

    except Exception as exc:
        logger.exception(
            "Gemini generation failed"
        )

        raise HTTPException(
            status_code=502,
            detail="AI generation failed. Please try again.",
        ) from exc
