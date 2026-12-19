import csv
import io
import json
import re
from pathlib import Path
from openpyxl import Workbook, load_workbook
from database import get_conn

COLUMNS = ["name", "phone", "category", "distance_km", "tier", "active"]

def normalize_chat_id(phone_or_jid: str, default_country_code: str = "91") -> str:
    raw = str(phone_or_jid).strip()
    if "@" in raw:
        return raw.lower()
    digits = re.sub(r"\D", "", raw)
    if digits.startswith("0"):
        digits = digits.lstrip("0")
    if len(digits) == 10:
        digits = f"{default_country_code}{digits}"
    return f"{digits}@c.us"

def parse_active(val) -> int:
    if isinstance(val, bool):
        return 1 if val else 0
    if val is None or str(val).strip() == "":
        return 1
    s = str(val).strip().lower()
    return 0 if s in {"0", "false", "no", "inactive", "paused", "off"} else 1

def upsert_vendor(
    name: str,
    phone: str,
    category: str = "general",
    distance_km: float = 5.0,
    tier: int = 1,
    active: int = 1,
    default_country_code: str = "91",
) -> str:
    chat_id = normalize_chat_id(phone, default_country_code)
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO vendors (name, phone, category, distance_km, tier, active)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(phone) DO UPDATE SET
                name = excluded.name,
                category = excluded.category,
                distance_km = excluded.distance_km,
                tier = excluded.tier,
                active = excluded.active
            """,
            (
                name.strip(),
                chat_id,
                (category or "general").strip().lower(),
                float(distance_km),
                int(tier),
                int(active),
            ),
        )
        conn.commit()
    return chat_id

def _rows_from_xlsx(path: Path) -> list[dict]:
    wb = load_workbook(filename=str(path), data_only=True)
    ws = wb.active
    rows_iter = ws.iter_rows(values_only=True)
    headers_raw = next(rows_iter, None)
    if not headers_raw:
        return []
    headers = [str(h or "").strip().lower().replace(" ", "_") for h in headers_raw]

    records = []
    for row_idx, values in enumerate(rows_iter, start=2):
        if not values or all(v is None or str(v).strip() == "" for v in values):
            continue
        rec = {headers[i]: values[i] for i in range(min(len(headers), len(values)))}
        rec["_row"] = row_idx
        records.append(rec)
    return records

def import_vendors_file(file_path: str, default_country_code: str = "91") -> dict:
    path = Path(file_path)
    suffix = path.suffix.lower()

    if suffix == ".xlsx":
        rows = _rows_from_xlsx(path)
    elif suffix == ".csv":
        with path.open(newline="", encoding="utf-8-sig") as f:
            rows = list(csv.DictReader(f))
    elif suffix == ".json":
        rows = json.loads(path.read_text(encoding="utf-8"))
    else:
        raise ValueError("Unsupported file type. Upload .xlsx, .csv, or .json")

    imported = 0
    errors = []
    for idx, r in enumerate(rows, start=2):
        row_num = r.get("_row", idx)
        name = str(r.get("name") or "").strip()
        phone = str(r.get("phone") or "").strip()
        if not name or not phone:
            errors.append({"row": row_num, "reason": "Missing name or phone"})
            continue
        try:
            upsert_vendor(
                name=name,
                phone=phone,
                category=str(r.get("category") or "general"),
                distance_km=float(r.get("distance_km") if r.get("distance_km") not in (None, "") else 5.0),
                tier=int(float(r.get("tier") if r.get("tier") not in (None, "") else 1)),
                active=parse_active(r.get("active")),
                default_country_code=default_country_code,
            )
            imported += 1
        except Exception as exc:
            errors.append({"row": row_num, "reason": str(exc)})

    return {"imported": imported, "errors": errors}

def export_vendors_xlsx() -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Vendors"
    ws.append(["name", "phone", "category", "distance_km", "tier", "active"])

    with get_conn() as conn:
        rows = conn.execute(
            "SELECT name, phone, category, distance_km, tier, active FROM vendors ORDER BY tier ASC, distance_km ASC"
        ).fetchall()

    for r in rows:
        clean_phone = r["phone"].replace("@c.us", "").replace("@lid", "")
        ws.append([r["name"], clean_phone, r["category"], r["distance_km"], r["tier"], r["active"]])

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
