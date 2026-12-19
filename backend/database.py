import sqlite3
from datetime import datetime, timezone

DB_PATH = "linedown.db"

# Suffix used for seeded placeholder records so they can never route to real WhatsApp accounts.
DUMMY_SUFFIX = "@dummy.local"


def is_dummy_chat_id(chat_id: str | None) -> bool:
    if not chat_id:
        return True
    normalized = chat_id.strip().lower()
    return normalized.endswith(DUMMY_SUFFIX) or normalized.startswith("dummy_")


def get_conn():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str):
    existing = {
        row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()
    }
    if column not in existing:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def init_db():
    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS managers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT UNIQUE NOT NULL,        -- WhatsApp chatId (@c.us / @lid) or @dummy.local
            role TEXT DEFAULT 'shift_manager', -- shift_manager, maintenance_lead, plant_head
            assigned_line TEXT,                -- optional, e.g. 'Line 3'
            active INTEGER DEFAULT 1,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS incidents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            manager_id INTEGER,
            manager_chat_id TEXT NOT NULL,
            part_name TEXT,
            expected_part_code TEXT,
            photo_path TEXT,
            ship_photo_path TEXT,
            status TEXT DEFAULT 'INITIATED',
            selected_vendor_id INTEGER,
            pending_override_vendor_id INTEGER,
            confirmed_by TEXT,
            confirmed_at TEXT,
            tracking_token TEXT,
            first_lat REAL,
            first_lng REAL,
            last_lat REAL,
            last_lng REAL,
            first_location_moved INTEGER DEFAULT 0,
            last_location_update TEXT,
            p1_first_sent_at TEXT,
            p2_sent_at TEXT,
            urgency_resent INTEGER DEFAULT 0,
            quote_window_ends_at TEXT,
            vendor_selected_at TEXT,
            location_nudge_count INTEGER DEFAULT 0,
            closed_at TEXT,
            created_at TEXT NOT NULL,
            FOREIGN KEY(manager_id) REFERENCES managers(id)
        );

        CREATE TABLE IF NOT EXISTS vendors (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT UNIQUE NOT NULL,        -- WhatsApp chatId (@c.us / @lid) or @dummy.local
            category TEXT,
            distance_km REAL,
            tier INTEGER DEFAULT 1,            -- 1 = Priority 1, 2 = Priority 2
            active INTEGER DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS outreach (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            incident_id INTEGER NOT NULL,
            vendor_id INTEGER NOT NULL,
            wave INTEGER NOT NULL,
            priority_tier INTEGER DEFAULT 1,
            status TEXT DEFAULT 'SENT',        -- SENT, REPLIED, NO_REPLY, SELECTED, DROPPED, REJECTED
            reply_text TEXT,
            eta_minutes INTEGER,
            sent_at TEXT NOT NULL,
            replied_at TEXT,
            FOREIGN KEY(incident_id) REFERENCES incidents(id),
            FOREIGN KEY(vendor_id) REFERENCES vendors(id)
        );

        CREATE TABLE IF NOT EXISTS agent_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            incident_id INTEGER,
            message TEXT NOT NULL,
            level TEXT DEFAULT 'info',         -- info, warning, success, alert
            created_at TEXT NOT NULL
        );
        """)

        # Safe migrations for existing linedown.db files (preserves all existing rows)
        _ensure_column(conn, "vendors", "active", "INTEGER DEFAULT 1")
        _ensure_column(conn, "outreach", "priority_tier", "INTEGER DEFAULT 1")

        for col, defn in [
            ("manager_id", "INTEGER"),
            ("expected_part_code", "TEXT"),
            ("ship_photo_path", "TEXT"),
            ("pending_override_vendor_id", "INTEGER"),
            ("confirmed_by", "TEXT"),
            ("confirmed_at", "TEXT"),
            ("first_lat", "REAL"),
            ("first_lng", "REAL"),
            ("first_location_moved", "INTEGER DEFAULT 0"),
            ("p1_first_sent_at", "TEXT"),
            ("p2_sent_at", "TEXT"),
            ("urgency_resent", "INTEGER DEFAULT 0"),
            ("quote_window_ends_at", "TEXT"),
            ("vendor_selected_at", "TEXT"),
            ("location_nudge_count", "INTEGER DEFAULT 0"),
            ("closed_at", "TEXT"),
        ]:
            _ensure_column(conn, "incidents", col, defn)

        # Seed non-routable dummy vendors (edit real WhatsApp IDs from the web dashboard)
        if conn.execute("SELECT COUNT(*) FROM vendors").fetchone()[0] == 0:
            conn.executemany(
                """INSERT INTO vendors (name, phone, category, distance_km, tier, active)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                [
                    ("Dummy Vendor 1 (Mechanical)", f"dummy_vendor_1{DUMMY_SUFFIX}", "mechanical", 2.0, 1, 0),
                    ("Dummy Vendor 2 (Mechanical)", f"dummy_vendor_2{DUMMY_SUFFIX}", "mechanical", 4.5, 1, 0),
                    ("Dummy Vendor 3 (Backup)", f"dummy_vendor_3{DUMMY_SUFFIX}", "mechanical", 6.5, 2, 0),
                    ("Dummy Vendor 4 (Electrical)", f"dummy_vendor_4{DUMMY_SUFFIX}", "electrical", 8.0, 2, 0),
                ],
            )

        # Seed non-routable dummy managers (edit real WhatsApp IDs from the web dashboard)
        if conn.execute("SELECT COUNT(*) FROM managers").fetchone()[0] == 0:
            conn.executemany(
                """INSERT INTO managers (name, phone, role, assigned_line, active, created_at)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                [
                    ("Dummy Manager 1 (Shift A)", f"dummy_manager_1{DUMMY_SUFFIX}", "shift_manager", "Line 1", 0, now),
                    ("Dummy Manager 2 (Plant Head)", f"dummy_manager_2{DUMMY_SUFFIX}", "plant_head", "All Lines", 0, now),
                ],
            )

        conn.commit()


def log_event(incident_id: int | None, message: str, level: str = "info"):
    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO agent_logs (incident_id, message, level, created_at) VALUES (?, ?, ?, ?)",
            (incident_id, message, level, now),
        )
        conn.commit()