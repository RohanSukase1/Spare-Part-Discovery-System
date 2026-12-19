import os
import httpx
from dotenv import load_dotenv
from database import is_dummy_chat_id

load_dotenv()

BASE_URL = os.getenv("OPENWA_BASE_URL")
API_KEY = os.getenv("OPENWA_API_KEY")
SESSION_ID = os.getenv("OPENWA_SESSION_ID")

HEADERS = {
    "X-API-Key": API_KEY,
    "Content-Type": "application/json",
}


async def send_message(phone: str, message: str):
    chat_id = (phone or "").strip()

    # Keep @c.us, @lid, @g.us, and @dummy.local IDs as-is; format raw numbers as @c.us.
    if "@" not in chat_id:
        chat_id = chat_id.replace("+", "").replace(" ", "") + "@c.us"

    if is_dummy_chat_id(chat_id):
        print(f"[DRY RUN] Skipped sending to dummy ID: {chat_id} | {message}")
        return {"ok": True, "dry_run": True}

    url = f"{BASE_URL}/api/sessions/{SESSION_ID}/messages/send-text"
    payload = {
        "chatId": chat_id,
        "text": message,
    }

    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(url, headers=HEADERS, json=payload)
        if response.status_code >= 400:
            print("SEND FAILED:", response.status_code, response.text)
        response.raise_for_status()
        return response.json()