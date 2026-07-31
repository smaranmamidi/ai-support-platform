import os
import json
from openai import OpenAI

_client: OpenAI | None = None


def get_client() -> OpenAI:
    """Lazily construct the OpenAI client so importing this module doesn't
    fail (or make a network call) when OPENAI_API_KEY isn't set yet, e.g.
    during tests."""
    global _client
    if _client is None:
        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise RuntimeError("OPENAI_API_KEY is not set")
        _client = OpenAI(api_key=api_key)
    return _client


MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")


def suggest_reply(conversation: str) -> str:
    client = get_client()
    response = client.chat.completions.create(
        model=MODEL,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a customer support assistant. Given a support "
                    "ticket conversation, draft a helpful, concise, and "
                    "polite reply the agent could send next. Do not "
                    "invent facts about the product that aren't in the "
                    "conversation."
                ),
            },
            {"role": "user", "content": conversation},
        ],
        temperature=0.4,
    )
    return response.choices[0].message.content or ""


def summarize(conversation: str) -> str:
    client = get_client()
    response = client.chat.completions.create(
        model=MODEL,
        messages=[
            {
                "role": "system",
                "content": (
                    "Summarize this support ticket conversation in 2-3 "
                    "sentences for an agent who is about to pick it up. "
                    "Focus on the customer's core issue and any "
                    "resolution steps already tried."
                ),
            },
            {"role": "user", "content": conversation},
        ],
        temperature=0.2,
    )
    return response.choices[0].message.content or ""


def classify(subject: str, body: str) -> dict:
    client = get_client()
    response = client.chat.completions.create(
        model=MODEL,
        messages=[
            {
                "role": "system",
                "content": (
                    "Classify this support ticket. Respond with ONLY a "
                    "JSON object of the form "
                    '{"category": string, "priority": "LOW"|"MEDIUM"|"HIGH"|"URGENT"}. '
                    "category should be a short label like 'billing', "
                    "'bug_report', 'account_access', 'feature_request', "
                    "or 'general_inquiry'."
                ),
            },
            {"role": "user", "content": f"Subject: {subject}\n\n{body}"},
        ],
        temperature=0,
        response_format={"type": "json_object"},
    )
    content = response.choices[0].message.content or "{}"
    try:
        parsed = json.loads(content)
    except json.JSONDecodeError:
        parsed = {"category": "general_inquiry", "priority": "MEDIUM"}
    parsed.setdefault("category", "general_inquiry")
    parsed.setdefault("priority", "MEDIUM")
    return parsed


def sentiment(text: str) -> str:
    client = get_client()
    response = client.chat.completions.create(
        model=MODEL,
        messages=[
            {
                "role": "system",
                "content": (
                    "Classify the sentiment of this customer message as "
                    "exactly one word: positive, neutral, negative, or "
                    "frustrated. Respond with only that word."
                ),
            },
            {"role": "user", "content": text},
        ],
        temperature=0,
    )
    return (response.choices[0].message.content or "neutral").strip().lower()
