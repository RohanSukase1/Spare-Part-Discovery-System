import re
from dataclasses import dataclass

VAGUE_PART_NAMES = {
    "part", "spare", "spare part", "tool", "item", "help",
    "urgent", "line down", "broken", "need part", "need help",
    "machine down", "issue", "problem", "this", "photo",
}


@dataclass
class ManagerCommand:
    action: str               # APPROVE | CONFIRM | PROCEED | CANCEL | REASK | ESCALATE | REJECT | STATUS | UNKNOWN
    incident_id: int | None
    option_index: int | None  # 1-based vendor choice


def parse_manager_command(text: str) -> ManagerCommand:
    clean = re.sub(r"\s+", " ", (text or "").strip().upper())

    # Pre-outreach validation replies: YES / PROCEED / GO AHEAD / START / NO / CANCEL
    m = re.match(r"^(YES|PROCEED|GO AHEAD|START|OK|OKAY)(?:\s+#?(\d+))?$", clean)
    if m:
        return ManagerCommand("PROCEED", int(m.group(2)) if m.group(2) else None, None)

    m = re.match(r"^(NO|CANCEL|ABORT)(?:\s+#?(\d+))?$", clean)
    if m:
        return ManagerCommand("CANCEL", int(m.group(2)) if m.group(2) else None, None)

    m = re.match(r"^(APPROVE|PICK|SELECT)\s+(?:#?(\d+)\s+)?(\d+)$", clean)
    if m:
        return ManagerCommand("APPROVE", int(m.group(2)) if m.group(2) else None, int(m.group(3)))

    m = re.match(r"^(CONFIRM|OVERRIDE)(?:\s+#?(\d+))?$", clean)
    if m:
        return ManagerCommand("CONFIRM", int(m.group(2)) if m.group(2) else None, None)

    m = re.match(r"^(REASK|ESCALATE|REJECT|STATUS)(?:\s+#?(\d+))?$", clean)
    if m:
        return ManagerCommand(m.group(1), int(m.group(2)) if m.group(2) else None, None)

    return ManagerCommand("UNKNOWN", None, None)


def validate_new_request(
    part_name: str | None,
    quantity: int | None,
    part_code: str | None = None,
) -> tuple[bool, list[str], str]:
    """
    Validates tool/part name and quantity BEFORE sending to Priority 1 vendors.
    Returns (is_valid, missing_fields, message_for_manager).
    """
    name_clean = (part_name or "").strip()
    missing: list[str] = []

    if len(name_clean) < 3 or name_clean.lower() in VAGUE_PART_NAMES:
        missing.append("part_name")

    if quantity is None or not isinstance(quantity, int) or quantity <= 0:
        missing.append("quantity")

    if missing:
        needed = " and ".join(
            "tool/part name" if f == "part_name" else "quantity" for f in missing
        )
        return (
            False,
            missing,
            f"Before I notify Priority 1 vendors, please provide the {needed}.\n"
            "Example: Bearing 6205-2RS, qty 2",
        )

    code_line = f"\n• Part Code: {part_code}" if part_code else ""
    summary = (
        "Please confirm these details before I alert Priority 1 vendors:\n"
        f"• Tool/Part: {name_clean}{code_line}\n"
        f"• Quantity: {quantity}\n"
        "Reply YES to proceed or NO to cancel."
    )
    return True, [], summary


def validate_manager_approval(
    conn,
    inc_id: int,
    chosen_outreach_row: dict,
    all_outreach: list[dict],
    force_override: bool = False,
):
    inc = conn.execute("SELECT * FROM incidents WHERE id = ?", (inc_id,)).fetchone()
    if not inc:
        return False, "Incident not found."
    if inc["status"] in ("IN_TRANSIT", "DELIVERED"):
        return False, f"Line Down #{inc_id} is already {inc['status']}. No changes made."
    if chosen_outreach_row["status"] != "REPLIED":
        return False, f"{chosen_outreach_row['vendor_name']} has not replied yet (status: {chosen_outreach_row['status']})."

    # Cross-check against lowest replied ETA
    replied_with_eta = [
        o for o in all_outreach
        if o["status"] == "REPLIED" and o["eta_minutes"] is not None
    ]
    if replied_with_eta and chosen_outreach_row["eta_minutes"] is not None and not force_override:
        fastest = min(replied_with_eta, key=lambda o: o["eta_minutes"])
        if chosen_outreach_row["eta_minutes"] > fastest["eta_minutes"]:
            conn.execute(
                "UPDATE incidents SET pending_override_vendor_id = ? WHERE id = ?",
                (chosen_outreach_row["vendor_id"], inc_id),
            )
            conn.commit()
            return (
                False,
                f"Override check: {fastest['vendor_name']} is faster ({fastest['eta_minutes']}m vs "
                f"{chosen_outreach_row['eta_minutes']}m). Reply 'CONFIRM #{inc_id}' to proceed with "
                f"{chosen_outreach_row['vendor_name']}, or pick the faster option."
            )

    return True, "OK"