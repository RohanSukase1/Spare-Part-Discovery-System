import os
import httpx
from dotenv import load_dotenv

load_dotenv(override=True)
api_key = os.getenv("GROQ_API_KEY", "").strip()
model = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip()

r = httpx.post(
    "https://api.groq.com/openai/v1/chat/completions",
    headers={
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    },
    json={
        "model": model,
        "messages": [{"role": "user", "content": "Reply with only: OK"}],
        "max_tokens": 200,
        "reasoning_effort": "low",
        "temperature": 0,
    },
    timeout=20,
)
print(f"HTTP Status: {r.status_code}")
print("Groq reply:", repr(r.json()["choices"][0]["message"].get("content")))