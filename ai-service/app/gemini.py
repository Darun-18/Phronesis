import json
import os
from typing import Any, Dict
from fastapi import HTTPException


def generate_with_gemini(prompt: str, expect_json: bool = False) -> Dict[str, Any]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured in ai-service/.env. Add your Gemini API key to enable AI generation.",
        )

    try:
        import google.generativeai as genai
    except ImportError as exc:
        raise HTTPException(
            status_code=500, detail="google-generativeai package is not installed"
        ) from exc

    genai.configure(api_key=api_key)
    model_name = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
    model = genai.GenerativeModel(model_name)

    generation_config = (
        {"response_mime_type": "application/json"} if expect_json else {}
    )
    response = model.generate_content(prompt, generation_config=generation_config)
    text = response.text or ""

    usage_meta = getattr(response, "usage_metadata", None)
    input_tokens = int(getattr(usage_meta, "prompt_token_count", 0) or 0)
    output_tokens = int(getattr(usage_meta, "candidates_token_count", 0) or 0)
    estimated_cost = round((input_tokens * 0.0000001) + (output_tokens * 0.0000004), 6)

    parsed: Any = text
    if expect_json:
        try:
            parsed = json.loads(text)
        except json.JSONDecodeError:
            parsed = text

    return {
        "result": parsed,
        "usage": {
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "estimated_cost_usd": estimated_cost,
        },
    }
