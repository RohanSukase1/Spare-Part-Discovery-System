import asyncio, base64, csv, io, json, os, re, traceback, uuid
from collections import OrderedDict
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from math import radians, sin, cos, sqrt, atan2
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Request, BackgroundTasks, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

load_dotenv(override=True)

from database import get_conn, init_db, log_event
from groq_agent import classify_with_groq
from openwa_client import send_message
from intake import (
    Details, NEW_RE, build_prompt, classify_reply, details_from_row, fmt_budget, fmt_duration,
    fmt_money, leading_incident_tag, llm_interpret, merge_details, missing_fields, parse_details,
    parse_manager_command, parse_vendor_quote, summary_lines, template_message, vendor_request_text,
    HELP_RE,
)

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)
EXT = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"

P1_TO_P2_SEC = 120        # Step 4: 2 min -> Priority 2
P1_URGENCY_SEC = 300      # Step 5: 5 min -> resend urgency to silent P1
QUOTE_WINDOW_SEC = 60     # Step 6: 1 min collection window before ranking
SHIP_PHOTO_SEC = 120      # Step 10: 2 min dispatch photo timeout
LOCATION_STALE_SEC = 120  # Step 12: 2 min stale GPS -> feedback check
MIN_MOVE_METERS = 30      # Step 13: first real location movement threshold

VALIDATION_REMIND_SEC = 300   # manager idle on a half-filled request -> reminder
VALIDATION_EXPIRE_SEC = 900   # still idle -> auto-cancel (no vendor was ever contacted)
NO_RESPONSE_SEC = 180         # P2 contacted, nobody quoted -> tell the manager

OPEN_QUOTE_STATUSES = ("WAITING_P1", "WAITING_P2", "COLLECTING_QUOTES", "MANAGER_APPROVAL")
MANAGER_ONLY_RE = re.compile(r"^\s*(approve|pick|select|override|escalate|reject|close|line\s*down)\b", re.I)

subscribers: list[asyncio.Queue] = []
seen: OrderedDict[str, int] = OrderedDict()   # bounded webhook de-dupe
chat_locks: dict[str, asyncio.Lock] = {}       # one message at a time per WhatsApp chat

utcnow = lambda: datetime.now(timezone.utc)


def ensure_extra_columns():
    """Safe idempotent migrations (details gate, budget / time limit, vendor price, housekeeping flags)."""
    inc_cols = {
        "quantity": "INTEGER",
        "expected_part_code": "TEXT",
        "budget_min": "REAL",
        "budget_max": "REAL",
        "deadline_minutes": "INTEGER",
        "validation_updated_at": "TEXT",
        "validation_reminded": "INTEGER DEFAULT 0",
        "no_response_notified": "INTEGER DEFAULT 0",
    }
    with get_conn() as conn:
        cols = {r["name"] for r in conn.execute("PRAGMA table_info(incidents)").fetchall()}
        for name, decl in inc_cols.items():
            if name not in cols:
                conn.execute(f"ALTER TABLE incidents ADD COLUMN {name} {decl}")
        ocols = {r["name"] for r in conn.execute("PRAGMA table_info(outreach)").fetchall()}
        if "price" not in ocols:
            conn.execute("ALTER TABLE outreach ADD COLUMN price REAL")
        conn.commit()


def normalize_chat_id(raw: str) -> str:
    c = (raw or "").strip()
    return (c.replace("+", "").replace(" ", "") + "@c.us") if c and "@" not in c else c


def haversine_m(lat1, lng1, lat2, lng2) -> float:
    r, p1, p2 = 6371000.0, radians(lat1), radians(lat2)
    a = sin(radians(lat2 - lat1) / 2) ** 2 + cos(p1) * cos(p2) * sin(radians(lng2 - lng1) / 2) ** 2
    return 2 * r * atan2(sqrt(a), sqrt(1 - a))


async def safe_send(chat_id: str, text: str, inc_id: int | None = None):
    try:
        await send_message(chat_id, text)
    except Exception as e:
        log_event(inc_id, f"Send failed to {chat_id}: {e}", "alert")


async def broadcast(event_type: str, data: dict):
    payload = json.dumps({"type": event_type, "data": data})
    for q in list(subscribers):
        try:
            await q.put(payload)
        except Exception:
            pass


def save_image(msg: dict, prefix: str = "req") -> Path | None:
    media = msg.get("media") or {}
    data = media.get("data")
    if not data:
        return None
    if "," in data[:100]:
        data = data.split(",", 1)[1]
    safe = str(msg.get("id", uuid.uuid4().hex)).replace("@", "_").replace("/", "_")
    p = UPLOAD_DIR / f"{prefix}_{safe}{EXT.get(media.get('mimetype'), '.jpg')}"
    p.write_bytes(base64.b64decode(data))
    return p


def ranked_outreach(conn, inc_id: int) -> list[dict]:
    """Step 7: priority_tier ASC, then lowest eta_minutes ASC."""
    return [dict(r) for r in conn.execute(
        """SELECT o.*, v.name as vendor_name, v.phone, v.distance_km, v.tier
           FROM outreach o JOIN vendors v ON o.vendor_id = v.id
           WHERE o.incident_id = ?
           ORDER BY COALESCE(o.priority_tier, v.tier, 9) ASC, COALESCE(o.eta_minutes, 9999) ASC, o.id ASC""",
        (inc_id,),
    ).fetchall()]


def _g(row, key, default=None):
    try:
        return row[key] if key in row.keys() else default
    except Exception:
        return default


async def dispatch_tier(conn, inc_id: int, part_name: str, tier: int, wave: int, quantity: int | None = None, inc=None) -> int:
    now_iso = utcnow().isoformat()
    vendors = conn.execute(
        """SELECT * FROM vendors WHERE tier = ? AND active = 1
           AND id NOT IN (SELECT vendor_id FROM outreach WHERE incident_id = ?)
           ORDER BY distance_km ASC""",
        (tier, inc_id),
    ).fetchall()
    text = vendor_request_text(
        inc_id, tier, part_name, quantity,
        _g(inc, "budget_min"), _g(inc, "budget_max"), _g(inc, "deadline_minutes"),
    )
    sent = 0
    for v in vendors:
        try:
            await send_message(v["phone"], text)
            conn.execute(
                "INSERT INTO outreach (incident_id, vendor_id, wave, priority_tier, status, sent_at) VALUES (?, ?, ?, ?, 'SENT', ?)",
                (inc_id, v["id"], wave, tier, now_iso),
            )
            sent += 1
        except Exception as e:
            log_event(inc_id, f"Send failed to {v['name']}: {e}", "alert")
    return sent


async def start_validated_incident(inc_id: int, by: str):
    """AWAITING_VALIDATION -> WAITING_P1 and alert Priority 1 vendors (only with part + quantity)."""
    now_iso = utcnow().isoformat()
    with get_conn() as conn:
        inc = conn.execute("SELECT * FROM incidents WHERE id = ?", (inc_id,)).fetchone()
        if not inc:
            raise HTTPException(404, "Incident not found")
        if inc["status"] != "AWAITING_VALIDATION":
            return {"ok": True, "status": inc["status"]}
        part = inc["part_name"] or ""
        qty = inc["quantity"]
        if not part or not qty or qty <= 0:
            raise HTTPException(400, "Missing valid part_name or quantity before proceeding")
        conn.execute(
            "UPDATE incidents SET status='WAITING_P1', p1_first_sent_at=? WHERE id=?",
            (now_iso, inc_id),
        )
        cnt = await dispatch_tier(conn, inc_id, part, tier=1, wave=1, quantity=qty, inc=inc)
        conn.commit()
    d = details_from_row(inc)
    log_event(inc_id, f"Validated by {by}. Dispatched '{part}' (Qty: {qty}) to {cnt} P1 vendor(s).", "success")
    if cnt:
        note = f"Alerted {cnt} Priority 1 vendor(s). I'll update you as quotes arrive."
    else:
        note = "No active Priority 1 vendors found, so I'm escalating to Priority 2 right away."
    await safe_send(inc["manager_chat_id"], f"Confirmed! Line Down #{inc_id} started.\n" + "\n".join(summary_lines(d)) + f"\n{note}", inc_id)
    await broadcast("update", {"incident_id": inc_id})
    return {"ok": True, "dispatched_p1": cnt}


def quote_flags(inc, o) -> str:
    flags = []
    dl = _g(inc, "deadline_minutes")
    if dl and o["eta_minutes"] is not None and o["eta_minutes"] > dl:
        flags.append("over time limit")
    bmax = _g(inc, "budget_max")
    if bmax and _g(o, "price") is not None and o["price"] > bmax:
        flags.append("over budget")
    return ("  [!] " + ", ".join(flags)) if flags else ""


async def send_ranked_to_manager(conn, inc_id: int):
    inc = conn.execute("SELECT * FROM incidents WHERE id = ?", (inc_id,)).fetchone()
    replied = [o for o in ranked_outreach(conn, inc_id) if o["status"] == "REPLIED"]
    if not inc or not replied:
        return
    head = f"Line Down #{inc_id} - {inc['part_name']}" + (f" x{inc['quantity']}" if inc["quantity"] else "")
    extra = []
    b = fmt_budget(_g(inc, "budget_min"), _g(inc, "budget_max"))
    if b:
        extra.append(f"budget {b}")
    t = fmt_duration(_g(inc, "deadline_minutes"))
    if t:
        extra.append(f"needed within {t}")
    lines = [head + (" (" + ", ".join(extra) + ")" if extra else ""), "Ranked quotes:"]
    for i, o in enumerate(replied, 1):
        price = f", {fmt_money(o['price'])}" if _g(o, "price") is not None else ", price not quoted"
        eta = f"{o['eta_minutes']} min" if o["eta_minutes"] is not None else "ETA n/a"
        lines.append(f"{i}) [P{o['priority_tier']}] {o['vendor_name']} - {eta}{price}{quote_flags(inc, o)}")
    lines.append(f"\nReply: approve {inc_id} <#>   (or: stop {inc_id})")
    await safe_send(inc["manager_chat_id"], "\n".join(lines), inc_id)


async def select_vendor(inc_id: int, vendor_id: int, by: str):
    """Step 9: Finalize vendor & wait 2 mins for shipping photo."""
    now_iso = utcnow().isoformat()
    with get_conn() as conn:
        inc = conn.execute("SELECT * FROM incidents WHERE id = ?", (inc_id,)).fetchone()
        v = conn.execute("SELECT * FROM vendors WHERE id = ?", (vendor_id,)).fetchone()
        if not inc or not v:
            raise HTTPException(404, "Incident or vendor not found")
        conn.execute(
            """UPDATE incidents SET status='AWAITING_SHIP_PHOTO', selected_vendor_id=?,
               confirmed_by=?, confirmed_at=?, vendor_selected_at=? WHERE id=?""",
            (vendor_id, by, now_iso, now_iso, inc_id),
        )
        conn.execute("UPDATE outreach SET status='SELECTED' WHERE incident_id=? AND vendor_id=?", (inc_id, vendor_id))
        conn.commit()
    await safe_send(v["phone"], f"QUOTATION FINALIZED for Line Down #{inc_id}. Send dispatch/shipping PHOTO within 2 mins to get your live GPS link.", inc_id)
    await safe_send(inc["manager_chat_id"], f"Selected {v['name']} for #{inc_id}. Waiting 2 mins for shipping photo.", inc_id)
    log_event(inc_id, f"Selected {v['name']} ({by}). Awaiting dispatch photo (2m timer).", "success")
    await broadcast("update", {"incident_id": inc_id})
    return {"ok": True}


async def close_incident(inc_id: int, by: str, status: str = "CLOSED"):
    """Step 13: End operation, close queue, notify all vendors & manager."""
    now = utcnow()
    with get_conn() as conn:
        inc = conn.execute("SELECT * FROM incidents WHERE id = ?", (inc_id,)).fetchone()
        if not inc:
            raise HTTPException(404, "Incident not found")
        if inc["status"] in ("CLOSED", "CANCELLED"):
            return {"ok": True, "status": inc["status"]}
        elapsed = max(1, int((now - datetime.fromisoformat(inc["created_at"])).total_seconds() // 60))
        vendors = conn.execute(
            "SELECT v.phone FROM outreach o JOIN vendors v ON o.vendor_id=v.id WHERE o.incident_id=? AND o.status IN ('SENT','REPLIED','SELECTED')",
            (inc_id,),
        ).fetchall()
        conn.execute(
            "UPDATE incidents SET status=?, confirmed_by=?, confirmed_at=?, closed_at=? WHERE id=?",
            (status, by, now.isoformat(), now.isoformat(), inc_id),
        )
        conn.execute("UPDATE outreach SET status='REJECTED' WHERE incident_id=? AND status IN ('SENT','REPLIED')", (inc_id,))
        conn.commit()
    word = "completed & closed" if status == "CLOSED" else "stopped/cancelled"
    for v in vendors:
        await safe_send(v["phone"], f"Line Down #{inc_id} operation {word} (total time: {elapsed} mins).", inc_id)
    await safe_send(inc["manager_chat_id"], f"Line Down #{inc_id} {word} by {by}. Total operation time: {elapsed} mins.", inc_id)
    log_event(inc_id, f"Operation #{inc_id} {word} by {by} ({elapsed}m).", "success" if status == "CLOSED" else "alert")
    await broadcast("update", {"incident_id": inc_id})
    return {"ok": True, "elapsed_minutes": elapsed}


async def validation_housekeeping(now):
    """Half-filled requests: remind after 5 min, auto-cancel after 15 min (no vendor was contacted)."""
    to_remind, to_expire = [], []
    with get_conn() as conn:
        for inc in conn.execute("SELECT * FROM incidents WHERE status='AWAITING_VALIDATION'").fetchall():
            ref = inc["validation_updated_at"] or inc["created_at"]
            try:
                age = (now - datetime.fromisoformat(ref)).total_seconds()
            except Exception:
                continue
            if age >= VALIDATION_EXPIRE_SEC:
                to_expire.append(dict(inc))
            elif age >= VALIDATION_REMIND_SEC and not inc["validation_reminded"]:
                to_remind.append(dict(inc))
        for inc in to_remind:
            conn.execute("UPDATE incidents SET validation_reminded=1 WHERE id=?", (inc["id"],))
        for inc in to_expire:
            conn.execute("UPDATE incidents SET status='CANCELLED', closed_at=? WHERE id=?", (now.isoformat(), inc["id"]))
        conn.commit()
    for inc in to_remind:
        d = details_from_row(inc)
        await safe_send(inc["manager_chat_id"], "Reminder: " + build_prompt(inc["id"], d, nudge=bool(missing_fields(d))), inc["id"])
    for inc in to_expire:
        await safe_send(
            inc["manager_chat_id"],
            f"Line Down #{inc['id']} was cancelled automatically: details were not completed within {VALIDATION_EXPIRE_SEC // 60} min. "
            "No vendor was contacted. Send a new request any time.",
            inc["id"],
        )
        log_event(inc["id"], "Auto-cancelled: details not completed in time.", "warning")
        await broadcast("update", {"incident_id": inc["id"]})


async def watchdog_loop():
    while True:
        await asyncio.sleep(10)
        try:
            now = utcnow()
            await validation_housekeeping(now)
            with get_conn() as conn:
                # Step 4: P1 timeout (2m) OR every P1 vendor already declined -> Priority 2
                for inc in conn.execute("SELECT * FROM incidents WHERE status='WAITING_P1'").fetchall():
                    p1_open = conn.execute(
                        "SELECT COUNT(*) FROM outreach WHERE incident_id=? AND priority_tier=1 AND status='SENT'", (inc["id"],)
                    ).fetchone()[0]
                    timed_out = bool(inc["p1_first_sent_at"]) and (now - datetime.fromisoformat(inc["p1_first_sent_at"])).total_seconds() >= P1_TO_P2_SEC
                    if inc["p1_first_sent_at"] and (timed_out or p1_open == 0):
                        cnt = await dispatch_tier(conn, inc["id"], inc["part_name"] or "Part", tier=2, wave=2, quantity=inc["quantity"], inc=inc)
                        conn.execute("UPDATE incidents SET status='WAITING_P2', p2_sent_at=? WHERE id=?", (now.isoformat(), inc["id"]))
                        conn.commit()
                        log_event(inc["id"], f"No P1 reply in 2m. Escalated to {cnt} P2 vendor(s).", "warning")
                        await broadcast("update", {"incident_id": inc["id"]})

                # No-response / everyone-declined -> tell the manager once (never leave them in silence)
                for inc in conn.execute("SELECT * FROM incidents WHERE status='WAITING_P2' AND COALESCE(no_response_notified,0)=0").fetchall():
                    st = conn.execute(
                        "SELECT COUNT(*) n, SUM(status='SENT') s, SUM(status IN ('REPLIED','SELECTED')) r, SUM(status='NO_REPLY') d FROM outreach WHERE incident_id=?",
                        (inc["id"],),
                    ).fetchone()
                    n, s, r, d = (st["n"] or 0), (st["s"] or 0), (st["r"] or 0), (st["d"] or 0)
                    age = (now - datetime.fromisoformat(inc["p2_sent_at"])).total_seconds() if inc["p2_sent_at"] else 0
                    if r == 0 and (s == 0 or age >= NO_RESPONSE_SEC):
                        conn.execute("UPDATE incidents SET no_response_notified=1 WHERE id=?", (inc["id"],))
                        conn.commit()
                        if n == 0:
                            why = "I could not find any active vendors to contact."
                        elif s == 0:
                            why = f"All {n} contacted vendor(s) declined."
                        else:
                            why = f"{n} vendor(s) contacted, {d} declined, {s} still silent."
                        await safe_send(
                            inc["manager_chat_id"],
                            f"Line Down #{inc['id']}: no quote yet. {why}\n"
                            f"Reply 'retry {inc['id']}' to ping silent vendors again, or 'stop {inc['id']}' to cancel.",
                            inc["id"],
                        )
                        log_event(inc["id"], f"No vendor quote yet ({why}) - manager notified.", "alert")
                        await broadcast("update", {"incident_id": inc["id"]})

                # Step 5: Silent P1 resend urgency after 5m
                for inc in conn.execute(
                    "SELECT * FROM incidents WHERE status IN ('WAITING_P1','WAITING_P2','COLLECTING_QUOTES','MANAGER_APPROVAL') AND urgency_resent=0 AND p1_first_sent_at IS NOT NULL"
                ).fetchall():
                    if (now - datetime.fromisoformat(inc["p1_first_sent_at"])).total_seconds() >= P1_URGENCY_SEC:
                        silent = conn.execute(
                            "SELECT v.phone FROM outreach o JOIN vendors v ON o.vendor_id=v.id WHERE o.incident_id=? AND o.priority_tier=1 AND o.status='SENT'",
                            (inc["id"],),
                        ).fetchall()
                        if silent:
                            for v in silent:
                                await safe_send(v["phone"], vendor_request_text(inc["id"], 1, inc["part_name"], inc["quantity"], _g(inc, "budget_min"), _g(inc, "budget_max"), _g(inc, "deadline_minutes"), reminder=True), inc["id"])
                            conn.execute("UPDATE incidents SET urgency_resent=1 WHERE id=?", (inc["id"],))
                            conn.commit()
                            log_event(inc["id"], f"Resent 5m urgency reminder to {len(silent)} silent P1 vendor(s).", "warning")
                            await broadcast("update", {"incident_id": inc["id"]})

                # Step 6 & 8: 1m collection window ended -> rank & notify manager
                for inc in conn.execute("SELECT * FROM incidents WHERE status='COLLECTING_QUOTES' AND quote_window_ends_at IS NOT NULL").fetchall():
                    if now >= datetime.fromisoformat(inc["quote_window_ends_at"]):
                        conn.execute("UPDATE incidents SET status='MANAGER_APPROVAL' WHERE id=?", (inc["id"],))
                        conn.commit()
                        await send_ranked_to_manager(conn, inc["id"])
                        log_event(inc["id"], "1m quote window closed. Sent ranked list to manager.", "info")
                        await broadcast("update", {"incident_id": inc["id"]})

                # Step 10: 2m ship photo timeout -> drop & failover or retry
                for inc in conn.execute("SELECT * FROM incidents WHERE status='AWAITING_SHIP_PHOTO' AND vendor_selected_at IS NOT NULL").fetchall():
                    if (now - datetime.fromisoformat(inc["vendor_selected_at"])).total_seconds() < SHIP_PHOTO_SEC:
                        continue
                    cur = conn.execute("SELECT * FROM vendors WHERE id=?", (inc["selected_vendor_id"],)).fetchone()
                    queue = [o for o in ranked_outreach(conn, inc["id"]) if o["status"] == "REPLIED" and o["vendor_id"] != inc["selected_vendor_id"]]
                    if queue:
                        if cur:
                            conn.execute("UPDATE outreach SET status='DROPPED' WHERE incident_id=? AND vendor_id=?", (inc["id"], cur["id"]))
                            await safe_send(cur["phone"], f"Line Down #{inc['id']}: You are no longer in this process (dispatch photo not received in 2 mins).", inc["id"])
                        conn.commit()
                        log_event(inc["id"], f"Dropped {cur['name'] if cur else 'vendor'} (2m timeout). Promoting {queue[0]['vendor_name']}.", "alert")
                        await select_vendor(inc["id"], queue[0]["vendor_id"], "Auto-Queue Failover")
                    else:
                        conn.execute("UPDATE incidents SET vendor_selected_at=? WHERE id=?", (now.isoformat(), inc["id"]))
                        conn.commit()
                        if cur:
                            await safe_send(cur["phone"], f"Reminder #{inc['id']}: Queue is empty. Send dispatch photo within 2 mins to proceed.", inc["id"])
                        log_event(inc["id"], "Queue empty. Retrying selected vendor for 2 more mins.", "warning")
                        await broadcast("update", {"incident_id": inc["id"]})

                # Step 12: Shipped, no GPS movement/open for 2m -> feedback check
                for inc in conn.execute("SELECT * FROM incidents WHERE status='IN_TRANSIT' AND selected_vendor_id IS NOT NULL").fetchall():
                    if (now - datetime.fromisoformat(inc["last_location_update"] or inc["created_at"])).total_seconds() >= LOCATION_STALE_SEC:
                        v = conn.execute("SELECT * FROM vendors WHERE id=?", (inc["selected_vendor_id"],)).fetchone()
                        if v:
                            url = f"{os.getenv('PUBLIC_BASE_URL', 'http://localhost:8000').rstrip('/')}/track/{inc['tracking_token']}"
                            await safe_send(v["phone"], f"Feedback check — Line Down #{inc['id']}: No GPS movement in 2 mins. Share status & open: {url}", inc["id"])
                            conn.execute("UPDATE incidents SET last_location_update=?, location_nudge_count=location_nudge_count+1 WHERE id=?", (now.isoformat(), inc["id"]))
                            conn.commit()
                            log_event(inc["id"], f"Sent GPS feedback check to {v['name']}.", "alert")
                            await broadcast("update", {"incident_id": inc["id"]})
        except Exception as e:
            print(f"Watchdog loop error: {e}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    ensure_extra_columns()
    task = asyncio.create_task(watchdog_loop())
    yield
    task.cancel()


app = FastAPI(lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


STATUS_LABEL = {
    "AWAITING_VALIDATION": "waiting for details/confirmation",
    "WAITING_P1": "asked Priority 1 vendors",
    "WAITING_P2": "asked Priority 2 vendors",
    "COLLECTING_QUOTES": "collecting quotes",
    "MANAGER_APPROVAL": "waiting for your approval",
    "AWAITING_SHIP_PHOTO": "waiting for vendor dispatch photo",
    "IN_TRANSIT": "in transit",
    "READY_TO_CLOSE": "delivered/moving - ready to close",
}
FORMAT_RE = re.compile(r"\b(format|template|example|sample|how\s+(?:do|to|can|should)|guide|instructions?|what\s+(?:do|should|info|details))\b", re.I)
SOFT_OK_RE = re.compile(r"^\W*(ok(?:ay)?|k+|sure|fine|alright)\W*$", re.I)
NEED_WORDS_RE = re.compile(r"\b(need|require|want|urgent|line\s*down|spare|tool|part|breakdown|broken)\b", re.I)


def describe_incident(inc) -> str:
    part = inc["part_name"] or "details pending"
    qty = f" x{inc['quantity']}" if inc["quantity"] else ""
    return f"#{inc['id']} {part}{qty} - {STATUS_LABEL.get(inc['status'], inc['status'].replace('_', ' ').lower())}"


def save_details(inc_id: int, d: Details, now_iso: str, photo_path: str | None = None):
    sql = ("UPDATE incidents SET part_name=?, quantity=?, expected_part_code=?, budget_min=?, budget_max=?, "
           "deadline_minutes=?, validation_updated_at=?, validation_reminded=0")
    args = [d.part_name, d.quantity, d.part_code, d.budget_min, d.budget_max, d.deadline_minutes, now_iso]
    if photo_path:
        sql += ", photo_path=?"
        args.append(photo_path)
    sql += " WHERE id=? AND status='AWAITING_VALIDATION'"
    args.append(inc_id)
    with get_conn() as conn:
        conn.execute(sql, args)
        conn.commit()


def create_incident(manager: dict, chat_id: str, d: Details, photo_path: str | None, now_iso: str) -> int:
    with get_conn() as conn:
        cur = conn.execute(
            """INSERT INTO incidents (manager_id, manager_chat_id, part_name, quantity, expected_part_code,
                   budget_min, budget_max, deadline_minutes, photo_path, status, created_at, validation_updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'AWAITING_VALIDATION', ?, ?)""",
            (manager["id"], chat_id, d.part_name, d.quantity, d.part_code, d.budget_min, d.budget_max,
             d.deadline_minutes, photo_path, now_iso, now_iso),
        )
        conn.commit()
        return cur.lastrowid


async def handle_message(msg: dict):
    chat_id = normalize_chat_id(msg.get("chatId", ""))
    msg_type = msg.get("type") or "chat"
    text = (msg.get("caption") or msg.get("body") or "").strip()
    now_iso = utcnow().isoformat()

    with get_conn() as conn:
        vendor = conn.execute("SELECT * FROM vendors WHERE phone=? AND active=1", (chat_id,)).fetchone()
        manager = conn.execute("SELECT * FROM managers WHERE phone=? AND active=1", (chat_id,)).fetchone()
    if not vendor and not manager:
        log_event(None, f"Ignored unknown sender {chat_id}", "warning")
        return
    if vendor:  # DB role is authoritative (vendor wins if a number is somehow in both tables)
        await handle_vendor_message(msg, chat_id, text, msg_type, dict(vendor), now_iso)
    else:
        await handle_manager_message(msg, chat_id, text, msg_type, dict(manager), now_iso)


# ===================================================================== VENDOR

async def handle_vendor_message(msg, chat_id, text, msg_type, vendor, now_iso):
    vid, name = vendor["id"], vendor["name"]
    is_image = msg_type == "image"
    with get_conn() as conn:
        awaiting_ship = conn.execute(
            "SELECT * FROM incidents WHERE selected_vendor_id=? AND status='AWAITING_SHIP_PHOTO' ORDER BY id DESC LIMIT 1", (vid,)
        ).fetchone()
        open_rfqs = [dict(r) for r in conn.execute(
            """SELECT o.*, i.part_name AS i_part, i.quantity AS i_qty, i.deadline_minutes AS i_deadline,
                      i.budget_max AS i_budget_max, i.status AS inc_status
               FROM outreach o JOIN incidents i ON i.id = o.incident_id
               WHERE o.vendor_id=? AND o.status IN ('SENT','REPLIED')
                 AND i.status IN ('WAITING_P1','WAITING_P2','COLLECTING_QUOTES','MANAGER_APPROVAL')
               ORDER BY o.sent_at DESC""", (vid,)).fetchall()]
        taken = conn.execute(
            """SELECT o.incident_id FROM outreach o JOIN incidents i ON i.id=o.incident_id
               WHERE o.vendor_id=? AND o.status IN ('SENT','REPLIED')
                 AND i.status IN ('AWAITING_SHIP_PHOTO','IN_TRANSIT','READY_TO_CLOSE')
               ORDER BY o.sent_at DESC LIMIT 1""", (vid,)).fetchone()

    # ---- selected vendor: dispatch photo -> tracking link
    if awaiting_ship and is_image:
        p = save_image(msg, prefix="ship")
        tok = uuid.uuid4().hex[:10]
        url = f"{os.getenv('PUBLIC_BASE_URL', 'http://localhost:8000').rstrip('/')}/track/{tok}"
        with get_conn() as conn:
            conn.execute(
                "UPDATE incidents SET status='IN_TRANSIT', ship_photo_path=?, tracking_token=?, last_location_update=? WHERE id=?",
                (f"/uploads/{p.name}" if p else None, tok, now_iso, awaiting_ship["id"]),
            )
            conn.commit()
        await safe_send(chat_id, f"Dispatch photo confirmed! Open your live GPS tracking link now:\n{url}", awaiting_ship["id"])
        await safe_send(awaiting_ship["manager_chat_id"], f"{name} confirmed dispatch for #{awaiting_ship['id']}. Live GPS tracking started.", awaiting_ship["id"])
        log_event(awaiting_ship["id"], f"Dispatch photo received from {name}. GPS link sent.", "success")
        await broadcast("update", {"incident_id": awaiting_ship["id"]})
        return
    # ---- manager-only commands from a vendor
    if MANAGER_ONLY_RE.match(text):
        log_event(None, f"Blocked manager-like action from vendor {name}: '{text}'", "warning")
        await safe_send(chat_id, f"Hi {name}, you're registered as a vendor, not a manager, so I can't run approval or control commands from this number. If you're answering a request, reply 'YES <ETA> <price>' or 'NO'.")
        return

    if awaiting_ship and not is_image:
        await safe_send(chat_id, f"Line Down #{awaiting_ship['id']}: you're selected. Please send the dispatch/shipping PHOTO to get your live GPS link.", awaiting_ship["id"])
        return

    # ---- photos
    if is_image:
        if open_rfqs:
            await safe_send(chat_id, "Photo received, but I need your quote as TEXT: YES <ETA> <price> (e.g. 'YES 25 mins Rs 750') or NO.", open_rfqs[0]["incident_id"])
        else:
            log_event(None, f"Blocked image intake from vendor {name} (not a registered manager).", "warning")
            await safe_send(chat_id, f"Hi {name}, this account is registered as a vendor, not a plant manager, so I can't open a new Line Down request from here. Please ask your authorized plant manager to submit the photo.")
        return

    q = parse_vendor_quote(text)

    # ---- nothing open for this vendor
    if not open_rfqs:
        if taken and q.decision != "unclear":
            await safe_send(chat_id, f"Thanks {name}. Line Down #{taken['incident_id']} has already been assigned to another vendor, so no further action is needed.")
        elif q.decision != "unclear" and (q.eta_minutes is not None or q.price is not None or text.lower().startswith(("yes", "no"))):
            await safe_send(chat_id, f"Hi {name}, you have no open Line Down request right now (it may have been closed or assigned). I'll message you when the next one comes in.")
        else:
            result = await classify_with_groq("vendor", vendor, text, "chat", {"open_rfq": False, "awaiting_ship_photo": False})
            await safe_send(chat_id, result.get("natural_reply") or f"Hi {name}! There are no active Line Down requests for you right now.")
        return

    # ---- which request is the vendor answering?
    rfq = None
    if q.incident_id:
        rfq = next((r for r in open_rfqs if r["incident_id"] == q.incident_id), None)
        if not rfq:
            ids = ", ".join(f"#{r['incident_id']}" for r in open_rfqs)
            await safe_send(chat_id, f"Line Down #{q.incident_id} isn't open for you. Your open request(s): {ids}.")
            return
    rfq = rfq or open_rfqs[0]
    inc_id = rfq["incident_id"]
    multi = ""
    if len(open_rfqs) > 1 and not q.incident_id:
        ids = ", ".join(f"#{r['incident_id']}" for r in open_rfqs)
        multi = f"\n(You have {len(open_rfqs)} open requests: {ids}. I applied this to #{inc_id}; add '#<id>' to answer a specific one.)"

    # ---- decline
    if q.decision == "no":
        with get_conn() as conn:
            conn.execute("UPDATE outreach SET status='NO_REPLY', reply_text=?, replied_at=?, eta_minutes=NULL, price=NULL WHERE id=?", (text, now_iso, rfq["id"]))
            conn.commit()
        log_event(inc_id, f"{name} unavailable: '{text}'", "warning")
        await safe_send(chat_id, f"Noted, thanks {name}. We'll skip you for Line Down #{inc_id}." + multi, inc_id)
        await broadcast("update", {"incident_id": inc_id})
        return

    if q.decision == "unclear":
        await safe_send(chat_id, f"Line Down #{inc_id}: need '{rfq['i_part']}'. Please reply 'YES <ETA> <price>' (e.g. 'YES 25 mins Rs 750') or 'NO'." + multi, inc_id)
        return

    if q.eta_minutes is None:
        hint = " (I read that number as unclear - please include a unit, e.g. '25 mins' or 'Rs 750')" if q.ambiguous_number else ""
        await safe_send(chat_id, f"Thanks {name}! How many minutes do you need to dispatch/deliver for Line Down #{inc_id}?{hint} Example: 'YES 25 mins Rs 750'." + multi, inc_id)
        return

    # ---- record / revise quote
    rank_now = False
    with get_conn() as conn:
        conn.execute(
            "UPDATE outreach SET status='REPLIED', reply_text=?, eta_minutes=?, price=?, replied_at=? WHERE id=?",
            (text, q.eta_minutes, q.price, now_iso, rfq["id"]),
        )
        replied_cnt = conn.execute("SELECT COUNT(*) FROM outreach WHERE incident_id=? AND status='REPLIED'", (inc_id,)).fetchone()[0]
        st = rfq["inc_status"]
        if st in ("WAITING_P1", "WAITING_P2", "COLLECTING_QUOTES"):
            if replied_cnt >= 2:
                conn.execute("UPDATE incidents SET status='MANAGER_APPROVAL' WHERE id=? AND status IN ('WAITING_P1','WAITING_P2','COLLECTING_QUOTES')", (inc_id,))
                rank_now = True
            elif st != "COLLECTING_QUOTES":
                ends = (utcnow() + timedelta(seconds=QUOTE_WINDOW_SEC)).isoformat()
                conn.execute("UPDATE incidents SET status='COLLECTING_QUOTES', quote_window_ends_at=? WHERE id=? AND status IN ('WAITING_P1','WAITING_P2')", (ends, inc_id))
        elif st == "MANAGER_APPROVAL":
            rank_now = True   # late or revised quote -> refresh the manager's list
        conn.commit()
        if rank_now:
            await send_ranked_to_manager(conn, inc_id)

    notes = []
    if rfq["i_deadline"] and q.eta_minutes > rfq["i_deadline"]:
        notes.append(f"Note: the manager needs this within {fmt_duration(rfq['i_deadline'])}; your ETA is longer. It's recorded and flagged.")
    if q.price is not None and rfq["i_budget_max"] and q.price > rfq["i_budget_max"]:
        notes.append(f"Note: your price is above the manager's budget (up to {fmt_money(rfq['i_budget_max'])}). It's recorded and flagged.")
    if q.price is None:
        notes.append("Tip: include your price next time, e.g. 'YES 25 mins Rs 750'.")
    price_txt = f", {fmt_money(q.price)}" if q.price is not None else ""
    await safe_send(chat_id, f"Thanks {name}! Quote recorded for Line Down #{inc_id}: {q.eta_minutes} min{price_txt}. We'll message you if you're selected."
                    + ("\n" + "\n".join(notes) if notes else "") + multi, inc_id)
    log_event(inc_id, f"{name} quoted {q.eta_minutes}m" + (f", {fmt_money(q.price)}" if q.price is not None else "") + f" ('{text}').", "success")
    await broadcast("update", {"incident_id": inc_id})


# ===================================================================== MANAGER

async def handle_manager_message(msg, chat_id, text, msg_type, manager, now_iso):
    mid = manager["id"]
    with get_conn() as conn:
        pending = [dict(r) for r in conn.execute(
            "SELECT * FROM incidents WHERE manager_id=? AND status='AWAITING_VALIDATION' ORDER BY id DESC", (mid,)).fetchall()]
        active = [dict(r) for r in conn.execute(
            "SELECT * FROM incidents WHERE status NOT IN ('CLOSED','CANCELLED') ORDER BY id DESC LIMIT 10").fetchall()]

    if msg_type == "image":
        await manager_photo(msg, chat_id, text, manager, pending, now_iso)
        return

    cmd = parse_manager_command(text)
    if cmd and await run_manager_command(cmd, chat_id, manager, pending, active):
        return

    if pending:
        await manager_pending_reply(chat_id, text, manager, pending, now_iso)
        return

    await manager_free_text(chat_id, text, manager, active, now_iso)


async def manager_photo(msg, chat_id, text, manager, pending, now_iso):
    p = save_image(msg, prefix="req")
    photo = f"/uploads/{p.name}" if p else None
    tag, body = leading_incident_tag(text)
    force_new = bool(NEW_RE.match(body))
    body = NEW_RE.sub("", body, count=1)
    parsed = parse_details(body)

    target = None
    if not force_new:
        if tag:
            target = next((x for x in pending if x["id"] == tag), None)
        if not target and pending and not pending[0]["photo_path"]:
            target = pending[0]          # photo for the request that still has no photo

    if target:
        merged = merge_details(details_from_row(target), parsed)
        save_details(target["id"], merged, now_iso, photo)
        log_event(target["id"], f"Photo attached to #{target['id']} by {manager['name']}.", "info")
        await safe_send(chat_id, "Photo attached.\n\n" + build_prompt(target["id"], merged), target["id"])
        await broadcast("update", {"incident_id": target["id"]})
        return

    inc_id = create_incident(manager, chat_id, parsed, photo, now_iso)
    log_event(inc_id, f"Request #{inc_id} from {manager['name']} held for validation (photo).", "info")
    extra = ""
    if pending:
        ids = ", ".join(f"#{x['id']}" for x in pending)
        extra = f"\n\n(Still waiting for details on {ids}. Start a message with '#<id>' to update that one.)"
    await safe_send(chat_id, "Photo received.\n\n" + build_prompt(inc_id, parsed, first=True) + extra, inc_id)
    await broadcast("update", {"incident_id": inc_id})


async def run_manager_command(cmd, chat_id, manager, pending, active) -> bool:
    """Deterministic commands. Returns True if handled (False -> let the pending-details flow take it)."""
    name = manager["name"]
    kind, inc_id, opt = cmd
    by_id = {i["id"]: i for i in active}

    async def ask_which(candidates, verb):
        lines = "\n".join(describe_incident(i) for i in candidates[:6])
        await safe_send(chat_id, f"Which Line Down should I {verb}? Add the number, e.g. '{verb} {candidates[0]['id']}'.\n{lines}")

    if kind == "status":
        if inc_id:
            inc = by_id.get(inc_id)
            await safe_send(chat_id, describe_incident(inc) if inc else f"Line Down #{inc_id} isn't active (or doesn't exist).")
        elif not active:
            await safe_send(chat_id, f"Hi {name}. No active Line Down incidents right now. Send a photo or 'Part: ..., Qty: ...' to open one.")
        else:
            await safe_send(chat_id, "Active Line Downs:\n" + "\n".join(describe_incident(i) for i in active[:8]))
        return True

    if kind == "approve":
        cands = [i for i in active if i["status"] in OPEN_QUOTE_STATUSES]
        if inc_id:
            inc = by_id.get(inc_id)
            if not inc:
                await safe_send(chat_id, f"Line Down #{inc_id} isn't active.")
                return True
        elif len(cands) == 1:
            inc = cands[0]
        elif not cands:
            await safe_send(chat_id, "Nothing is waiting for approval right now.")
            return True
        else:
            await ask_which(cands, "approve")
            return True
        if inc["status"] not in OPEN_QUOTE_STATUSES:
            await safe_send(chat_id, f"Line Down #{inc['id']} is already {STATUS_LABEL.get(inc['status'], inc['status'])}; nothing to approve.", inc["id"])
            return True
        with get_conn() as conn:
            replied = [o for o in ranked_outreach(conn, inc["id"]) if o["status"] == "REPLIED"]
        if not replied or opt < 1 or opt > len(replied):
            msg = f"Pick a valid option (1-{len(replied)}) for #{inc['id']}." if replied else f"No vendor has quoted #{inc['id']} yet."
            await safe_send(chat_id, msg, inc["id"])
            return True
        await select_vendor(inc["id"], replied[opt - 1]["vendor_id"], name)
        return True

    if kind == "close":
        if inc_id:
            inc = by_id.get(inc_id)
            if not inc:
                await safe_send(chat_id, f"Line Down #{inc_id} isn't active.")
                return True
        else:
            cands = [i for i in active if i["status"] in ("IN_TRANSIT", "READY_TO_CLOSE")]
            if len(cands) == 1:
                inc = cands[0]
            elif not cands:
                if pending:
                    return False          # "done" while filling details = plain acknowledgement
                await safe_send(chat_id, "Nothing is dispatched/ready to close right now. Use 'status' to see active requests.")
                return True
            else:
                await ask_which(cands, "close")
                return True
        if inc["status"] == "AWAITING_VALIDATION":
            await close_incident(inc["id"], name, "CANCELLED")
        elif inc["status"] in OPEN_QUOTE_STATUSES or inc["status"] == "AWAITING_SHIP_PHOTO":
            await safe_send(chat_id, f"Line Down #{inc['id']} hasn't been dispatched yet. Use 'stop {inc['id']}' to cancel it instead.", inc["id"])
        else:
            await close_incident(inc["id"], name, "CLOSED")
        return True

    if kind == "stop":
        if inc_id:
            inc = by_id.get(inc_id)
            if not inc:
                await safe_send(chat_id, f"Line Down #{inc_id} isn't active.")
                return True
        elif pending:
            inc = pending[0]
        elif len(active) == 1:
            inc = active[0]
        elif not active:
            await safe_send(chat_id, "There's nothing active to stop.")
            return True
        else:
            await ask_which(active, "stop")
            return True
        await close_incident(inc["id"], name, "CANCELLED")
        return True

    if kind == "retry":
        cands = [i for i in active if i["status"] in ("WAITING_P1", "WAITING_P2", "COLLECTING_QUOTES")]
        inc = by_id.get(inc_id) if inc_id else (cands[0] if len(cands) == 1 else None)
        if not inc or inc["status"] not in ("WAITING_P1", "WAITING_P2", "COLLECTING_QUOTES"):
            if cands and not inc_id:
                await ask_which(cands, "retry")
            else:
                await safe_send(chat_id, "I can only retry a request that is still waiting for vendor quotes.")
            return True
        with get_conn() as conn:
            silent = conn.execute(
                "SELECT v.phone, o.priority_tier FROM outreach o JOIN vendors v ON v.id=o.vendor_id WHERE o.incident_id=? AND o.status='SENT'",
                (inc["id"],)).fetchall()
            conn.execute("UPDATE incidents SET no_response_notified=0, p2_sent_at=? WHERE id=? AND status='WAITING_P2'", (utcnow().isoformat(), inc["id"]))
            conn.commit()
        text = vendor_request_text(inc["id"], 1, inc["part_name"], inc["quantity"], _g(inc, "budget_min"), _g(inc, "budget_max"), _g(inc, "deadline_minutes"), reminder=True)
        for v in silent:
            await safe_send(v["phone"], text, inc["id"])
        await safe_send(chat_id, f"Pinged {len(silent)} silent vendor(s) again for #{inc['id']}." if silent else f"No silent vendors left for #{inc['id']}.", inc["id"])
        log_event(inc["id"], f"Manager retry: re-pinged {len(silent)} silent vendor(s).", "info")
        return True
    return False


async def manager_pending_reply(chat_id, text, manager, pending, now_iso):
    name = manager["name"]
    if NEW_RE.match(text):
        await manager_free_text(chat_id, text, manager, [], now_iso, force_new=True, pending=pending)
        return
    tag, body = leading_incident_tag(text)
    kind, id_ = classify_reply(text)
    wanted = tag or id_
    inc = next((p for p in pending if p["id"] == wanted), None) or pending[0]
    inc_id = inc["id"]
    d = details_from_row(inc)
    complete = not missing_fields(d)

    # ---- whole-message commands only (never a prefix like "Okay <details>")
    if kind == "cancel" or (kind == "no" and complete):
        await close_incident(inc_id, name, "CANCELLED")
        return
    if kind == "no":
        await safe_send(chat_id, f"Do you want to cancel Line Down #{inc_id}? Reply CANCEL to confirm, or send the missing details.\n\n" + build_prompt(inc_id, d, nudge=True), inc_id)
        return
    if kind == "confirm" or (kind == "ack" and complete and SOFT_OK_RE.match(text)):
        if complete:
            await start_validated_incident(inc_id, name)
        else:
            await safe_send(chat_id, "I can't alert vendors yet.\n\n" + build_prompt(inc_id, d), inc_id)
        return
    if kind == "ack":
        await safe_send(chat_id, build_prompt(inc_id, d, nudge=not complete) if not complete else build_prompt(inc_id, d), inc_id)
        return

    # ---- details / corrections
    new = parse_details(body, d)
    llm = None
    if not new.found_anything() and not new.unassigned_text and not FORMAT_RE.search(body):
        llm = await llm_interpret(name, body, d)
        if llm and llm["intent"] == "details" and llm["details"].found_anything():
            new = llm["details"]

    if new.unassigned_text and d.part_name:
        # A DIFFERENT part name arrived while one is already saved: never merge silently (wrong part to vendors!)
        await safe_send(
            chat_id,
            f"Line Down #{inc_id} is already saved for '{d.part_name}'. You sent a different part: '{new.unassigned_text}'.\n"
            f"- To CHANGE #{inc_id} to the new part, send: Part: {new.unassigned_text}\n"
            f"- To open a SEPARATE request, send: NEW: {new.unassigned_text}, qty <number>\n"
            f"- To drop #{inc_id}, send: CANCEL {inc_id}\n\n" + build_prompt(inc_id, d),
            inc_id,
        )
        return

    if new.found_anything():
        merged = merge_details(d, new)
        save_details(inc_id, merged, now_iso)
        log_event(inc_id, f"Details updated for #{inc_id} (part={merged.part_name}, qty={merged.quantity}, "
                          f"budget={merged.budget_min}-{merged.budget_max}, within={merged.deadline_minutes}m).", "info")
        await safe_send(chat_id, build_prompt(inc_id, merged), inc_id)
        await broadcast("update", {"incident_id": inc_id})
        return

    if llm and llm["intent"] == "question" and llm["reply"]:
        await safe_send(chat_id, llm["reply"] + "\n\n" + build_prompt(inc_id, d), inc_id)
        return

    if HELP_RE.search(body) or FORMAT_RE.search(body):
        have = ("\n\nSo far I have:\n" + "\n".join(summary_lines(d))) if summary_lines(d) else ""
        await safe_send(chat_id, template_message(intro=f"Sure! For Line Down #{inc_id}, send the details in this format (copy & fill):") + have, inc_id)
        return

    await safe_send(chat_id, "I couldn't find a part name or quantity in that message.\n\n" + build_prompt(inc_id, d), inc_id)


async def manager_free_text(chat_id, text, manager, active, now_iso, force_new=False, pending=()):
    name = manager["name"]
    body = NEW_RE.sub("", text, count=1)
    parsed = parse_details(body)
    explicit = bool(NEW_RE.match(text)) or parsed.quantity is not None or parsed.part_code is not None or bool(NEED_WORDS_RE.search(body))

    if parsed.part_name and explicit:
        inc_id = create_incident(manager, chat_id, parsed, None, now_iso)
        log_event(inc_id, f"Request #{inc_id} from {name} held for validation (text).", "info")
        extra = ""
        if pending:
            extra = f"\n\n(Still waiting for details on {', '.join('#' + str(x['id']) for x in pending)}. Start a message with '#<id>' to update that one.)"
        await safe_send(chat_id, build_prompt(inc_id, parsed, first=True) + extra, inc_id)
        await broadcast("update", {"incident_id": inc_id})
        return

    if force_new:
        await safe_send(chat_id, "To open a separate request I need at least the part name. " + template_message())
        return

    ctx = {"active_incidents": [{"id": i["id"], "status": i["status"], "part_name": i["part_name"]} for i in active[:5]],
           "awaiting_validation": False}
    result = await classify_with_groq("manager", manager, text, "chat", ctx)
    intent = result.get("intent", "general_chat")

    if intent == "manager_new_request":
        if parsed.part_name:
            inc_id = create_incident(manager, chat_id, parsed, None, now_iso)
            log_event(inc_id, f"Request #{inc_id} from {name} held for validation (text).", "info")
            await safe_send(chat_id, build_prompt(inc_id, parsed, first=True), inc_id)
            await broadcast("update", {"incident_id": inc_id})
        else:   # never create an empty incident for chit-chat
            await safe_send(chat_id, template_message())
        return

    mapped = {"manager_approve": "approve", "manager_close": "close", "manager_stop": "stop"}.get(intent)
    if mapped:
        if await run_manager_command((mapped, result.get("incident_id"), result.get("option_index") or 1), chat_id, manager, [], active):
            return

    if FORMAT_RE.search(body) or HELP_RE.search(body):
        await safe_send(chat_id, template_message())
        return
    summary = ("Active: " + "; ".join(describe_incident(i) for i in active[:4])) if active else "No active Line Down incidents right now."
    await safe_send(chat_id, result.get("natural_reply") or
                    f"Hi {name}. {summary}\n\nTo open a request send a photo, or 'Part: ..., Qty: ...'. "
                    "Commands: approve <id> <#> | close <id> | stop <id> | status | retry <id>")


# ===================================================================== WEBHOOK

async def handle_message_locked(msg: dict):
    """Serialise messages per chat so rapid-fire replies can't race each other (see 14:44-14:46 in your screenshot)."""
    chat_id = normalize_chat_id(msg.get("chatId", ""))
    lock = chat_locks.setdefault(chat_id, asyncio.Lock())
    async with lock:
        try:
            await handle_message(msg)
        except Exception as e:
            traceback.print_exc()
            log_event(None, f"handle_message crashed for {chat_id}: {e}", "alert")
            await safe_send(chat_id, "Sorry, something went wrong on my side. Please resend your last message.")


@app.post("/webhook")
async def webhook(req: Request, background: BackgroundTasks):
    payload = await req.json()
    if payload.get("event") != "message.received":
        return {"ok": True}
    key = payload.get("idempotencyKey")
    if key:
        if key in seen:
            return {"ok": True}
        seen[key] = 1
        while len(seen) > 5000:
            seen.popitem(last=False)
    msg = payload["data"]
    if msg.get("fromMe") or msg.get("isGroup") or msg.get("isStatusBroadcast"):
        return {"ok": True}
    background.add_task(handle_message_locked, msg)
    return {"ok": True}


@app.get("/api/stream")
async def stream():
    q = asyncio.Queue()
    subscribers.append(q)

    async def gen():
        try:
            while True:
                yield f"data: {await q.get()}\n\n"
        except asyncio.CancelledError:
            if q in subscribers:
                subscribers.remove(q)

    return StreamingResponse(gen(), media_type="text/event-stream")


@app.get("/api/dashboard")
async def get_dashboard():
    with get_conn() as conn:
        incs = [dict(r) for r in conn.execute("SELECT * FROM incidents ORDER BY id DESC LIMIT 15").fetchall()]
        for inc in incs:
            inc["outreach"] = ranked_outreach(conn, inc["id"])
        logs = [dict(r) for r in conn.execute("SELECT * FROM agent_logs ORDER BY id DESC LIMIT 40").fetchall()]
    return {"incidents": incs, "logs": logs}


@app.post("/api/incidents/{inc_id}/proceed")
async def proceed_route(inc_id: int):
    return await start_validated_incident(inc_id, "Dashboard")


@app.post("/api/incidents/{inc_id}/finalize/{vendor_id}")
async def finalize_route(inc_id: int, vendor_id: int):
    return await select_vendor(inc_id, vendor_id, "Dashboard")


@app.post("/api/incidents/{inc_id}/deliver")
async def deliver_route(inc_id: int):
    return await close_incident(inc_id, "Dashboard (Manager Agreed)", "CLOSED")


@app.post("/api/incidents/{inc_id}/stop")
async def stop_route(inc_id: int):
    return await close_incident(inc_id, "Dashboard (Stopped)", "CANCELLED")


@app.delete("/api/incidents/{inc_id}")
async def delete_incident(inc_id: int):
    with get_conn() as conn:
        conn.execute("DELETE FROM outreach WHERE incident_id = ?", (inc_id,))
        conn.execute("DELETE FROM agent_logs WHERE incident_id = ?", (inc_id,))
        cur = conn.execute("DELETE FROM incidents WHERE id = ?", (inc_id,))
        conn.commit()
    if cur.rowcount == 0:
        raise HTTPException(404, "Incident not found")
    await broadcast("update", {"entity": "incidents"})
    return {"ok": True}


class LocationPing(BaseModel):
    lat: float
    lng: float


@app.post("/api/track/{token}")
async def track_update(token: str, loc: LocationPing):
    now_iso = utcnow().isoformat()
    with get_conn() as conn:
        inc = conn.execute("SELECT * FROM incidents WHERE tracking_token=?", (token,)).fetchone()
        if not inc:
            raise HTTPException(404, "Invalid token")
        f_lat = inc["first_lat"] if inc["first_lat"] is not None else loc.lat
        f_lng = inc["first_lng"] if inc["first_lng"] is not None else loc.lng
        moved = inc["first_location_moved"] or (1 if haversine_m(f_lat, f_lng, loc.lat, loc.lng) >= MIN_MOVE_METERS else 0)
        new_status = "READY_TO_CLOSE" if (moved and inc["status"] == "IN_TRANSIT") else inc["status"]
        conn.execute(
            "UPDATE incidents SET first_lat=?, first_lng=?, last_lat=?, last_lng=?, first_location_moved=?, last_location_update=?, status=? WHERE id=?",
            (f_lat, f_lng, loc.lat, loc.lng, moved, now_iso, new_status, inc["id"]),
        )
        conn.commit()
    if moved and not inc["first_location_moved"]:
        log_event(inc["id"], "First real GPS movement detected! Ready for manager to close operation.", "success")
        await safe_send(inc["manager_chat_id"], f"Line Down #{inc['id']}: Dispatched & moving! Reply 'close {inc['id']}' to end operation & notify vendors.", inc["id"])
    await broadcast("update", {"incident_id": inc["id"]})
    return {"ok": True, "moved": bool(moved)}


@app.get("/track/{token}", response_class=HTMLResponse)
async def track_page(token: str):
    return f"""<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Live GPS Tracking</title></head>
<body style="font-family:system-ui;padding:24px;text-align:center"><h2>Live Delivery Tracking</h2>
<button onclick="send()" style="padding:12px 20px;background:#2563eb;color:#fff;border:0;border-radius:8px">Share Location</button>
<p id="s">Waiting...</p><script>
function send(){{navigator.geolocation.getCurrentPosition(async p=>{{
const r=await fetch('/api/track/{token}',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{lat:p.coords.latitude,lng:p.coords.longitude}})}});
document.getElementById('s').textContent=r.ok?'Sent at '+new Date().toLocaleTimeString():'Failed';}},e=>document.getElementById('s').textContent=e.message,{{enableHighAccuracy:true}});}}
send();setInterval(send,30000);</script></body></html>"""


class VendorPayload(BaseModel):
    id: int | None = None
    name: str
    phone: str
    category: str = "general"
    distance_km: float = 5.0
    tier: int = 1
    active: int = 1


@app.get("/api/vendors")
async def list_vendors():
    with get_conn() as conn:
        return {"vendors": [dict(r) for r in conn.execute("SELECT * FROM vendors ORDER BY tier ASC, distance_km ASC, name ASC").fetchall()]}


@app.post("/api/vendors")
async def upsert_vendor(v: VendorPayload):
    cid = normalize_chat_id(v.phone)
    with get_conn() as conn:
        if v.id is not None:
            conn.execute(
                "UPDATE vendors SET name=?, phone=?, category=?, distance_km=?, tier=?, active=? WHERE id=?",
                (v.name.strip(), cid, v.category.strip(), v.distance_km, v.tier, v.active, v.id),
            )
        else:
            conn.execute(
                "INSERT INTO vendors (name, phone, category, distance_km, tier, active) VALUES (?,?,?,?,?,?) "
                "ON CONFLICT(phone) DO UPDATE SET name=excluded.name, category=excluded.category, distance_km=excluded.distance_km, tier=excluded.tier, active=excluded.active",
                (v.name.strip(), cid, v.category.strip(), v.distance_km, v.tier, v.active),
            )
        conn.commit()
    await broadcast("update", {"entity": "vendors"})
    return {"ok": True, "phone": cid}


@app.post("/api/vendors/import")
async def import_vendors(file: UploadFile = File(...)):
    raw = (await file.read()).decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(raw))
    count = 0
    with get_conn() as conn:
        for row in reader:
            name = (row.get("name") or "").strip()
            phone = normalize_chat_id(row.get("phone") or "")
            if not name or not phone:
                continue
            conn.execute(
                "INSERT INTO vendors (name, phone, category, distance_km, tier, active) VALUES (?,?,?,?,?,?) "
                "ON CONFLICT(phone) DO UPDATE SET name=excluded.name, category=excluded.category, distance_km=excluded.distance_km, tier=excluded.tier, active=excluded.active",
                (
                    name,
                    phone,
                    (row.get("category") or "general").strip(),
                    float(row.get("distance_km") or 5.0),
                    int(row.get("tier") or 1),
                    int(row.get("active") if row.get("active") is not None else 1),
                ),
            )
            count += 1
        conn.commit()
    await broadcast("update", {"entity": "vendors"})
    return {"ok": True, "imported": count}


@app.patch("/api/vendors/{vendor_id}/toggle")
async def toggle_vendor(vendor_id: int):
    with get_conn() as conn:
        r = conn.execute("SELECT active FROM vendors WHERE id=?", (vendor_id,)).fetchone()
        if not r:
            raise HTTPException(404, "Vendor not found")
        nv = 0 if r["active"] else 1
        conn.execute("UPDATE vendors SET active=? WHERE id=?", (nv, vendor_id))
        conn.commit()
    await broadcast("update", {"entity": "vendors"})
    return {"ok": True, "active": nv}


@app.delete("/api/vendors/{vendor_id}")
async def delete_vendor(vendor_id: int):
    with get_conn() as conn:
        conn.execute("DELETE FROM outreach WHERE vendor_id = ?", (vendor_id,))
        cur = conn.execute("DELETE FROM vendors WHERE id = ?", (vendor_id,))
        conn.commit()
    if cur.rowcount == 0:
        raise HTTPException(404, "Vendor not found")
    await broadcast("update", {"entity": "vendors"})
    return {"ok": True}


class ManagerPayload(BaseModel):
    id: int | None = None
    name: str
    phone: str
    role: str = "shift_manager"
    assigned_line: str = ""
    active: int = 1


@app.get("/api/managers")
async def list_managers():
    with get_conn() as conn:
        return {"managers": [dict(r) for r in conn.execute("SELECT * FROM managers ORDER BY name ASC").fetchall()]}


@app.post("/api/managers")
async def upsert_manager(m: ManagerPayload):
    cid, now = normalize_chat_id(m.phone), utcnow().isoformat()
    with get_conn() as conn:
        if m.id is not None:
            conn.execute(
                "UPDATE managers SET name=?, phone=?, role=?, assigned_line=?, active=? WHERE id=?",
                (m.name.strip(), cid, m.role.strip(), m.assigned_line.strip(), m.active, m.id),
            )
        else:
            conn.execute(
                "INSERT INTO managers (name, phone, role, assigned_line, active, created_at) VALUES (?,?,?,?,?,?) "
                "ON CONFLICT(phone) DO UPDATE SET name=excluded.name, role=excluded.role, assigned_line=excluded.assigned_line, active=excluded.active",
                (m.name.strip(), cid, m.role.strip(), m.assigned_line.strip(), m.active, now),
            )
        conn.commit()
    await broadcast("update", {"entity": "managers"})
    return {"ok": True, "phone": cid}


@app.patch("/api/managers/{manager_id}/toggle")
async def toggle_manager(manager_id: int):
    with get_conn() as conn:
        r = conn.execute("SELECT active FROM managers WHERE id=?", (manager_id,)).fetchone()
        if not r:
            raise HTTPException(404, "Manager not found")
        nv = 0 if r["active"] else 1
        conn.execute("UPDATE managers SET active=? WHERE id=?", (nv, manager_id))
        conn.commit()
    await broadcast("update", {"entity": "managers"})
    return {"ok": True, "active": nv}


@app.delete("/api/managers/{manager_id}")
async def delete_manager(manager_id: int):
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM managers WHERE id = ?", (manager_id,))
        conn.commit()
    if cur.rowcount == 0:
        raise HTTPException(404, "Manager not found")
    await broadcast("update", {"entity": "managers"})
    return {"ok": True}
@app.get("/api/stream")
async def stream():
    q = asyncio.Queue()
    subscribers.append(q)

    async def gen():
        try:
            while True:
                try:
                    yield f"data: {await asyncio.wait_for(q.get(), 15)}\n\n"
                except asyncio.TimeoutError:
                    yield ": ping\n\n"
        except asyncio.CancelledError:
            if q in subscribers:
                subscribers.remove(q)

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
FRONTEND_DIR = Path("../frontend/dist")   # adjust to your build folder
if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")