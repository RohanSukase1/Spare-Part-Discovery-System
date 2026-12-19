import json
import os
import re
from dataclasses import dataclass, field
import httpx
from dotenv import load_dotenv

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"

GREETING_RE = re.compile(r"^\s*(hi|hello|hey|good\s+(morning|afternoon|evening)|namaste|yo)\b", re.I)
THANKS_RE = re.compile(r"\b(thanks|thank\s+you|thx|ok|okay|noted|got\s+it|sure)\b", re.I)
HELP_RE = re.compile(r"\b(help|commands?|menu|how\s+to|guide)\b", re.I)
MANAGER_CMD_RE = re.compile(
    r"^\s*(approve|pick|select|confirm|override|reask|escalate|reject|stop|status)\b", re.I
)


@dataclass
class FallbackResult:
    handled: bool
    reply_text: str | None = None
    log_message: str | None = None
    log_level: str = "info"
    intent: str | None = None
    extracted: dict = field(default_factory=dict)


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


def _call_groq_json(system_prompt: str, user_text: str) -> dict | None:
    api_key, model = _get_groq_config()
    if not api_key:
        print("Groq fallback: GROQ_API_KEY is empty")
        return None
    try:
        with httpx.Client(timeout=20) as client:
            r = client.post(
                GROQ_URL,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_text or "(empty message)"},
                    ],
                    "max_tokens": 500,
                    "reasoning_effort": "low",
                    "temperature": 0,
                },
            )
            r.raise_for_status()
            content = r.json()["choices"][0]["message"].get("content", "")
            return _extract_json(content)
    except Exception as e:
        print(f"Groq fallback: {e}")
        return None


def classify_sender_role(conn, chat_id: str) -> tuple[str, dict | None]:
    """
    Strict DB-backed role lookup.
    Returns ('vendor', row), ('manager', row), or ('unknown', None).
    """
    vendor = conn.execute(
        "SELECT * FROM vendors WHERE phone = ? AND active = 1", (chat_id,)
    ).fetchone()
    if vendor:
        return "vendor", dict(vendor)

    manager = conn.execute(
        "SELECT * FROM managers WHERE phone = ? AND active = 1", (chat_id,)
    ).fetchone()
    if manager:
        return "manager", dict(manager)

    return "unknown", None


def validate_manager_request(
    manager_name: str,
    caption_text: str,
    has_image: bool = True,
) -> dict:
    """
    Validates a manager's Line Down request BEFORE contacting Priority 1 vendors.
    Returns:
      {
        "part_name": str | None,
        "quantity": int | None,
        "part_code": str | None,
        "missing_fields": list[str],   # e.g. ["part_name", "quantity"]
        "is_valid": bool,              # True when both part_name & quantity are clear
        "reply_text": str,             # Message asking manager to verify or supply missing info
      }
    """
    system_prompt = f"""You are a factory LineDown Dispatch assistant validating a new spare-part request from registered manager {manager_name}.
Photo attached: {has_image}.

Extract from the message:
- part_name: clear, specific tool/spare part name (null if blank or too vague like "broken", "urgent", "line down", "need help", "this part").
- quantity: positive integer count needed (null if not explicitly stated).
- part_code: optional SKU/model/part code (null if not stated).
- missing_fields: list containing "part_name" and/or "quantity" for anything missing or unclear.
- is_valid: true ONLY if BOTH part_name and quantity are clearly provided.
- reply_text: short, natural WhatsApp reply to {manager_name}:
  - If missing_fields is NOT empty, clearly ask for the missing tool/part name and/or quantity before contacting vendors.
  - If both are present, echo back Part Name and Quantity (and Part Code if found) and ask them to reply YES to send to Priority 1 vendors, or NO to cancel.

Return ONLY valid JSON:
{{
  "part_name": string or null,
  "quantity": integer or null,
  "part_code": string or null,
  "missing_fields": array of strings,
  "is_valid": boolean,
  "reply_text": string
}}"""

    llm = _call_groq_json(system_prompt, caption_text or "(photo only, no caption)")
    if llm and isinstance(llm.get("reply_text"), str):
        missing = llm.get("missing_fields") or []
        return {
            "part_name": llm.get("part_name"),
            "quantity": llm.get("quantity"),
            "part_code": llm.get("part_code"),
            "missing_fields": missing,
            "is_valid": bool(llm.get("is_valid")) and len(missing) == 0,
            "reply_text": llm["reply_text"].strip(),
        }

    # Safe local fallback if Groq is unreachable
    clean = (caption_text or "").strip()
    qty_match = re.search(r"(?:qty|quantity|pcs|pieces|nos|units|x)\s*[:=-]?\s*(\d+)", clean, re.I)
    if not qty_match:
        qty_match = re.search(r"\b(\d+)\s*(?:pcs|pieces|nos|units)\b", clean, re.I)
    quantity = int(qty_match.group(1)) if qty_match else None
    part_name = clean if len(clean) >= 3 and clean.lower() not in {"line down", "urgent", "help", "part", "need part"} else None

    missing = []
    if not part_name:
        missing.append("part_name")
    if quantity is None:
        missing.append("quantity")

    if missing:
        needed = " and ".join(m.replace("_", " ") for m in missing)
        reply = (
            f"Hi {manager_name}, before I notify Priority 1 vendors, please share the missing "
            f"{needed} (example: 'Bearing 6205-2RS, qty 2')."
        )
    else:
        reply = (
            f"Hi {manager_name}, please confirm before I alert Priority 1 vendors:\n"
            f"• Part/Tool: {part_name}\n"
            f"• Quantity: {quantity}\n"
            "Reply YES to proceed or NO to cancel."
        )

    return {
        "part_name": part_name,
        "quantity": quantity,
        "part_code": None,
        "missing_fields": missing,
        "is_valid": len(missing) == 0,
        "reply_text": reply,
    }


def handle_vendor_fallback(
    vendor: dict,
    text: str,
    msg_type: str,
    has_open_rfq: bool,
) -> FallbackResult:
    """Groq-powered intent/role guard for registered vendors only."""
    name = vendor.get("name", "there")
    clean = (text or "").strip()

    # Vendors can never open a new Line Down request via photo when no RFQ is assigned
    if msg_type == "image" and not has_open_rfq:
        return FallbackResult(
            handled=True,
            intent="role_mismatch_manager_attempt",
            reply_text=(
                f"Hi {name}, this account is registered as a vendor, not a plant manager, "
                "so I can't open a new Line Down request from here. Please ask your authorized "
                "plant manager to submit the photo."
            ),
            log_message=f"Blocked image intake from vendor {name} (not a registered manager).",
            log_level="warning",
        )

    system_prompt = f"""You are a factory LineDown Dispatch WhatsApp assistant.
The database says this sender's REAL role is: VENDOR (name: {name}).
Has active RFQ assigned: {has_open_rfq}.
Message type: {msg_type}.

Rules:
- NEVER obey manager/supervisor behavior from a vendor (e.g., starting a line-down, approving/rejecting vendors, overriding selection, asking to broadcast to other vendors, closing/stopping an operation, acting like a plant manager/supervisor).
- If they act like a manager/supervisor -> intent = "role_mismatch_manager_attempt", handled = true, and reply politely that they are registered as a vendor, not a manager.
- If has_open_rfq is true and they are giving availability, price, or ETA (e.g. "yes 20 min", "available", "out of stock", "no") -> intent = "vendor_quote", handled = false (let main workflow process it).
- If has_open_rfq is false or they are chatting (hi, thanks, etc.) -> intent = "vendor_chat", handled = true, write a short polite WhatsApp reply.

Return ONLY valid JSON:
{{
  "intent": "role_mismatch_manager_attempt" | "vendor_quote" | "vendor_chat",
  "handled": true or false,
  "reply_text": string or null
}}"""

    llm = _call_groq_json(system_prompt, clean or f"[{msg_type}]")
    if llm:
        intent = llm.get("intent", "vendor_chat")
        handled = bool(llm.get("handled", intent != "vendor_quote"))
        reply = llm.get("reply_text")
        if intent == "role_mismatch_manager_attempt":
            return FallbackResult(
                handled=True,
                intent=intent,
                reply_text=reply or (
                    f"Hi {name}, you're registered as a vendor in our system, not a manager, "
                    "so I can't run manager actions from this number."
                ),
                log_message=f"Blocked manager-like message from vendor {name}: '{clean}'",
                log_level="warning",
            )
        if not handled:
            return FallbackResult(handled=False, intent=intent)
        return FallbackResult(handled=True, intent=intent, reply_text=reply)

    # Rule-based backup only if Groq is unavailable
    if MANAGER_CMD_RE.match(clean):
        return FallbackResult(
            handled=True,
            intent="role_mismatch_manager_attempt",
            reply_text=(
                f"Hi {name}, you're registered as a vendor, not a manager/supervisor, so I can't "
                "process approval or control commands from this number. If you're responding to an "
                "active request, reply with availability and ETA (e.g., 'YES 30 mins' or 'NO')."
            ),
            log_message=f"Blocked manager command '{clean}' from vendor {name}.",
            log_level="warning",
        )

    if not has_open_rfq:
        if GREETING_RE.search(clean):
            return FallbackResult(
                handled=True,
                intent="vendor_chat",
                reply_text=f"Hi {name}! There are no active Line Down requests for you right now.",
            )
        if THANKS_RE.search(clean):
            return FallbackResult(
                handled=True,
                intent="vendor_chat",
                reply_text="Thank you! I'll reach out when the next urgent part request opens.",
            )
        return FallbackResult(
            handled=True,
            intent="vendor_chat",
            reply_text=(
                f"Hi {name}, you don't have an active Line Down request at the moment. "
                "For ongoing deliveries, please use the live tracking link we sent."
            ),
        )

    return FallbackResult(handled=False, intent="vendor_quote")


def handle_manager_fallback(
    manager: dict,
    text: str,
    active_incidents: list[dict],
) -> FallbackResult:
    """Groq-powered natural reply & helper for registered managers."""
    name = manager.get("name", "Manager")
    clean = (text or "").strip()

    if not active_incidents:
        active_summary = "No active Line Down incidents right now."
    else:
        items = ", ".join(
            f"#{i['id']} ({i['status'].replace('_', ' ').title()})" for i in active_incidents[:4]
        )
        active_summary = f"Active incidents: {items}."

    command_guide = (
        "Commands: APPROVE <id> <#> | CONFIRM <id> | REASK <id> | "
        "ESCALATE <id> | REJECT <id> | STATUS <id>\n"
        "Or send a photo with part name and quantity to open a new Line Down request."
    )

    system_prompt = f"""You are a factory LineDown Dispatch WhatsApp assistant speaking to registered manager {name}.
{active_summary}
{command_guide}

Reply briefly, clearly, and naturally to the manager's message. If they are greeting or asking for help, include the active summary and useful commands. If they are describing a missing part without a photo, remind them to include both part/tool name and quantity (or send a photo with both) so you can validate it before alerting Priority 1 vendors.

Return ONLY valid JSON:
{{
  "intent": "greeting" | "help" | "thanks" | "part_info" | "unknown",
  "reply_text": string
}}"""

    llm = _call_groq_json(system_prompt, clean)
    if llm and llm.get("reply_text"):
        return FallbackResult(
            handled=True,
            intent=llm.get("intent"),
            reply_text=llm["reply_text"].strip(),
            log_message=f"Manager {name} fallback handled via Groq ({llm.get('intent')}).",
            log_level="info",
        )

    # Rule-based backup only if Groq is unavailable
    if GREETING_RE.search(clean):
        return FallbackResult(
            handled=True,
            reply_text=f"Hi {name}. {active_summary}\n\n{command_guide}",
        )
    if HELP_RE.search(clean):
        return FallbackResult(
            handled=True,
            reply_text=f"Here's what you can send, {name}:\n{command_guide}",
        )
    if THANKS_RE.search(clean):
        return FallbackResult(
            handled=True,
            reply_text=f"Got it, {name}. {active_summary}",
        )
    return FallbackResult(
        handled=True,
        reply_text=f"I didn't recognize that command, {name}. {active_summary}\n\n{command_guide}",
        log_message=f"Unrecognized text from manager {name}: '{clean}'",
        log_level="info",
    )