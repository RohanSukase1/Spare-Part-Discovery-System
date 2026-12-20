# Intelligent Spare Part Discovery and Delivery Tracking System

An AI-powered WhatsApp-integrated platform that automates spare part discovery, vendor coordination, quotation collection, and delivery tracking.

The AI Agent manages the procurement workflow, communicates with managers and vendors through WhatsApp, and keeps managers updated through a real-time operations dashboard.
## Check it out on web
https://spare-part-discovery-system11.vercel.app/
## Demo working video 
https://drive.google.com/file/d/1bWJPSPzuQsyH8zi2-U6bemMO5keVnbHB/view

## Tech Stack

| Component | Technology |
|---|---|
| AI Agent | Python, Groq LLM |
| Backend | FastAPI |
| WhatsApp Integration | OpenWA |
| Database | SQLite |
| Frontend | React.js, Vite |
| Styling | Tailwind CSS |
| Real-time Updates | Server-Sent Events (SSE) |
| Visualization | Recharts |
| Icons | Lucide React |

## AI Agent Workflow

### 1. Request Validation
- Receives spare part photos and quantity from managers through WhatsApp.
- Verifies manager authorization using the database.
- Uses Groq LLM for message interpretation.
- Waits for manager confirmation before initiating the request.

### 2. Vendor Outreach
- Contacts nearby vendors based on priority.
- Starts with P1 vendors and escalates to P2 backups if required.
- Uses response timers and outreach history to avoid duplicate messages.

### 3. Quote Collection
- Collects vendor responses, quotations, and delivery ETAs.
- Ranks available vendors based on priority and estimated delivery time.
- Submits options for manager approval.

### 4. Dispatch and Delivery Tracking
- Requests dispatch photo proof from the selected vendor.
- Shares a live GPS tracking link after verification.
- Monitors vendor movement and sends automated follow-up messages when required.

### 5. Incident Management
- Allows managers to approve, close, or cancel requests.
- Notifies remaining vendors when a requirement is fulfilled.
- Maintains incident history and operational logs.

## Agent State Management

The agent follows a structured state machine to manage each request, from initial validation to final delivery.

`AWAITING_VALIDATION` → `WAITING_P1` → `WAITING_P2` → `COLLECTING_QUOTES` → `MANAGER_APPROVAL` → `AWAITING_SHIP_PHOTO` → `IN_TRANSIT` → `READY_TO_CLOSE` → `CLOSED`

Additional state: `CANCELLED`

## Backend

Built with FastAPI (`main.py`), the backend handles agent orchestration, WhatsApp webhooks, authorization, vendor communication, incident management, GPS updates, and automated watchdog timers.

**Key API Endpoints**

| Endpoint | Purpose |
|---|---|
| `GET /api/dashboard` | Incident and activity data |
| `GET /api/stream` | Real-time dashboard events |
| `POST /api/incidents/:id/proceed` | Initiate vendor outreach |
| `POST /api/incidents/:id/finalize/:vendorId` | Select vendor |
| `POST /api/incidents/:id/deliver` | Close incident |
| `POST /api/incidents/:id/stop` | Cancel operation |
| `POST /api/track/:token` | GPS location updates |
| `/api/vendors` | Vendor management |
| `/api/managers` | Manager management |

## Operations Dashboard

A React-based dashboard provides managers with visibility and control over ongoing agent operations.

- Live incident and agent activity monitoring.
- Vendor outreach and quotation tracking.
- Vendor selection and dispatch management.
- GPS delivery tracking.
- Vendor and manager directory management.
- Incident history and operational logs.
- Real-time synchronization using SSE.

Supports both live backend integration and standalone preview mode with sample data.

## System Architecture

The system uses OpenWA to handle WhatsApp communication, while FastAPI manages incoming events and coordinates the AI Agent's operations. The agent uses Python and Groq LLM for message processing and manages vendor outreach, quotations, and delivery coordination.

SQLite maintains application data, including incidents, managers, vendors, outreach history, and logs. The React dashboard connects to FastAPI through REST APIs and SSE to provide real-time monitoring and manual control over the agent's activities.

## Key Highlights

- AI-assisted WhatsApp communication.
- Automated vendor discovery and prioritization.
- Intelligent quotation and ETA collection.
- Automated escalation and follow-ups.
- Dispatch photo verification.
- GPS-based delivery tracking.
- Manager-controlled decision making.
- Real-time operational monitoring.

## Objective

To simplify and automate spare part procurement by connecting managers, vendors, and delivery operations through an AI Agent and a centralized monitoring platform.

<img width="1920" height="1080" alt="Screenshot (123)" src="https://github.com/user-attachments/assets/7868a905-a12a-47ba-8cfa-5848b27515c3" /><img width="720" height="1600" alt="Screenshot_2026-12-19-17-11-00-630_com whatsapp" src="https://github.com/user-attachments/assets/b59415d7-0f9d-4139-81ed-0338f0340972" />
<img width="720" height="1600" alt="Screenshot_2026-12-19-17-11-11-301_com whatsapp" src="https://github.com/user-attachments/assets/e87f353a-0f0a-41df-8302-184b090be9e2" />

<img width="1920" height="1080" alt="Screenshot (124)" src="https://github.com/user-attachments/assets/fb7db42e-458e-4dc5-bb1a-c5ef7d508936" />


