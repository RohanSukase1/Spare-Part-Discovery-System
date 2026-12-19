# Intelligent Spare Part Discovery and Delivery Tracking System
## Agent Working
1. Authorized manager sends a spare part photo and quantity via WhatsApp; the agent checks sender role against the DB and Groq LLM, holding the request in `AWAITING_VALIDATION`.
2. After manager confirmation (`YES` or dashboard proceed), the agent moves to `INITIATED` and dispatches quick-reply options to Priority 1 (P1) nearby vendors (`WAITING_P1`, 2m timer).
3. If P1 vendors do not reply in time, the agent checks outreach history to avoid duplicates and escalates to Priority 2 (P2) backup vendors (`WAITING_P2`).
4. Replied vendors enter a 1m quote window (`COLLECTING_QUOTES`); the agent collects shipping ETAs and ranks responders by priority tier and lowest ETA (`MANAGER_APPROVAL`).
5. Once a vendor is finalized, the agent requests a dispatch photo proof (`AWAITING_SHIP_PHOTO`, 2m watchdog) before issuing a live GPS tracking link (`IN_TRANSIT`).
6. If the vendor ignores the link or fails to move `>30m` from start coordinates, the agent sends an automated follow-up nudge; verified movement sets `READY_TO_CLOSE`.
7. Manager closes the incident (`CLOSED`), notifying queued vendors, or cancels it (`CANCELLED`) at any active stage.
## Backend Architecture (`main.py` — FastAPI, port `8000`)
- **Core Stack**: FastAPI REST server, SQLite/relational DB storing `incidents`, `outreach`, `vendors`, `managers`, and `logs`, plus a Groq LLM role-check and message parser.
- **Realtime Layer**: Server-Sent Events (`GET /api/stream`) broadcasts state changes so connected dashboards sync automatically without manual polling.
- **Watchdog Timers**: Tracks P1/P2 escalation windows, 5m urgency nudges, 1m quote collection, 2m ship-photo deadline, and `>30m` GPS movement thresholds.
- **State Machine**: `AWAITING_VALIDATION` -> `WAITING_P1` -> `WAITING_P2` -> `COLLECTING_QUOTES` -> `MANAGER_APPROVAL` -> `AWAITING_SHIP_PHOTO` -> `IN_TRANSIT` -> `READY_TO_CLOSE` -> `CLOSED`.
- **Dashboard & Control API**:
  - `GET /api/dashboard` — returns active/past `incidents` (with outreach history) and event `logs`.
  - `POST /api/incidents/:incId/proceed` — validates request and starts P1 vendor outreach.
  - `POST /api/incidents/:incId/finalize/:vendorId` — selects winning vendor and starts ship-photo timer.
  - `POST /api/incidents/:incId/deliver` — closes incident and rejects remaining queued vendors.
  - `POST /api/incidents/:incId/stop` — cancels an active operation and stops outreach.
  - `DELETE /api/incidents/:incId` — permanently removes an incident, outreach rows, and logs.
- **Tracking API**:
  - `POST /api/track/:token` — ingests `{ lat, lng }` GPS pings and updates `first_location_moved`.
- **Directory API**:
  - `GET /api/vendors`, `POST /api/vendors`, `PATCH /api/vendors/:id/toggle`, `DELETE /api/vendors/:id`.
  - `POST /api/vendors/import` — bulk CSV vendor ingestion (`multipart/form-data`).
  - `GET /api/managers`, `POST /api/managers`, `PATCH /api/managers/:id/toggle`, `DELETE /api/managers/:id`.
## Frontend
Single-file React (`App.jsx`) with Tailwind CSS, `lucide-react`, and `recharts` providing an animated onboarding splash screen and real-time operations dashboard.
Supports live FastAPI mode (`LIVE_API_ENABLED = true` via Vite `/api` proxy) and standalone seed-data preview mode (`LIVE_API_ENABLED = false`).

<img width="1920" height="1080" alt="Screenshot (123)" src="https://github.com/user-attachments/assets/7868a905-a12a-47ba-8cfa-5848b27515c3" /><img width="720" height="1600" alt="Screenshot_2026-12-19-17-11-00-630_com whatsapp" src="https://github.com/user-attachments/assets/b59415d7-0f9d-4139-81ed-0338f0340972" />
<img width="720" height="1600" alt="Screenshot_2026-12-19-17-11-11-301_com whatsapp" src="https://github.com/user-attachments/assets/e87f353a-0f0a-41df-8302-184b090be9e2" />

<img width="1920" height="1080" alt="Screenshot (124)" src="https://github.com/user-attachments/assets/fb7db42e-458e-4dc5-bb1a-c5ef7d508936" />


