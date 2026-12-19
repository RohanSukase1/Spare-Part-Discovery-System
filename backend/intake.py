"""
intake.py - Manager request intake for the LineDown spare-part agent.

Everything here is pure / side-effect free except `llm_interpret`, so it can be unit tested.

What it solves
--------------
* Free-form details ("Spare part name -Cutter 12 mm / Price range-500 to 1000 / Time limit - 30 minutes")
  are parsed deterministically: part, quantity, part code, budget range, time limit.
* "Okay" / "Okay <details>" is no longer mistaken for the YES confirmation.
* "12 mm", "6205-2RS", "M12x1.5" are never mistaken for a quantity.
* Questions ("can you give me a format?") get a template instead of the same canned error.
* An LLM is only a fallback, and its output is grounded against the manager's own text.
* Vendor replies (YES / NO / ETA / price / #incident) are parsed deterministically too.
"""
from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass, replace

import httpx
from dotenv import load_dotenv

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"

VAGUE_PARTS = {
    "part", "spare", "spare part", "spare parts", "tool", "tools", "item", "items", "help",
    "urgent", "line down", "broken", "need part", "need help", "machine down", "issue",
    "problem", "this", "photo", "image", "pic", "picture", "unspecified part (see photo)",
}

FILLER = {
    "ok", "okay", "k", "kk", "thanks", "thank", "you", "thx", "hi", "hello", "hey", "yes", "no",
    "sure", "fine", "alright", "noted", "please", "pls", "sir", "madam", "bhai", "boss", "team",
    "manager", "good", "morning", "afternoon", "evening", "hmm", "hmmm", "done", "cool", "great",
    "nice", "the", "a", "an", "is", "are", "it", "that", "this", "and", "then", "now", "also",
    "right", "correct", "urgent", "urgently", "asap", "immediately", "i", "we", "have", "got",
}

NUM_WORDS = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8,
    "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "fifteen": 15, "twenty": 20,
}
_NUMWORD_RE = "|".join(NUM_WORDS)


# --------------------------------------------------------------------------- data

@dataclass
class Details:
    part_name: str | None = None
    quantity: int | None = None
    part_code: str | None = None
    budget_min: float | None = None
    budget_max: float | None = None
    deadline_minutes: int | None = None
    urgent: bool = False
    unassigned_text: str | None = None   # parse-only hint, never stored

    def found_anything(self) -> bool:
        return any(v is not None for v in (
            self.part_name, self.quantity, self.part_code,
            self.budget_min, self.budget_max, self.deadline_minutes))


def details_from_row(row) -> Details:
    g = lambda k: (row[k] if k in row.keys() else None)
    return Details(
        part_name=g("part_name"), quantity=g("quantity"), part_code=g("expected_part_code"),
        budget_min=g("budget_min"), budget_max=g("budget_max"), deadline_minutes=g("deadline_minutes"),
    )


def merge_details(old: Details, new: Details) -> Details:
    """New non-empty values override old ones."""
    return Details(
        part_name=new.part_name or old.part_name,
        quantity=new.quantity if new.quantity is not None else old.quantity,
        part_code=new.part_code or old.part_code,
        budget_min=new.budget_min if new.budget_min is not None else old.budget_min,
        budget_max=new.budget_max if new.budget_max is not None else old.budget_max,
        deadline_minutes=new.deadline_minutes if new.deadline_minutes is not None else old.deadline_minutes,
        urgent=new.urgent or old.urgent,
        unassigned_text=new.unassigned_text,
    )


def missing_fields(d: Details) -> list[str]:
    miss = []
    if not d.part_name or d.part_name.strip().lower() in VAGUE_PARTS:
        miss.append("part_name")
    if d.quantity is None or d.quantity <= 0:
        miss.append("quantity")
    return miss


# --------------------------------------------------------------------------- formatting

def fmt_money(v: float) -> str:
    return f"\u20b9{int(v):,}" if float(v).is_integer() else f"\u20b9{v:,.2f}"


def fmt_budget(lo, hi) -> str | None:
    if lo is not None and hi is not None:
        return fmt_money(lo) if lo == hi else f"{fmt_money(lo)} \u2013 {fmt_money(hi)}"
    if hi is not None:
        return f"up to {fmt_money(hi)}"
    if lo is not None:
        return f"from {fmt_money(lo)}"
    return None


def fmt_duration(m: int | float | None) -> str | None:
    if m is None:
        return None
    m = int(round(m))
    if m < 60:
        return f"{m} min"
    h, mm = divmod(m, 60)
    return f"{h} hr" + (f" {mm} min" if mm else "")


def summary_lines(d: Details) -> list[str]:
    lines = []
    if d.part_name:
        lines.append(f"\u2022 Part/Tool: {d.part_name}")
    if d.part_code:
        lines.append(f"\u2022 Part code: {d.part_code}")
    if d.quantity:
        lines.append(f"\u2022 Quantity: {d.quantity}")
    b = fmt_budget(d.budget_min, d.budget_max)
    if b:
        lines.append(f"\u2022 Budget: {b}")
    t = fmt_duration(d.deadline_minutes)
    if t:
        lines.append(f"\u2022 Needed within: {t}")
    return lines


FORMAT_TEMPLATE = (
    "Part: <tool / spare part name>\n"
    "Qty: <how many>\n"
    "Budget: <optional, e.g. 500-1000>\n"
    "Time limit: <optional, e.g. 30 min>"
)
FORMAT_EXAMPLE = "Part: Bearing 6205-2RS\nQty: 2\nBudget: 500-1000\nTime limit: 30 min"


def template_message(inc_id: int | None = None, intro: str | None = None) -> str:
    head = intro or (f"Line Down #{inc_id} started. Please send these details (copy & fill):"
                     if inc_id else "To open a Line Down request, send these details (copy & fill):")
    return (f"{head}\n\n{FORMAT_TEMPLATE}\n\nExample:\n{FORMAT_EXAMPLE}\n\n"
            "Only Part and Qty are compulsory. A photo is optional.")


def build_prompt(inc_id: int, d: Details, *, first: bool = False, nudge: bool = False) -> str:
    miss = missing_fields(d)
    if miss:
        have = summary_lines(d)
        if first and not have:
            return template_message(inc_id)
        need = " and ".join("the part/tool name" if m == "part_name" else "the quantity (how many?)" for m in miss)
        if nudge:
            return f"Line Down #{inc_id} is still waiting for {need}. Reply with just that, or CANCEL."
        out = f"Line Down #{inc_id} saved. I still need {need}.\n"
        if have:
            out += "\nSo far I have:\n" + "\n".join(have) + "\n"
        if "quantity" in miss and "part_name" not in miss:
            out += "\nJust reply with a number, e.g. 2"
        elif "part_name" in miss and "quantity" not in miss:
            out += "\nJust reply with the part name, e.g. Bearing 6205-2RS"
        else:
            out += f"\nExample:\n{FORMAT_EXAMPLE}"
        return out + "\n(Reply CANCEL to drop this request.)"
    return (
        f"Please confirm Line Down #{inc_id} before I alert Priority 1 vendors:\n"
        + "\n".join(summary_lines(d))
        + "\n\nReply YES to proceed or NO to cancel.\n"
          "To change something, just send the new value (e.g. 'qty 3' or 'time limit 20 min')."
    )


def vendor_request_text(inc_id, tier, part_name, quantity, budget_min, budget_max, deadline, reminder=False) -> str:
    head = f"URGENT REMINDER - LINE DOWN #{inc_id}" if reminder else f"URGENT LINE DOWN #{inc_id} (P{tier})"
    lines = [head, f"Part/Tool: {part_name}"]
    if quantity:
        lines.append(f"Qty: {quantity}")
    b = fmt_budget(budget_min, budget_max)
    if b:
        lines.append(f"Budget: {b}")
    t = fmt_duration(deadline)
    if t:
        lines.append(f"Needed within: {t}")
    lines.append("")
    lines.append("Reply YES <ETA> <price>, e.g. 'YES 25 mins Rs 750', or NO if unavailable.")
    return "\n".join(lines)


# --------------------------------------------------------------------------- low level parsing

def _bare(text: str) -> str:
    t = re.sub(r"\s+", " ", (text or "").strip().lower())
    return re.sub(r"^[^\w#]+|[^\w#]+$", "", t)


def _to_int(tok: str) -> int | None:
    tok = tok.strip().lower()
    if tok.isdigit():
        return int(tok)
    return NUM_WORDS.get(tok)


_CUR = r"(?:\u20b9|(?<![A-Za-z0-9])(?:rs\.?|inr|rupees?)(?![A-Za-z]))"
_NUM = r"\d[\d,]*(?:\.\d+)?"


def _money(num: str, k: str | None) -> float:
    return float(num.replace(",", "")) * (1000 if k else 1)


_PRICE_CLAUSE = re.compile(
    rf"(?P<kw>\b(?:price|budget|cost|rate|amount)\s*(?:range)?\s*(?:is|of)?\s*[:=\-]?\s*)?"
    rf"(?P<pre>(?:under|upto|up\s*to|max(?:imum)?|below|less\s+than|not\s+more\s+than|above|minimum|"
    rf"at\s*least|more\s+than|around|about|approx\.?)\s*)?"
    rf"(?P<c1>{_CUR}\s*)?(?P<n1>{_NUM})\s*(?P<k1>k\b)?\s*"
    rf"(?:(?:to|-|\u2013|\u2014|and)\s*(?P<c2>{_CUR}\s*)?(?P<n2>{_NUM})\s*(?P<k2>k\b)?)?"
    rf"(?P<c3>\s*(?:/-|{_CUR}))?",
    re.I,
)
_MIN_WORDS = re.compile(r"above|minimum|at\s*least|more\s+than", re.I)


def _price_from_match(m: re.Match, *, bare_ok: bool):
    ctx = bool(m.group("kw") or m.group("c1") or m.group("c2") or m.group("c3"))
    if not (ctx or bare_ok):
        return None
    a = _money(m.group("n1"), m.group("k1"))
    if m.group("n2"):
        b = _money(m.group("n2"), m.group("k2"))
        return (min(a, b), max(a, b))
    if m.group("pre") and _MIN_WORDS.search(m.group("pre")):
        return (a, None)
    return (None, a)


def parse_price_value(value: str):
    """Value of an explicitly labelled price field: bare numbers allowed."""
    for m in _PRICE_CLAUSE.finditer(value or ""):
        r = _price_from_match(m, bare_ok=True)
        if r:
            return r
    return None


def extract_price_inline(text: str):
    """Free text: needs a price keyword or currency marker (so '6205-2RS' is never a price)."""
    for m in _PRICE_CLAUSE.finditer(text or ""):
        r = _price_from_match(m, bare_ok=False)
        if r:
            return r, m.span()
    return None


_DUR = r"\d+(?:\.\d+)?\s*(?:hours?|hrs?|h|minutes?|mins?|m)\b"
_TIME_KW = (r"(?:time\s*limit|time|deadline|needed?\s*(?:it\s*)?(?:in|within)|required?\s*(?:in|within)|"
            r"delivery\s*time|timeline|within|in|under|before|by|eta|max(?:imum)?)")
_TIME_RUN = re.compile(
    rf"(?:\b(?P<kw>{_TIME_KW})\s*[:=\-]?\s*(?:is\s*|of\s*)?)?(?P<run>{_DUR}(?:\s*(?:and|&|,)?\s*{_DUR})*)",
    re.I,
)
_TOKEN = re.compile(r"(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b", re.I)
_HALF_HOUR = re.compile(r"\b(?:half\s+an?\s+hour|half\s+hour)\b", re.I)
_ONE_HOUR = re.compile(r"\b(?:an|one|1)\s+hour\b", re.I)


def find_duration(text: str, allow_short: bool = False):
    """Returns (minutes, (start, end)) or None. Short units (m/h) need a keyword or allow_short."""
    text = text or ""
    for m in _TIME_RUN.finditer(text):
        toks = _TOKEN.findall(m.group("run"))
        if not toks:
            continue
        if not (m.group("kw") or allow_short) and any(u.lower() in ("h", "m") for _, u in toks):
            continue
        total = sum(float(n) * (60 if u.lower().startswith("h") else 1) for n, u in toks)
        return int(round(total)), m.span()
    m = _HALF_HOUR.search(text)
    if m:
        return 30, m.span()
    m = _ONE_HOUR.search(text)
    if m:
        return 60, m.span()
    return None


_QTY_PATTERNS = [
    re.compile(r"\b(?:qty|quantity|qnty|req(?:uired)?\s*qty|nos\.?\s*required|count)\s*[:=\-]?\s*(\d{1,5}|" + _NUMWORD_RE + r")\b", re.I),
    re.compile(r"\b(\d{1,5}|" + _NUMWORD_RE + r")\s*(?:pcs?|pieces?|nos\.?|numbers?|units?|sets?|pairs?|no's)\b", re.I),
    re.compile(r"(?<![\w.])(\d{1,5})\s*x(?![\w.])", re.I),
    re.compile(r"(?<![\w.])x\s*(\d{1,5})\b", re.I),
    re.compile(r"\b(?:need(?:ed)?|require[d]?|want(?:ed)?|send|bring|get|order)\s+(\d{1,5}|" + _NUMWORD_RE + r")\b(?!\s*(?:mm|cm|m\b|inch|in\b|\"|kg|g\b|v\b|volt|hp|kw|rpm|bar|mpa|amp|a\b|x))", re.I),
]
_BARE_QTY = re.compile(
    r"^\W*(?:just|only|total|need|want|qty|quantity|it'?s|its|make\s+it|change\s+(?:it\s+)?to)?\s*(\d{1,5}|" + _NUMWORD_RE + r")\s*(?:pcs?|pieces?|nos|units?|please|pls)?\W*$",
    re.I,
)
_CODE = re.compile(
    r"\b(?:part\s*(?:code|no\.?|number)|p/n|sku|model(?:\s*no\.?)?|item\s*code|drawing\s*no\.?)\s*[:=\-#]?\s*([A-Za-z0-9][A-Za-z0-9\-/.]{2,})",
    re.I,
)

_LABEL_LINE = re.compile(r"^\s*(?P<label>[A-Za-z][A-Za-z .']{0,30}?)\s*[:=\-\u2013\u2014]\s*(?P<val>.+?)\s*$")


def _label_to_field(label: str) -> str | None:
    l = re.sub(r"[^a-z ]", "", label.lower()).strip()
    if re.search(r"\b(part\s*(code|no|number)|sku|model|item\s*code|drawing)\b", l):
        return "code"
    if re.search(r"\b(qty|quantity|qnty|pcs|pieces|nos|units|count)\b", l):
        return "quantity"
    if re.search(r"\b(price|budget|cost|rate|amount)\b", l):
        return "price"
    if re.search(r"\b(time|deadline|eta|within|timeline|needed in|required in|urgency)\b", l):
        return "time"
    if re.search(r"\b(spare\s*part|part|tool|item|material|name|requirement)\b", l):
        return "part_name"
    return None


_LEAD = re.compile(r"^(?:(?:ok(?:ay)?|hi|hello|hey|please|pls|kindly|sir|sure|yes|also|and|so|then|actually|urgent(?:ly)?|asap)\b[\s,.:;!\-]*)+", re.I)
_NEED = re.compile(r"^(?:(?:we|i)\s+)?(?:(?:need|needs|require|required|want|wanted|looking\s+for|send|bring|get|order)\s+)(?:an?\s+|the\s+|some\s+)?", re.I)
_LABEL_PREFIX = re.compile(r"^(?:spare\s*part(?:\s*name)?|part\s*name|tool(?:\s*name)?)\s*[:=\-]?\s*", re.I)
_TRAIL_FILLER = re.compile(r"[\s,;:.\-]*\b(?:urgent(?:ly)?|asap|please|pls|immediately|now|thanks|thank\s+you)\b[\s,;:.!\-]*$", re.I)
_QUESTIONY = re.compile(
    r"\?|^(?:can|could|would|will|do|does|did|is|are|what|which|how|why|when|where|who|provide|give|tell|explain|share)\b|"
    r"\b(?:format|template|provide|details?\s+of|help\s+me|how\s+(?:do|to|can)|what\s+(?:do|should|info)|example|sample|guide|instructions?)\b",
    re.I,
)
HELP_RE = re.compile(r"\b(format|template|example|sample|how\s+(?:do|to|can|should)|what\s+(?:do|should|info|details)|which\s+details|help|guide|instructions?|explain)\b|\?", re.I)


def _clean_candidate(text: str) -> str:
    c = (text or "").strip()
    c = _LEAD.sub("", c)
    c = _NEED.sub("", c)
    c = _LABEL_PREFIX.sub("", c)
    c = _TRAIL_FILLER.sub("", c)
    return c.strip(" ,;:.-\u2013\u2014")


def _valid_part(c: str, labeled: bool) -> bool:
    if len(c) < 3 or not re.search(r"[A-Za-z]", c):
        return False
    low = c.lower()
    if low in VAGUE_PARTS or c.isdigit():
        return False
    words = re.findall(r"[A-Za-z0-9]+", low)
    if not words or all(w in FILLER for w in words):
        return False
    if len(words) > 12 or len(c) > 100:
        return False
    if not labeled and _QUESTIONY.search(c):
        return False
    return True


def _blank(work: str, span) -> str:
    return work[:span[0]] + " " + work[span[1]:]


def _parse_inline(line: str, out: Details, *, labeled_part: bool = False) -> str | None:
    """Pull qty/price/time/code out of a free-text line; return the leftover part-name candidate."""
    work = line
    if out.deadline_minutes is None:
        r = find_duration(work)
        if r:
            out.deadline_minutes = r[0]
            work = _blank(work, r[1])
    if out.budget_min is None and out.budget_max is None:
        r = extract_price_inline(work)
        if r:
            (out.budget_min, out.budget_max), span = r
            work = _blank(work, span)
    if out.part_code is None:
        m = _CODE.search(work)
        if m:
            out.part_code = m.group(1).strip(".,")
            work = _blank(work, m.span())
    if out.quantity is None:
        for pat in _QTY_PATTERNS:
            m = pat.search(work)
            if m:
                q = _to_int(m.group(1))
                if q and 0 < q <= 99999:
                    out.quantity = q
                    work = _blank(work, m.span())
                    break
    if re.search(r"\b(urgent(?:ly)?|asap|immediately|line\s*down|machine\s*down)\b", line, re.I):
        out.urgent = True
    cand = _clean_candidate(work)
    return cand if _valid_part(cand, labeled_part) else None


_CORRECTION = re.compile(r"^\s*(?:actually|correction|instead|change\s+(?:the\s+)?part(?:\s+to)?|wrong\s+part|not\s+that|sorry)\b[\s,:\-]*", re.I)


def parse_details(text: str, existing: Details | None = None) -> Details:
    """Returns ONLY what this message contains (merge with merge_details)."""
    existing = existing or Details()
    out = Details()
    raw = (text or "").replace("\r", "")

    labeled_part: str | None = None
    free_cands: list[str] = []

    for line in [l.strip() for l in raw.split("\n") if l.strip()]:
        m = _LABEL_LINE.match(line)
        field = _label_to_field(m.group("label")) if m else None
        if m and field:
            val = m.group("val")
            if field == "code":
                out.part_code = out.part_code or val.strip(" .,")
            elif field == "quantity":
                mm = re.search(r"\d{1,5}", val) or re.search(_NUMWORD_RE, val, re.I)
                q = _to_int(mm.group(0)) if mm else None
                if q and q > 0 and out.quantity is None:
                    out.quantity = q
            elif field == "price":
                r = parse_price_value(val)
                if r and out.budget_min is None and out.budget_max is None:
                    out.budget_min, out.budget_max = r
            elif field == "time":
                r = find_duration(val, allow_short=True)
                if r:
                    out.deadline_minutes = out.deadline_minutes or r[0]
                elif re.search(r"asap|immediate|urgent|now", val, re.I):
                    out.urgent = True
            else:  # part_name
                cand = _parse_inline(val, out, labeled_part=True)
                if cand and not labeled_part:
                    labeled_part = cand
            continue
        cand = _parse_inline(line, out)
        if cand:
            free_cands.append(cand)

    # bare "2" / "two pieces" answers a pending quantity question
    if out.quantity is None and existing.part_name and existing.quantity is None:
        m = _BARE_QTY.match(raw.strip())
        if m:
            q = _to_int(m.group(1))
            if q and q > 0:
                out.quantity = q

    if labeled_part:
        out.part_name = labeled_part
    elif free_cands:
        cand = free_cands[0]
        if not existing.part_name:
            out.part_name = cand
        else:
            m = _CORRECTION.match(raw)
            if m:
                out.part_name = _clean_candidate(_CORRECTION.sub("", cand)) or cand
            elif cand.lower() != existing.part_name.lower():
                out.unassigned_text = cand   # don't silently overwrite the saved part
    return out


# --------------------------------------------------------------------------- reply classification

_CONFIRM_TOK = {"yes", "y", "yeah", "yep", "yup", "ok", "okay", "proceed", "go", "ahead", "start", "confirm",
                "confirmed", "send", "it", "please", "pls", "sure", "do", "correct", "right", "fine", "alright",
                "and", "now", "with", "this", "that", "haan", "ha"}
_CONFIRM_STRONG = {"yes", "y", "yeah", "yep", "yup", "proceed", "go", "start", "confirm", "confirmed", "send", "correct", "haan", "ha"}
_CANCEL_TOK = {"cancel", "abort", "stop", "never", "mind", "nevermind", "drop", "it", "forget", "discard", "this",
               "request", "please", "pls", "the", "line", "down", "incident", "remove", "delete", "no", "not",
               "needed", "anymore", "now", "dont", "don't", "do", "need"}
_CANCEL_STRONG = {"cancel", "abort", "stop", "nevermind", "never", "drop", "forget", "discard", "remove", "delete"}
_ACK_TOK = {"ok", "okay", "k", "kk", "sure", "fine", "alright", "noted", "hmm", "hmmm", "thanks", "thank", "you",
            "thx", "hi", "hello", "hey", "good", "morning", "afternoon", "evening", "cool", "great", "got", "it",
            "done", "yes", "no", "right", "nice", "sir", "madam"}
_BARE_NO = {"no", "n", "nope", "nah", "nahi"}
_DONT_PROCEED = re.compile(r"^(?:please\s+)?(?:do\s*n'?t|do\s+not)\s+(?:proceed|send|start|go)\b", re.I)


def classify_reply(text: str) -> tuple[str, int | None]:
    """
    -> (kind, incident_id) with kind in: confirm | cancel | no | ack | other
    Only WHOLE-message commands count, so 'Okay\\nSpare part name -Cutter' is 'other' (details).
    """
    t = _bare(text)
    if not t:
        return "other", None
    inc_id = None
    m = re.match(r"^(.*?)\s*#?(\d+)$", t)
    if m and m.group(1) and not re.search(r"\d", m.group(1)):
        t, inc_id = m.group(1).strip(), int(m.group(2))
    m = re.match(r"^#(\d+)\s*(.*)$", t)
    if m and not inc_id:
        inc_id, t = int(m.group(1)), m.group(2).strip()
    toks = re.findall(r"[a-z']+", t)
    if not toks:
        return "other", inc_id
    if _DONT_PROCEED.match(t):
        return "cancel", inc_id
    if len(toks) == 1 and toks[0] in _BARE_NO:
        return "no", inc_id
    if all(w in _CONFIRM_TOK for w in toks) and any(w in _CONFIRM_STRONG for w in toks):
        return "confirm", inc_id
    if all(w in _CANCEL_TOK for w in toks) and any(w in _CANCEL_STRONG for w in toks):
        return "cancel", inc_id
    if all(w in _ACK_TOK for w in toks):
        return "ack", inc_id
    return "other", inc_id


def leading_incident_tag(text: str) -> tuple[int | None, str]:
    """'#3 qty 2' -> (3, 'qty 2')"""
    m = re.match(r"^\s*#(\d+)\s*[:,\-]?\s*(.*)$", text or "", re.S)
    return (int(m.group(1)), m.group(2)) if m else (None, text or "")


NEW_RE = re.compile(r"^\s*(?:new(?:\s+request)?|another(?:\s+one)?)\b\s*[:,\-]?\s*", re.I)


# --------------------------------------------------------------------------- manager commands

_APPROVE = re.compile(r"^(?:approve|pick|select|choose)\s+(?:(?:inc(?:ident)?\s*)?#?(\d+)\s+)?(?:option\s*|#)?(\d+)$", re.I)
_CLOSE = re.compile(r"^(?:close|done|delivered|finish(?:ed)?|complete(?:d)?)(?:\s+#?(\d+))?$", re.I)
_STOP = re.compile(r"^(?:stop|cancel|abort)(?:\s+#?(\d+))?$", re.I)
_STATUS = re.compile(r"^(?:status|list|active|incidents?|pending)(?:\s+#?(\d+))?$", re.I)
_RETRY = re.compile(r"^(?:retry|resend|remind|ping)(?:\s+#?(\d+))?$", re.I)


def parse_manager_command(text: str):
    """-> (cmd, incident_id, option_index) or None. cmd: approve|close|stop|status|retry"""
    t = _bare(text)
    m = _APPROVE.match(t)
    if m:
        return "approve", int(m.group(1)) if m.group(1) else None, int(m.group(2))
    for name, rx in (("close", _CLOSE), ("stop", _STOP), ("status", _STATUS), ("retry", _RETRY)):
        m = rx.match(t)
        if m:
            return name, int(m.group(1)) if m.group(1) else None, None
    return None


# --------------------------------------------------------------------------- vendor replies

@dataclass
class VendorQuote:
    decision: str                 # yes | no | unclear
    eta_minutes: int | None = None
    price: float | None = None
    incident_id: int | None = None
    ambiguous_number: bool = False


_V_START_YES = re.compile(r"^\W*(?:yes|yeah|yep|y|ok|okay|haan|ha|available|sure|have|ready|confirm(?:ed)?|can)\b", re.I)
_V_ANY_YES = re.compile(r"\b(?:yes|yeah|yep|okay|ok|available|have|ready|haan)\b", re.I)
_V_DECLINE = re.compile(
    r"^\W*(?:no|nope|nah|nahi|nai)\b(?!\s+(?:problem|issue|worries))|"
    r"\b(?:out\s+of\s+stock|not\s+available|unavailable|can'?t|cannot|can\s+not|don'?t\s+have|do\s+not\s+have|"
    r"not\s+possible|no\s+stock|not\s+in\s+stock|sorry)\b", re.I)


def parse_vendor_quote(text: str) -> VendorQuote:
    t = (text or "").strip()
    inc = None
    m = re.search(r"#\s*(\d+)|line\s*down\s*(\d+)", t, re.I)
    if m:
        inc = int(m.group(1) or m.group(2))
        t = _blank(t, m.span())

    price = None
    r = extract_price_inline(t)
    if r:
        (lo, hi), span = r
        price = hi if hi is not None else lo
        t = _blank(t, span)
    eta = None
    r = find_duration(t, allow_short=True)
    if r:
        eta, span = r
        t = _blank(t, span)

    ambiguous = False
    if eta is None:
        nums = re.findall(r"(?<![\w.])(\d{1,5})(?![\w.])", t)
        if len(nums) == 1:
            n = int(nums[0])
            if n <= 600:
                eta = n      # reply to "how many minutes?"
            else:
                ambiguous = True

    if _V_START_YES.match(text or ""):
        decision = "yes"
    elif _V_DECLINE.search(text or ""):
        decision = "no"
    elif eta is not None or price is not None or _V_ANY_YES.search(text or ""):
        decision = "yes"
    else:
        decision = "unclear"
    return VendorQuote(decision, eta, price, inc, ambiguous)


# --------------------------------------------------------------------------- LLM fallback (grounded)

def _groq_cfg() -> tuple[str, str]:
    load_dotenv(override=True)
    return os.getenv("GROQ_API_KEY", "").strip(), os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip()


def _json_loose(text: str) -> dict:
    c = re.sub(r"^```(?:json)?\s*|\s*```$", "", (text or "").strip())
    try:
        return json.loads(c)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", c, re.S)
        if m:
            return json.loads(m.group(0))
        raise


def _num_in_text(n, text: str) -> bool:
    if n is None:
        return False
    flat = (text or "").lower().replace(",", "")
    try:
        i = int(float(n))
    except (TypeError, ValueError):
        return False
    if str(i) in flat:
        return True
    if i % 1000 == 0 and f"{i // 1000}k" in flat:
        return True
    return any(NUM_WORDS.get(w) == i for w in re.findall(r"[a-z]+", flat))


def _part_grounded(part: str, text: str) -> bool:
    toks = [t for t in re.findall(r"[a-z0-9]+", part.lower()) if t not in FILLER]
    if not toks:
        return False
    low = (text or "").lower()
    return sum(1 for t in toks if t in low) / len(toks) >= 0.6


async def llm_interpret(manager_name: str, text: str, existing: Details) -> dict | None:
    """
    Only used when deterministic parsing found nothing. Returns
      {"intent": "details"|"question"|"other", "details": Details, "reply": str|None}
    Every extracted value is checked against the manager's own words (no hallucinated quantities).
    """
    api_key, model = _groq_cfg()
    if not api_key or not (text or "").strip():
        return None
    system = f"""You help registered manager {manager_name} fill a factory spare-part request.
Saved so far: part_name={existing.part_name!r}, quantity={existing.quantity!r}.
Read the manager's message and return ONLY JSON:
{{"intent": "details" | "question" | "other",
  "part_name": string|null, "quantity": integer|null, "part_code": string|null,
  "budget_min": number|null, "budget_max": number|null, "deadline_minutes": integer|null,
  "reply": string|null}}
Rules: never invent values; only copy what the message says. Quantity is a COUNT of items (not a size like 12 mm,
not a part number). intent="question" if they ask something (format, how it works, how long): put a short helpful
WhatsApp answer in reply (the request needs a part name and quantity; budget and time limit are optional).
Use "other" for chit-chat."""
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.post(
                GROQ_URL,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={"model": model,
                      "messages": [{"role": "system", "content": system}, {"role": "user", "content": text}],
                      "max_tokens": 800, "reasoning_effort": "low", "temperature": 0},
            )
            r.raise_for_status()
            data = _json_loose(r.json()["choices"][0]["message"].get("content", ""))
    except Exception as e:
        print(f"intake LLM fallback failed: {e}")
        return None

    d = Details()
    pn = (data.get("part_name") or "").strip()
    if pn and _valid_part(pn, True) and _part_grounded(pn, text):
        d.part_name = pn
    q = data.get("quantity")
    if isinstance(q, (int, float)) and 0 < int(q) <= 99999 and _num_in_text(q, text):
        d.quantity = int(q)
    code = (data.get("part_code") or "").strip()
    if code and code.lower() in text.lower():
        d.part_code = code
    for k in ("budget_min", "budget_max"):
        v = data.get(k)
        if isinstance(v, (int, float)) and v > 0 and _num_in_text(v, text):
            setattr(d, k, float(v))
    dm = data.get("deadline_minutes")
    if isinstance(dm, (int, float)) and 0 < dm <= 7 * 24 * 60:
        d.deadline_minutes = int(dm)
    intent = data.get("intent") if data.get("intent") in ("details", "question", "other") else "other"
    reply = data.get("reply") if isinstance(data.get("reply"), str) else None
    return {"intent": intent, "details": d, "reply": reply.strip() if reply else None}