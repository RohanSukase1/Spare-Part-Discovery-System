import json
import os
import re
import httpx
from dotenv import load_dotenv

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"


def _get_groq_config() -> tuple[str, str]:
    load_dotenv(override=True)
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    model = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip()
    return api_key, model


def _extract_json(text: str) -> dict:
    cleaned = (text or "").strip()
    if not cleaned:
        raise ValueError("Empty content from Groq")
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if match:
            return json.loads(match.group(0))
        raise


def _fallback(db_role: str, person: dict, text: str, msg_type: str, ctx: dict) -> dict:
    name = person.get("name", "there")
    t = (text or "").lower().strip()
    open_rfq = bool(ctx.get("open_rfq"))
    awaiting_ship = bool(ctx.get("awaiting_ship_photo"))

    if db_role == "vendor":
        if msg_type == "image" and awaiting_ship:
            return {"intent": "vendor_ship_photo", "eta_minutes": None, "incident_id": None, "option_index": None, "natural_reply": None}

        if any(w in t for w in ["line down", "urgent", "stop operation", "send to vendor", "approve", "override", "close", "dispatch order"]) or (msg_type == "image" and not awaiting_ship):
            return {
                "intent": "role_mismatch_manager_attempt",
                "eta_minutes": None,
                "incident_id": None,
                "option_index": None,
                "natural_reply": (
                    f"Hi {name}, you're registered as a vendor in our system, not a manager, "
                    "so I can't start or manage a Line Down operation from this number."
                ),
            }

        if open_rfq:
            if re.search(r"\b(no|nope|nah|unavailable|out of stock|cannot|can't)\b", t):
                return {"intent": "vendor_decline", "eta_minutes": None, "incident_id": None, "option_index": None, "natural_reply": None}
            eta_m = re.search(r"(\d+)\s*(?:m|min|mins|minute|minutes|hr|hrs|hour|hours)?", t)
            if eta_m and any(w in t for w in ["yes", "ok", "available", "have", "ready", "min", "hr", "hour"]):
                val = int(eta_m.group(1))
                if any(w in t for w in ["hr", "hrs", "hour", "hours"]):
                    val *= 60
                return {"intent": "vendor_quote", "eta_minutes": val, "incident_id": None, "option_index": None, "natural_reply": None}
            if any(w in t for w in ["yes", "ok", "available", "have", "ready"]):
                return {"intent": "vendor_quote_no_eta", "eta_minutes": None, "incident_id": None, "option_index": None, "natural_reply": "How many minutes do you need to dispatch/deliver?"}

        return {
            "intent": "general_chat",
            "eta_minutes": None,
            "incident_id": None,
            "option_index": None,
            "natural_reply": f"Hi {name}! There are no active Line Down requests for you right now.",
        }

    # db_role == "manager"
    if msg_type == "image":
        return {"intent": "manager_new_request", "eta_minutes": None, "incident_id": None, "option_index": None, "natural_reply": None}

    m_app = re.match(r"^(?:approve|pick|select)\s+(?:#?(\d+)\s+)?(\d+)$", t)
    if m_app:
        return {
            "intent": "manager_approve",
            "eta_minutes": None,
            "incident_id": int(m_app.group(1)) if m_app.group(1) else None,
            "option_index": int(m_app.group(2)),
            "natural_reply": None,
        }

    m_cls = re.match(r"^(?:close|done|end|finish|delivered)(?:\s+#?(\d+))?$", t)
    if m_cls:
        return {"intent": "manager_close", "eta_minutes": None, "incident_id": int(m_cls.group(1)) if m_cls.group(1) else None, "option_index": None, "natural_reply": None}

    m_stp = re.match(r"^(?:stop|cancel|abort)(?:\s+#?(\d+))?$", t)
    if m_stp:
        return {"intent": "manager_stop", "eta_minutes": None, "incident_id": int(m_stp.group(1)) if m_stp.group(1) else None, "option_index": None, "natural_reply": None}

    if any(w in t for w in ["need", "bearing", "motor", "belt", "valve", "sensor", "gear", "qty", "quantity", "line down"]):
        return {"intent": "manager_new_request", "eta_minutes": None, "incident_id": None, "option_index": None, "natural_reply": None}

    return {
        "intent": "general_chat",
        "eta_minutes": None,
        "incident_id": None,
        "option_index": None,
        "natural_reply": f"Hi {name}. Send a photo (or part name and quantity) to open a Line Down request, or reply 'approve <id> <#>' / 'close <id>' / 'stop <id>'.",
    }


async def classify_with_groq(
    db_role: str,
    person: dict,
    text: str,
    msg_type: str = "chat",
    ctx: dict | None = None,
) -> dict:
    """
    Main entrypoint expected by main.py.
    db_role is authoritative from SQLite ('manager' or 'vendor').
    """
    ctx = ctx or {}
    name = person.get("name", "there")
    api_key, model = _get_groq_config()
    if not api_key:
        print("Groq fallback: GROQ_API_KEY is empty")
        return _fallback(db_role, person, text, msg_type, ctx)

    system_prompt = f"""You are a factory LineDown Dispatch classifier.
The database says this sender's REAL role is: {db_role.upper()} (name: {name}).
Message type: {msg_type}.
Context: {json.dumps(ctx)}

STRICT RULES:
- NEVER override db_role.
- If db_role == "vendor":
  - If they send a dispatch/shipping photo and awaiting_ship_photo is true -> intent = "vendor_ship_photo".
  - If they act like a manager/supervisor (opening a line-down, sending an unsolicited part photo when awaiting_ship_photo is false, approving/rejecting vendors, closing/stopping operations, ordering other vendors) -> intent = "role_mismatch_manager_attempt" and write a polite, natural natural_reply explaining they are registered as a vendor, not a manager.
  - If open_rfq is true and they decline ("no", "out of stock", "unavailable") -> intent = "vendor_decline".
  - If open_rfq is true and they agree WITH an ETA (convert hours to minutes) -> intent = "vendor_quote", set eta_minutes as integer.
  - If open_rfq is true and they agree WITHOUT an ETA -> intent = "vendor_quote_no_eta", natural_reply asking how many minutes they need.
  - Otherwise -> intent = "general_chat" with a brief polite natural_reply.
- If db_role == "manager":
  - New spare-part / tool request (image or text asking for a part/tool) -> intent = "manager_new_request".
  - Approving/picking a ranked vendor (e.g., "approve 3 1", "pick option 2") -> intent = "manager_approve", set incident_id (if mentioned) and option_index (1-based integer).
  - Closing/finishing an operation after dispatch/delivery -> intent = "manager_close", set incident_id if mentioned.
  - Stopping/cancelling an operation -> intent = "manager_stop", set incident_id if mentioned.
  - Otherwise -> intent = "general_chat" with a brief helpful natural_reply.

Return ONLY valid JSON with these exact keys:
{{
  "intent": "role_mismatch_manager_attempt" | "vendor_ship_photo" | "vendor_decline" | "vendor_quote_no_eta" | "vendor_quote" | "manager_new_request" | "manager_approve" | "manager_close" | "manager_stop" | "general_chat",
  "eta_minutes": integer or null,
  "incident_id": integer or null,
  "option_index": integer or null,
  "natural_reply": string or null
}}"""

    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": text or f"[{msg_type}]"},
        ],
        "max_tokens": 500,
        "reasoning_effort": "low",
        "temperature": 0,
    }

    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.post(
                GROQ_URL,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
            r.raise_for_status()
            content = r.json()["choices"][0]["message"].get("content", "")
            data = _extract_json(content)
            return {
                "intent": data.get("intent", "general_chat"),
                "eta_minutes": data.get("eta_minutes"),
                "incident_id": data.get("incident_id"),
                "option_index": data.get("option_index"),
                "natural_reply": data.get("natural_reply"),
            }
    except Exception as e:
        print(f"Groq fallback: {e}")
        return _fallback(db_role, person, text, msg_type, ctx)


# Optional alias for backwards compatibility
async def classify_message(db_role: str, sender_name: str, text: str, has_media: bool = False, incident_status: str | None = None) -> dict:
    return await classify_with_groq(
        db_role=db_role,
        person={"name": sender_name},
        text=text,
        msg_type="image" if has_media else "chat",
        ctx={"incident_status": incident_status},
    )