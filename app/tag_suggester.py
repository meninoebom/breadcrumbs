"""Claude-powered tag suggestions for themes."""

import json
import logging
import os
import re

import anthropic

logger = logging.getLogger(__name__)

_SYSTEM_PROMPT = """\
You suggest concise, reusable tags for blog themes.

Rules:
- Suggest 3–5 tags
- Prefer existing tags when they fit; only invent new ones when needed
- Tags should be lowercase words or short phrases (e.g. "deep-work", "identity")
"""

_REPLY_SCHEMA = {
    "type": "object",
    "properties": {"tags": {"type": "array", "items": {"type": "string"}, "minItems": 1}},
    "required": ["tags"],
    "additionalProperties": False,
}


class TagSuggestionError(RuntimeError):
    """Claude could not suggest tags for this theme."""


def suggest_tags(theme_body: str, existing_tag_names: list[str]) -> list[str]:
    """Call Claude Haiku to suggest tags for a theme, normalized to slug format."""
    api_key = os.getenv("ANTHROPIC_API_KEY")
    client = anthropic.Anthropic(api_key=api_key)

    existing_context = (
        f"\n\nExisting tags on this blog (prefer these when relevant): {', '.join(existing_tag_names)}"
        if existing_tag_names
        else ""
    )

    try:
        response = client.messages.create(
            model="claude-haiku-5-5",
            max_tokens=2000,
            output_config={
                "effort": "low",
                "format": {"type": "json_schema", "schema": _REPLY_SCHEMA},
            },
            system=_SYSTEM_PROMPT,
            messages=[
                {
                    "role": "user",
                    "content": f"Theme content:\n\n{theme_body}{existing_context}",
                }
            ],
        )
    except anthropic.APIError as e:
        raise TagSuggestionError(str(e)) from e

    if response.stop_reason != "end_turn":
        raise TagSuggestionError(f"Claude stopped before finishing ({response.stop_reason})")

    text = "".join(b.text for b in response.content if b.type == "text")
    return [_normalize(t) for t in json.loads(text)["tags"] if t]


def _normalize(name: str) -> str:
    v = re.sub(r"\s+", "-", name.strip().lower())
    v = re.sub(r"[^a-z0-9\-]", "", v)
    v = re.sub(r"-{2,}", "-", v)
    return v.strip("-")
