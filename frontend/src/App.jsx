import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bot,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Filter,
  History,
  Layers,
  Maximize2,
  MessageSquare,
  Minimize2,
  Navigation,
  Package,
  Phone,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  Timer,
  Trash2,
  TrendingDown,
  Truck,
  Upload,
  User,
  Users,
  X,
  XCircle,
  ArrowRight,
  Database,
  Download,
  Inbox,
  LayoutDashboard,
  ListOrdered,
  MessageCircle,
  Pause,
  PlayCircle,
  Rocket,
  RotateCw,
  Send,
  Sparkles,
  UserPlus,
  Workflow,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

/**
 * ============================================================================
 * BACKEND CONFIGURATION & ROUTE ADAPTER
 * ----------------------------------------------------------------------------
 * Set LIVE_API_ENABLED = true when copied into your Vite/Node project
 * proxied to FastAPI (main.py on port 8000). Keep false in Canvas preview.
 * ============================================================================
 */
const LIVE_API_ENABLED = true;
const API_BASE = '';
const MANUAL_BASELINE_MIN = 90;

const ROUTES = {
  dashboard: '/api/dashboard',
  stream: '/api/stream',
  proceed: (incId) => `/api/incidents/${incId}/proceed`,
  finalize: (incId, vendorId) => `/api/incidents/${incId}/finalize/${vendorId}`,
  deliver: (incId) => `/api/incidents/${incId}/deliver`,
  stop: (incId) => `/api/incidents/${incId}/stop`,
  deleteIncident: (incId) => `/api/incidents/${incId}`,
  track: (token) => `/api/track/${token}`,
  vendors: '/api/vendors',
  vendorsImport: '/api/vendors/import',
  vendorToggle: (vendorId) => `/api/vendors/${vendorId}/toggle`,
  deleteVendor: (vendorId) => `/api/vendors/${vendorId}`,
  managers: '/api/managers',
  managerToggle: (managerId) => `/api/managers/${managerId}/toggle`,
  deleteManager: (managerId) => `/api/managers/${managerId}`,
};

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * ============================================================================
 * PREVIEW SEED DATA (Matches updated main.py + AWAITING_VALIDATION + quantity)
 * ============================================================================
 */
const INITIAL_VENDORS = [
  { id: 1, name: 'Dummy Vendor 1 (P1)', phone: 'dummy_vendor_1@dummy.local', category: 'mechanical', distance_km: 2.0, tier: 1, active: 1 },
  { id: 2, name: 'Dummy Vendor 2 (P1)', phone: 'dummy_vendor_2@dummy.local', category: 'mechanical', distance_km: 4.5, tier: 1, active: 1 },
  { id: 3, name: 'Dummy Vendor 3 (P2)', phone: 'dummy_vendor_3@dummy.local', category: 'mechanical', distance_km: 6.5, tier: 2, active: 1 },
  { id: 4, name: 'Dummy Vendor 4 (P2)', phone: 'dummy_vendor_4@dummy.local', category: 'electrical', distance_km: 8.0, tier: 2, active: 1 },
];

const INITIAL_MANAGERS = [
  { id: 1, name: 'Dummy Manager 1 (Shift A)', phone: 'dummy_manager_1@dummy.local', role: 'shift_manager', assigned_line: 'Line 1', active: 1 },
  { id: 2, name: 'Dummy Manager 2 (Plant Head)', phone: 'dummy_manager_2@dummy.local', role: 'plant_head', assigned_line: 'All Lines', active: 1 },
];

function createSeedState() {
  const now = Date.now();
  const minAgo = (m) => new Date(now - m * 60_000).toISOString();

  const incidents = [
    {
      id: 105,
      manager_id: 1,
      manager_chat_id: 'dummy_manager_1@dummy.local',
      part_name: 'Deep Groove Ball Bearing 6205-2RS',
      quantity: 2,
      photo_path: null,
      ship_photo_path: null,
      status: 'AWAITING_VALIDATION',
      selected_vendor_id: null,
      confirmed_by: null,
      confirmed_at: null,
      tracking_token: null,
      first_lat: null,
      first_lng: null,
      last_lat: null,
      last_lng: null,
      first_location_moved: 0,
      last_location_update: null,
      p1_first_sent_at: null,
      p2_sent_at: null,
      urgency_resent: 0,
      quote_window_ends_at: null,
      vendor_selected_at: null,
      location_nudge_count: 0,
      closed_at: null,
      created_at: minAgo(1.2),
      outreach: [],
    },
    {
      id: 104,
      manager_id: 1,
      manager_chat_id: 'dummy_manager_1@dummy.local',
      part_name: 'Servo Drive Cooling Fan 24V (Line 3)',
      quantity: 1,
      photo_path: null,
      ship_photo_path: null,
      status: 'MANAGER_APPROVAL',
      selected_vendor_id: null,
      confirmed_by: null,
      confirmed_at: null,
      tracking_token: null,
      first_lat: null,
      first_lng: null,
      last_lat: null,
      last_lng: null,
      first_location_moved: 0,
      last_location_update: null,
      p1_first_sent_at: minAgo(5.8),
      p2_sent_at: minAgo(3.8),
      urgency_resent: 1,
      quote_window_ends_at: minAgo(1.2),
      vendor_selected_at: null,
      location_nudge_count: 0,
      closed_at: null,
      created_at: minAgo(6.5),
      outreach: [
        { id: 41, incident_id: 104, vendor_id: 1, vendor_name: 'Dummy Vendor 1 (P1)', phone: 'dummy_vendor_1@dummy.local', distance_km: 2.0, wave: 1, priority_tier: 1, status: 'REPLIED', reply_text: 'YES 22 mins, ready at counter', eta_minutes: 22, sent_at: minAgo(5.8), replied_at: minAgo(4.1) },
        { id: 42, incident_id: 104, vendor_id: 2, vendor_name: 'Dummy Vendor 2 (P1)', phone: 'dummy_vendor_2@dummy.local', distance_km: 4.5, wave: 1, priority_tier: 1, status: 'REPLIED', reply_text: 'YES available, dispatch in 35 mins', eta_minutes: 35, sent_at: minAgo(5.8), replied_at: minAgo(2.9) },
        { id: 43, incident_id: 104, vendor_id: 3, vendor_name: 'Dummy Vendor 3 (P2)', phone: 'dummy_vendor_3@dummy.local', distance_km: 6.5, wave: 2, priority_tier: 2, status: 'REPLIED', reply_text: 'YES 28 mins backup stock', eta_minutes: 28, sent_at: minAgo(3.8), replied_at: minAgo(2.2) },
      ],
    },
    {
      id: 103,
      manager_id: 1,
      manager_chat_id: 'dummy_manager_1@dummy.local',
      part_name: 'Proximity Sensor M12 NPN (Conveyor B)',
      quantity: 3,
      photo_path: null,
      ship_photo_path: '/ship_sample.jpg',
      status: 'READY_TO_CLOSE',
      selected_vendor_id: 4,
      confirmed_by: 'Dummy Manager 1 (Shift A)',
      confirmed_at: minAgo(19.0),
      tracking_token: 'a9f3c2e1b4',
      first_lat: 18.5204,
      first_lng: 73.8567,
      last_lat: 18.5246,
      last_lng: 73.8612,
      first_location_moved: 1,
      last_location_update: minAgo(0.8),
      p1_first_sent_at: minAgo(26.5),
      p2_sent_at: minAgo(24.5),
      urgency_resent: 1,
      quote_window_ends_at: minAgo(21.0),
      vendor_selected_at: minAgo(19.0),
      location_nudge_count: 0,
      closed_at: null,
      created_at: minAgo(27),
      outreach: [
        { id: 31, incident_id: 103, vendor_id: 1, vendor_name: 'Dummy Vendor 1 (P1)', phone: 'dummy_vendor_1@dummy.local', distance_km: 2.0, wave: 1, priority_tier: 1, status: 'NO_REPLY', reply_text: null, eta_minutes: null, sent_at: minAgo(26.5), replied_at: null },
        { id: 32, incident_id: 103, vendor_id: 4, vendor_name: 'Dummy Vendor 4 (P2)', phone: 'dummy_vendor_4@dummy.local', distance_km: 8.0, wave: 2, priority_tier: 2, status: 'SELECTED', reply_text: 'In stock, ETA 18 mins', eta_minutes: 18, sent_at: minAgo(24.5), replied_at: minAgo(22.1) },
      ],
    },
    {
      id: 102,
      manager_id: 2,
      manager_chat_id: 'dummy_manager_2@dummy.local',
      part_name: 'Pneumatic Cylinder Seal Kit 50mm',
      quantity: 2,
      photo_path: null,
      ship_photo_path: '/ship_sample.jpg',
      status: 'CLOSED',
      selected_vendor_id: 1,
      confirmed_by: 'Dummy Manager 2 (Plant Head)',
      confirmed_at: minAgo(135),
      tracking_token: 'd41e9a02c7',
      first_lat: 18.5204,
      first_lng: 73.8567,
      last_lat: 18.5311,
      last_lng: 73.8701,
      first_location_moved: 1,
      last_location_update: minAgo(105),
      p1_first_sent_at: minAgo(144),
      p2_sent_at: null,
      urgency_resent: 0,
      quote_window_ends_at: minAgo(139),
      vendor_selected_at: minAgo(135),
      location_nudge_count: 0,
      closed_at: minAgo(112),
      created_at: minAgo(145),
      outreach: [
        { id: 21, incident_id: 102, vendor_id: 1, vendor_name: 'Dummy Vendor 1 (P1)', phone: 'dummy_vendor_1@dummy.local', distance_km: 2.0, wave: 1, priority_tier: 1, status: 'SELECTED', reply_text: 'YES 24 mins', eta_minutes: 24, sent_at: minAgo(144), replied_at: minAgo(142.2) },
      ],
    },
    {
      id: 101,
      manager_id: 1,
      manager_chat_id: 'dummy_manager_1@dummy.local',
      part_name: 'V-Belt B-52 (Compressor Drive)',
      quantity: 4,
      photo_path: null,
      ship_photo_path: '/ship_sample.jpg',
      status: 'CLOSED',
      selected_vendor_id: 2,
      confirmed_by: 'Dummy Manager 1 (Shift A)',
      confirmed_at: minAgo(288),
      tracking_token: 'f7b12c88e0',
      first_lat: 18.5204,
      first_lng: 73.8567,
      last_lat: 18.529,
      last_lng: 73.8685,
      first_location_moved: 1,
      last_location_update: minAgo(255),
      p1_first_sent_at: minAgo(298),
      p2_sent_at: null,
      urgency_resent: 0,
      quote_window_ends_at: minAgo(292),
      vendor_selected_at: minAgo(288),
      location_nudge_count: 1,
      closed_at: minAgo(258),
      created_at: minAgo(299),
      outreach: [
        { id: 11, incident_id: 101, vendor_id: 2, vendor_name: 'Dummy Vendor 2 (P1)', phone: 'dummy_vendor_2@dummy.local', distance_km: 4.5, wave: 1, priority_tier: 1, status: 'SELECTED', reply_text: 'YES 30 mins', eta_minutes: 30, sent_at: minAgo(298), replied_at: minAgo(295.4) },
      ],
    },
  ];

  const logs = [
    { id: 8, incident_id: 105, message: 'Request #105 held in AWAITING_VALIDATION (part="Deep Groove Ball Bearing 6205-2RS", qty=2). Waiting for manager YES.', level: 'info', created_at: minAgo(1.2) },
    { id: 7, incident_id: 104, message: 'Blocked manager-like command from Dummy Vendor 2 (P1) via Groq role check.', level: 'warning', created_at: minAgo(1.5) },
    { id: 6, incident_id: 104, message: '1m quote window closed. Ranked 3 responders by priority & lowest ETA; sent list to manager.', level: 'info', created_at: minAgo(1.2) },
    { id: 5, incident_id: 104, message: 'Dummy Vendor 1 (P1) quoted 22m ("YES 22 mins, ready at counter").', level: 'success', created_at: minAgo(4.1) },
    { id: 4, incident_id: 103, message: 'First real GPS movement detected (>30m)! Ready for manager to close operation.', level: 'success', created_at: minAgo(0.8) },
    { id: 3, incident_id: 103, message: 'Dispatch photo received from Dummy Vendor 4 (P2). Live GPS link sent.', level: 'success', created_at: minAgo(16.0) },
    { id: 2, incident_id: 102, message: 'Operation #102 completed & closed by Dummy Manager 2 (Plant Head) (33m total).', level: 'success', created_at: minAgo(112) },
    { id: 1, incident_id: 101, message: 'Operation #101 completed & closed by Dummy Manager 1 (Shift A) (41m total).', level: 'success', created_at: minAgo(258) },
  ];

  return { incidents, vendors: INITIAL_VENDORS, managers: INITIAL_MANAGERS, logs };
}

/**
 * ============================================================================
 * STATUS MAPS & HELPERS
 * ============================================================================
 */
const STATUS_META = {
  AWAITING_VALIDATION: { label: 'Awaiting Confirm', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  INITIATED: { label: 'Initiated', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  PENDING_INFO: { label: 'Pending Info', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  WAITING_P1: { label: 'P1 Outreach (2m)', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  WAITING_VENDORS: { label: 'P1 Outreach', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  WAITING_P2: { label: 'P2 Escalated', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  ESCALATED_WAVE_2: { label: 'P2 Escalated', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  COLLECTING_QUOTES: { label: 'Quote Window (1m)', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  MANAGER_APPROVAL: { label: 'Manager Review', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  AWAITING_SHIP_PHOTO: { label: 'Awaiting Photo (2m)', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  IN_TRANSIT: { label: 'In Transit', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  READY_TO_CLOSE: { label: 'Ready to Close', badge: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  CLOSED: { label: 'Closed', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  DELIVERED: { label: 'Closed', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  CANCELLED: { label: 'Stopped', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const OUTREACH_BADGE = {
  SENT: 'bg-amber-50 text-amber-700 border-amber-200',
  WAITING_ETA: 'bg-amber-50 text-amber-700 border-amber-200',
  REPLIED: 'bg-blue-50 text-blue-700 border-blue-200',
  NO_REPLY: 'bg-rose-50 text-rose-700 border-rose-200',
  DROPPED: 'bg-rose-50 text-rose-700 border-rose-200',
  SELECTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-slate-50 text-slate-500 border-slate-200',
};

const LOG_META = {
  info: { dot: 'bg-slate-400', text: 'text-slate-700' },
  warning: { dot: 'bg-amber-500', text: 'text-amber-800' },
  success: { dot: 'bg-emerald-500', text: 'text-emerald-800' },
  alert: { dot: 'bg-rose-500', text: 'text-rose-800' },
};

const isTerminalStatus = (status) => ['CLOSED', 'DELIVERED', 'CANCELLED'].includes(status);

function formatClock(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatDuration(ms) {
  if (!ms || ms < 0) return '0m 00s';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s).padStart(2, '0')}s`;
}

function formatRelative(iso, nowMs) {
  if (!iso) return 'Never';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const m = Math.floor(diffSec / 60);
  return m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ${m % 60}m ago`;
}

function normalizePhone(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.includes('@')) return trimmed;
  return `${trimmed.replace(/[^0-9]/g, '')}@c.us`;
}

function getAgentTrackSteps(inc) {
  if (!inc) return [];
  const s = inc.status;
  const reachedP2 = Boolean(inc.p2_sent_at) || ['WAITING_P2', 'ESCALATED_WAVE_2'].includes(s);
  const rankIdx = {
    AWAITING_VALIDATION: 1,
    PENDING_INFO: 1,
    INITIATED: 1,
    WAITING_P1: 2,
    WAITING_VENDORS: 2,
    WAITING_P2: 3,
    ESCALATED_WAVE_2: 3,
    COLLECTING_QUOTES: 4,
    MANAGER_APPROVAL: 5,
    AWAITING_SHIP_PHOTO: 6,
    IN_TRANSIT: 7,
    READY_TO_CLOSE: 8,
    CLOSED: 8,
    DELIVERED: 8,
    CANCELLED: -1,
  }[s] ?? 0;

  const stateAt = (stepIdx, skipWhenFalse = false, flag = true) => {
    if (s === 'CANCELLED') return 'stopped';
    if (skipWhenFalse && !flag && rankIdx > stepIdx) return 'skipped';
    if (rankIdx > stepIdx || s === 'CLOSED' || s === 'DELIVERED') return 'done';
    if (rankIdx === stepIdx) return 'active';
    return 'pending';
  };

  return [
    { key: 'verify', label: 'Role Check', sub: 'DB + Groq', state: rankIdx >= 1 || s === 'CANCELLED' ? 'done' : 'active', time: formatClock(inc.created_at) },
    { key: 'validate', label: 'Validate Req', sub: 'Part + Qty', state: stateAt(1), time: inc.quantity ? `Qty ${inc.quantity}` : 'Missing' },
    { key: 'p1', label: 'P1 Dispatch', sub: '2m timer', state: stateAt(2), time: formatClock(inc.p1_first_sent_at) },
    { key: 'p2', label: 'P2 Escalate', sub: 'Backup wave', state: stateAt(3, true, reachedP2), time: reachedP2 ? formatClock(inc.p2_sent_at) : (rankIdx > 3 ? 'Skipped' : '—') },
    { key: 'window', label: 'Quote Window', sub: '1m collect', state: stateAt(4), time: inc.urgency_resent ? '5m nudged' : '—' },
    { key: 'rank', label: 'Rank & Alert', sub: 'Tier + ETA', state: stateAt(5), time: formatClock(inc.quote_window_ends_at) },
    { key: 'photo', label: 'Ship Photo', sub: '2m watchdog', state: stateAt(6), time: formatClock(inc.vendor_selected_at) },
    { key: 'gps', label: 'GPS & Nudge', sub: 'Live link', state: stateAt(7), time: inc.first_location_moved ? 'Moved >30m' : (inc.location_nudge_count ? `${inc.location_nudge_count} nudged` : '—') },
  ];
}

function getManagerTrackSteps(inc) {
  if (!inc) return [];
  const s = inc.status;
  const validated = !['AWAITING_VALIDATION', 'PENDING_INFO'].includes(s) && s !== 'CANCELLED';
  const approved = Boolean(inc.selected_vendor_id);
  const moved = Boolean(inc.first_location_moved);
  const closed = ['CLOSED', 'DELIVERED'].includes(s);
  const cancelled = s === 'CANCELLED';

  return [
    { key: 'req', label: 'Request Sent', sub: 'Part photo', state: 'done', time: formatClock(inc.created_at) },
    {
      key: 'confirm_req',
      label: 'Confirm Part',
      sub: 'Name + Qty',
      state: cancelled ? 'stopped' : validated ? 'done' : 'active',
      time: validated ? `Qty ${inc.quantity ?? '—'}` : 'Reply YES',
    },
    {
      key: 'review',
      label: 'Review Quotes',
      sub: 'Ranked list',
      state: cancelled ? 'stopped' : approved ? 'done' : s === 'MANAGER_APPROVAL' ? 'active' : 'pending',
      time: s === 'MANAGER_APPROVAL' ? 'Action needed' : approved ? 'Reviewed' : '—',
    },
    {
      key: 'approve',
      label: 'Approve Vendor',
      sub: 'Send quote',
      state: cancelled ? 'stopped' : approved ? 'done' : 'pending',
      time: formatClock(inc.confirmed_at),
    },
    {
      key: 'verify_move',
      label: 'Verify Move',
      sub: 'Photo + GPS',
      state: cancelled ? 'stopped' : closed || moved ? 'done' : ['AWAITING_SHIP_PHOTO', 'IN_TRANSIT'].includes(s) ? 'active' : 'pending',
      time: moved ? 'Verified' : '—',
    },
    {
      key: 'close',
      label: 'End Operation',
      sub: 'Notify queue',
      state: cancelled ? 'stopped' : closed ? 'done' : s === 'READY_TO_CLOSE' ? 'active' : 'pending',
      time: formatClock(inc.closed_at),
    },
  ];
}

/**
 * ============================================================================
 * REUSABLE UI COMPONENTS
 * ============================================================================
 */
function StatusBadge({ status, map = STATUS_META }) {
  const meta = map[status] || { label: status, badge: 'bg-slate-100 text-slate-700 border-slate-200' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${meta.badge}`}>
      {meta.label || status}
    </span>
  );
}

function CollapsibleSection({ id, icon: Icon, iconClass = 'text-slate-700', title, badge, isOpen, onToggle, children, rightExtra }) {
  return (
    <section id={id} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="px-5 py-3.5 flex items-center justify-between gap-3 border-b border-slate-100">
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-2 min-w-0 text-left hover:opacity-80 transition-opacity"
        >
          <Icon className={`w-4 h-4 shrink-0 ${iconClass}`} />
          <h2 className="text-sm font-semibold text-slate-900 truncate">{title}</h2>
          {badge && (
            <span className="hidden sm:inline-flex text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-medium whitespace-nowrap">
              {badge}
            </span>
          )}
        </button>
        <div className="flex items-center gap-2 shrink-0">
          {rightExtra}
          <button
            type="button"
            onClick={onToggle}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            aria-expanded={isOpen}
          >
            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isOpen ? 'Minimize' : 'Expand'}</span>
          </button>
        </div>
      </div>
      <div className={`panel-collapse ${isOpen ? 'is-open' : ''}`}>
        <div className="panel-collapse-inner">{children}</div>
      </div>
    </section>
  );
}

function AnimatedTrack({ steps, accent = 'blue' }) {
  const doneCount = steps.filter((s) => s.state === 'done' || s.state === 'skipped').length;
  const activeIdx = steps.findIndex((s) => s.state === 'active');
  const pct =
    steps.length <= 1
      ? 0
      : Math.min(100, Math.round(((activeIdx >= 0 ? activeIdx + 0.5 : doneCount) / steps.length) * 100));

  const barColor = accent === 'emerald' ? 'bg-emerald-500' : 'bg-blue-600';

  return (
    <div className="overflow-x-auto pb-1">
      <div className="min-w-[660px] pt-1">
        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden mb-4">
          <div className={`h-full rounded-full transition-all duration-700 ease-out ${barColor}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((step, i) => {
            const nodeCls =
              step.state === 'done'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : step.state === 'active'
                ? 'bg-blue-600 text-white border-blue-600 ring-4 ring-blue-100 node-pulse'
                : step.state === 'stopped'
                ? 'bg-rose-50 text-rose-600 border-rose-200'
                : step.state === 'skipped'
                ? 'bg-slate-100 text-slate-400 border-slate-200 border-dashed'
                : 'bg-white text-slate-400 border-slate-300';
            return (
              <div key={step.key} className="flex flex-col items-center text-center px-1">
                <div className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all duration-500 ${nodeCls}`}>
                  {step.state === 'done' ? <Check className="w-3.5 h-3.5" /> : <span className="text-[11px] font-semibold">{i + 1}</span>}
                </div>
                <div className="mt-1.5 text-[11px] font-semibold text-slate-900 leading-tight">{step.label}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{step.sub}</div>
                <div className="text-[10px] font-mono text-slate-400 mt-0.5">{step.time}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ToastBanner({ toast, onDismiss }) {
  if (!toast) return null;
  const styles =
    toast.type === 'error'
      ? 'bg-rose-50 border-rose-200 text-rose-800'
      : toast.type === 'warning'
      ? 'bg-amber-50 border-amber-200 text-amber-800'
      : 'bg-slate-900 border-slate-800 text-white';

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm animate-fade">
      <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg text-sm ${styles}`}>
        <span className="flex-1">{toast.message}</span>
        <button onClick={onDismiss} className="opacity-70 hover:opacity-100 p-0.5" aria-label="Dismiss">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function ConfirmModal({ isOpen, title, message, confirmLabel = 'Delete', onConfirm, onCancel }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-sm p-5 space-y-4 animate-fade">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
            <Trash2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">{message}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button onClick={onCancel} className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50">
            Cancel
          </button>
          <button onClick={onConfirm} className="px-3.5 py-1.5 text-xs font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function VendorModal({ isOpen, onClose, initialVendor, onSave }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState('mechanical');
  const [distanceKm, setDistanceKm] = useState('5.0');
  const [tier, setTier] = useState(1);
  const [active, setActive] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(initialVendor?.name || '');
      setPhone(initialVendor?.phone || '');
      setCategory(initialVendor?.category || 'mechanical');
      setDistanceKm(String(initialVendor?.distance_km ?? '5.0'));
      setTier(Number(initialVendor?.tier ?? 1));
      setActive(Number(initialVendor?.active ?? 1));
      setError('');
    }
  }, [isOpen, initialVendor]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Vendor name is required.');
    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone || cleanPhone.length < 8) return setError('Enter a valid phone number or WhatsApp ID.');
    const dist = parseFloat(distanceKm);
    if (Number.isNaN(dist) || dist < 0) return setError('Enter a valid distance in km.');
    onSave({ id: initialVendor?.id, name: name.trim(), phone: cleanPhone, category: category.trim() || 'general', distance_km: dist, tier: Number(tier), active: Number(active) });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden animate-fade">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">{initialVendor ? 'Edit Vendor' : 'Add Vendor'}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 p-1 rounded-md hover:bg-slate-100"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">{error}</div>}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Vendor Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Precision Hydraulics" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">WhatsApp Chat ID / Phone</label>
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="91XXXXXXXXXX@c.us or dummy_vendor@dummy.local" className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="mechanical">Mechanical</option>
                <option value="electrical">Electrical</option>
                <option value="hydraulics">Hydraulics</option>
                <option value="pneumatics">Pneumatics</option>
                <option value="general">General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Distance (km)</label>
              <input type="number" step="0.1" min="0" value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority Level</label>
              <select value={tier} onChange={(e) => setTier(Number(e.target.value))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value={1}>Priority 1 (Primary)</option>
                <option value={2}>Priority 2 (Backup)</option>
                <option value={3}>Priority 3 (Emergency)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select value={active} onChange={(e) => setActive(Number(e.target.value))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value={1}>Active</option>
                <option value={0}>Inactive</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50">Cancel</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700">{initialVendor ? 'Save Changes' : 'Create Vendor'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ManagerModal({ isOpen, onClose, initialManager, onSave }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('shift_manager');
  const [assignedLine, setAssignedLine] = useState('');
  const [active, setActive] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(initialManager?.name || '');
      setPhone(initialManager?.phone || '');
      setRole(initialManager?.role || 'shift_manager');
      setAssignedLine(initialManager?.assigned_line || '');
      setActive(Number(initialManager?.active ?? 1));
      setError('');
    }
  }, [isOpen, initialManager]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Manager name is required.');
    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone || cleanPhone.length < 8) return setError('Enter a valid phone number or WhatsApp ID.');
    onSave({ id: initialManager?.id, name: name.trim(), phone: cleanPhone, role, assigned_line: assignedLine.trim(), active: Number(active) });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden animate-fade">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">{initialManager ? 'Edit Manager' : 'Add Manager'}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 p-1 rounded-md hover:bg-slate-100"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">{error}</div>}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Manager Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Shift A Supervisor" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">WhatsApp Chat ID / Phone</label>
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="91XXXXXXXXXX@c.us or dummy_manager@dummy.local" className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
              <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="shift_manager">Shift Manager</option>
                <option value="maintenance_lead">Maintenance Lead</option>
                <option value="plant_head">Plant Head</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assigned Line</label>
              <input type="text" value={assignedLine} onChange={(e) => setAssignedLine(e.target.value)} placeholder="e.g. Line 3" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Access Status</label>
            <select value={active} onChange={(e) => setActive(Number(e.target.value))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
              <option value={1}>Active (Authorized)</option>
              <option value={0}>Inactive (Blocked)</option>
            </select>
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50">Cancel</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700">{initialManager ? 'Save Changes' : 'Add Manager'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * MAIN APPLICATION
 * ============================================================================
 */

/**
 * ============================================================================
 * INTRODUCTORY SPLASH SCREEN & ONBOARDING DIRECTORY
 * ============================================================================
 */
const SPLASH_FLOW_STEPS = [
  {
    id: 'request',
    short: 'Photo Alert',
    sub: 'WhatsApp',
    icon: Camera,
    title: 'Manager sends spare part photo',
    desc: 'Authorized manager snaps the broken spare part with quantity on WhatsApp. Agent logs it and asks for confirmation.',
    badge: 'AWAITING_VALIDATION',
    badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
    chatFrom: 'Manager · Shift A',
    chatText: '[Photo attached] Ball Bearing 6205-2RS broken on Line 3. Need qty 2 urgent.',
    dashNote: 'Dashboard opens LD-104 & checks authorized role.',
  },
  {
    id: 'confirm',
    short: 'Agent Confirms',
    sub: 'Live sync',
    icon: Bot,
    title: 'Confirmed & pushed to dashboard',
    desc: 'Manager replies YES. The dashboard streams the incident immediately with a live summary of what the agent is doing.',
    badge: 'INITIATED',
    badgeCls: 'bg-slate-100 text-slate-700 border-slate-200',
    chatFrom: 'Spare Part Discovery Agent',
    chatText: 'Confirmed LD-104 (Qty 2). Contacting nearby Priority 1 suppliers now.',
    dashNote: 'Real-time SSE feed updates manager & admin view.',
  },
  {
    id: 'p1',
    short: 'P1 Outreach',
    sub: '2–3 vendors',
    icon: Send,
    title: 'Sends 2–3 quick options nearby',
    desc: 'Primary suppliers receive structured options on WhatsApp. Every sent message is tracked in outreach history.',
    badge: 'WAITING_P1',
    badgeCls: 'bg-blue-50 text-blue-700 border-blue-200',
    chatFrom: 'Spare Part Discovery Agent → P1 Vendors',
    chatText: 'Urgent: Ball Bearing 6205-2RS (Qty 2). Reply 1) In Stock  2) ETA  3) Out of Stock.',
    dashNote: '5m SLA timer running (auto-escalate enabled).',
  },
  {
    id: 'escalate',
    short: 'Auto-Escalate',
    sub: 'If no reply',
    icon: Timer,
    title: 'Checks history & alerts P2 backup',
    desc: 'If a response arrives in time, it moves straight to verification. If no reply comes in, agent messages backup P2 suppliers automatically.',
    badge: 'WAITING_P2',
    badgeCls: 'bg-orange-50 text-orange-700 border-orange-200',
    chatFrom: 'Spare Part Discovery Agent → P2 Backup',
    chatText: 'No reply from P1 window. Escalating LD-104 to nearby backup suppliers.',
    dashNote: 'Outreach history prevents duplicate pings.',
  },
  {
    id: 'eta',
    short: 'Lowest ETA',
    sub: 'Ranked list',
    icon: ListOrdered,
    title: 'Re-asks shipping time & ranks',
    desc: 'Agent collects shipping times from replied vendors, ranks fastest ETA first, and transfers approval to the manager + dashboard.',
    badge: 'MANAGER_APPROVAL',
    badgeCls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    chatFrom: 'Spare Part Discovery Agent → Manager',
    chatText: 'Ranked Quotes: 1) Vendor 1 — 22m  2) Vendor 3 — 28m  3) Vendor 2 — 35m.',
    dashNote: 'One-click Finalize picks lowest ship-time vendor.',
  },
  {
    id: 'gps',
    short: 'GPS & Nudge',
    sub: 'Live link',
    icon: Navigation,
    title: 'Tracks link & nudges if stalled',
    desc: 'Lowest-ETA vendor receives a live GPS link. If unopened or stuck at the same spot (>30m check), the agent sends a follow-up nudge.',
    badge: 'IN_TRANSIT',
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    chatFrom: 'Spare Part Discovery Agent → Vendor',
    chatText: 'Tracking link active. No movement detected yet — please share current status.',
    dashNote: 'Manager closes operation once part arrives.',
  },
];

const HERO_SCENES = [
  {
    pill: 'Awaiting Confirm',
    pillCls: 'bg-amber-50 text-amber-800 border-amber-200',
    timer: '00:18',
    label: 'Manager sent photo · Confirming part & qty',
    step: '1 / 4',
    pct: 25,
    messages: [
      { who: 'Manager (WhatsApp)', text: 'Bearing 6205-2RS unavailable on Line 3 — Qty 2', tone: 'bg-white border-slate-200 text-slate-800' },
      { who: 'Agent', text: 'Part & qty verified. Ready to alert P1 suppliers.', tone: 'bg-blue-50 border-blue-200 text-blue-900' },
    ],
  },
  {
    pill: 'P1 Outreach',
    pillCls: 'bg-blue-50 text-blue-700 border-blue-200',
    timer: '02:14',
    label: 'Messaging 2–3 nearby suppliers in parallel',
    step: '2 / 4',
    pct: 50,
    messages: [
      { who: 'Agent → P1 Vendors', text: 'Sent quick options: Stock? Dispatch ETA?', tone: 'bg-slate-900 border-slate-900 text-white' },
      { who: 'Dummy Vendor 1 (P1)', text: 'In stock — ready in 22 mins', tone: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
    ],
  },
  {
    pill: 'Manager Review',
    pillCls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    timer: '04:06',
    label: 'Lowest ETA ranked · Awaiting approval',
    step: '3 / 4',
    pct: 75,
    messages: [
      { who: 'Top Match', text: 'Dummy Vendor 1 (P1) · 2.0 km · 22 min ETA', tone: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
      { who: 'Backup Match', text: 'Dummy Vendor 3 (P2) · 6.5 km · 28 min ETA', tone: 'bg-white border-slate-200 text-slate-700' },
    ],
  },
  {
    pill: 'In Transit',
    pillCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    timer: '08:42',
    label: 'Live GPS link active · Moved >30m verified',
    step: '4 / 4',
    pct: 100,
    messages: [
      { who: 'Agent → Vendor', text: 'Dispatch photo confirmed. Live GPS link sent.', tone: 'bg-blue-50 border-blue-200 text-blue-900' },
      { who: 'GPS Watchdog', text: 'Real movement detected. ETA 14 mins remaining.', tone: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
    ],
  },
];

function SplashOnboarding({
  managers,
  vendors,
  onEnterDashboard,
  onAddManager,
  onEditManager,
  onToggleManager,
  onDeleteManager,
  onAddVendor,
  onEditVendor,
  onToggleVendor,
  onDeleteVendor,
  onImportCsv,
  showToast,
}) {
  const [heroIdx, setHeroIdx] = useState(0);
  const [activeFlowIdx, setActiveFlowIdx] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [activeDirTab, setActiveDirTab] = useState('managers');
  const [dirSearch, setDirSearch] = useState('');
  const [dirFilter, setDirFilter] = useState('all');
  const [simOpen, setSimOpen] = useState(false);
  const [simLogs, setSimLogs] = useState([]);
  const simTimersRef = useRef([]);
  const splashCsvRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % HERO_SCENES.length);
    }, 3400);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!isAutoPlaying) return undefined;
    const id = setInterval(() => {
      setActiveFlowIdx((prev) => (prev + 1) % SPLASH_FLOW_STEPS.length);
    }, 2800);
    return () => clearInterval(id);
  }, [isAutoPlaying]);

  useEffect(() => {
    const els = document.querySelectorAll('.scroll-reveal');
    if (typeof IntersectionObserver === 'undefined') {
      els.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => {
    simTimersRef.current.forEach((t) => clearTimeout(t));
  }, []);

  const heroScene = HERO_SCENES[heroIdx];
  const currentStep = SPLASH_FLOW_STEPS[activeFlowIdx];

  const activeMgrCount = useMemo(() => managers.filter((m) => (m.active ?? 1) === 1).length, [managers]);
  const activeVndCount = useMemo(() => vendors.filter((v) => (v.active ?? 1) === 1).length, [vendors]);

  const filteredDirManagers = useMemo(() => {
    const q = dirSearch.trim().toLowerCase();
    return managers.filter((m) => {
      if (dirFilter !== 'all' && (m.role || 'shift_manager') !== dirFilter) return false;
      if (q && !`${m.name} ${m.phone} ${m.assigned_line || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [managers, dirSearch, dirFilter]);

  const filteredDirVendors = useMemo(() => {
    const q = dirSearch.trim().toLowerCase();
    return [...vendors]
      .filter((v) => {
        if (dirFilter !== 'all' && String(v.tier) !== dirFilter) return false;
        if (q && !`${v.name} ${v.phone} ${v.category || ''}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.tier - b.tier || a.distance_km - b.distance_km);
  }, [vendors, dirSearch, dirFilter]);

  const switchTab = (tab) => {
    setActiveDirTab(tab);
    setDirSearch('');
    setDirFilter('all');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ managers, vendors }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'spare_part_directory.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Exported managers & vendors JSON.');
  };

  const runSimulation = () => {
    simTimersRef.current.forEach((t) => clearTimeout(t));
    simTimersRef.current = [];
    setSimLogs([]);

    const activeMgr = managers.find((m) => (m.active ?? 1) === 1) || managers[0];
    const activeP1 = vendors.filter((v) => (v.active ?? 1) === 1 && v.tier === 1);
    const activeP2 = vendors.filter((v) => (v.active ?? 1) === 1 && v.tier >= 2);
    const allActiveVnd = [...activeP1, ...activeP2];

    if (!activeMgr || !allActiveVnd.length) {
      setSimLogs([{ cls: 'text-amber-300', msg: '[WARN] Register at least 1 active manager and 1 active vendor to simulate dispatch.' }]);
      return;
    }

    const firstP1 = activeP1[0] || allActiveVnd[0];
    const fallbackVnd = activeP2[0] || activeP1[1] || firstP1;

    const script = [
      { t: 100, cls: 'text-slate-300', msg: `[00:01] Incoming WhatsApp photo from ${activeMgr.name}` },
      { t: 650, cls: 'text-emerald-300', msg: `[00:04] Role verified (DB + Groq). Holding in AWAITING_VALIDATION.` },
      { t: 1200, cls: 'text-sky-300', msg: `[00:12] Manager replied YES -> Alerting ${activeP1.length || allActiveVnd.length} P1 supplier(s).` },
      { t: 1850, cls: 'text-amber-300', msg: `[02:10] No reply yet from history -> Escalated to backup ${fallbackVnd.name}.` },
      { t: 2500, cls: 'text-emerald-300', msg: `[03:05] Lowest ETA ranked: ${firstP1.name} (22m). Sent to dashboard.` },
      { t: 3150, cls: 'text-indigo-300', msg: `[03:40] Dispatch photo verified. Live GPS link issued to ${firstP1.name}.` },
      { t: 3750, cls: 'text-emerald-400 font-semibold', msg: `[04:15] Movement >30m confirmed! Ready to close operation.` },
    ];

    script.forEach((line) => {
      simTimersRef.current.push(
        setTimeout(() => {
          setSimLogs((prev) => [...prev, line]);
        }, line.t)
      );
    });
  };

  const openSim = () => {
    setSimOpen(true);
    runSimulation();
  };

  const activeSimMgr = managers.find((m) => (m.active ?? 1) === 1) || managers[0];
  const activeSimP1 = vendors.filter((v) => (v.active ?? 1) === 1 && v.tier === 1);
  const activeSimP2 = vendors.filter((v) => (v.active ?? 1) === 1 && v.tier >= 2);
  const allSimVnd = [...activeSimP1, ...activeSimP2];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F7F8FA] text-slate-900 font-sans antialiased">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 shrink-0 group min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105 shrink-0">
              <Activity className="w-4 h-4" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-sm font-semibold tracking-tight text-slate-900 truncate max-w-[200px] sm:max-w-[360px] lg:max-w-none">
                Intelligent Spare Part Discovery and Delivery Tracking System
              </div>
              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 live-dot" />
                Groq Agent Operations
              </div>
            </div>
          </a>

          <nav className="hidden xl:flex items-center gap-1 text-sm font-medium text-slate-600 shrink-0">
            <a href="#flow" className="px-3 py-1.5 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors">Workflow</a>
            <a href="#upgrades" className="px-3 py-1.5 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors">Safeguards</a>
            <a href="#register" className="px-3 py-1.5 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors">Setup Directory</a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openSim}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all"
            >
              <PlayCircle className="w-3.5 h-3.5 text-blue-600" />
              <span>Simulate Run</span>
            </button>
            <button
              type="button"
              onClick={() => onEnterDashboard('operations')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800 shadow-sm transition-all whitespace-nowrap"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* HERO / INTRODUCTORY SPLASH SCREEN */}
      <section id="top" className="relative hero-mesh overflow-hidden">
        <div className="absolute inset-0 grid-dots pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="anim-fade-up inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs text-xs font-medium text-slate-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 live-dot" />
                <span>WhatsApp Agent &middot; Real-Time Dashboard</span>
              </div>

              <h1 className="anim-fade-up delay-1 text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-tight text-slate-900 leading-[1.08]">
                Spare parts out.<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600">
                  Back in motion fast.
                </span>
              </h1>

              <p className="anim-fade-up delay-2 text-base sm:text-lg text-slate-600 leading-relaxed max-w-lg">
                Snap a part photo on WhatsApp. Our LLM agent alerts nearby suppliers, ranks the fastest ETA, and tracks live dispatch to your floor.
              </p>

              <div className="anim-fade-up delay-3 flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#register"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-600/20 transition-all hover:-translate-y-0.5"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Register Managers &amp; Vendors</span>
                </a>
                <button
                  type="button"
                  onClick={() => onEnterDashboard('operations')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 shadow-xs transition-all"
                >
                  <LayoutDashboard className="w-4 h-4 text-slate-500" />
                  <span>Live Dashboard</span>
                </button>
              </div>

              <div className="anim-fade-up delay-4 flex flex-wrap items-center gap-x-7 gap-y-3 pt-4 border-t border-slate-200/80">
                <div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">90m &rarr; 22m</div>
                  <div className="text-xs text-slate-500">Avg recovery window</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">5 min</div>
                  <div className="text-xs text-slate-500">Auto-escalation SLA</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">Live GPS</div>
                  <div className="text-xs text-slate-500">Smart stall nudges</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 anim-fade-up delay-2">
              <div className="relative float-slow">
                <div className="absolute -inset-4 bg-gradient-to-tr from-blue-500/15 via-indigo-400/10 to-emerald-400/15 rounded-3xl blur-2xl pointer-events-none" />
                <div className="relative glass-card rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-900/5 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-white/80">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                      <span className="ml-2 text-xs font-mono text-slate-500">LD-104 &middot; Live Preview</span>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-all ${heroScene.pillCls}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current live-dot" />
                      <span>{heroScene.pill}</span>
                    </span>
                  </div>

                  <div className="p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                          <Package className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">Ball Bearing 6205-2RS</div>
                          <div className="text-xs text-slate-500">Qty 2 &middot; Line 3 &middot; Shift A</div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">{heroScene.timer}</div>
                        <div className="text-[10px] text-slate-400">elapsed</div>
                      </div>
                    </div>

                    <div key={heroIdx} className="space-y-2.5 min-h-[144px]">
                      {heroScene.messages.map((m, i) => (
                        <div key={i} className={`p-3.5 rounded-2xl border text-xs slide-swap ${m.tone}`}>
                          <div className="font-semibold opacity-75 mb-1">{m.who}</div>
                          <div className="leading-relaxed font-medium">{m.text}</div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                        <span>{heroScene.label}</span>
                        <span className="font-mono text-slate-700">{heroScene.step}</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full shimmer-bar rounded-full progress-track-fill" style={{ width: `${heroScene.pct}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE WORKFLOW EXPLORER */}
      <section id="flow" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="scroll-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-2">End-to-End Flow</div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">From photo alert to doorstep</h2>
          </div>
          <button
            type="button"
            onClick={() => setIsAutoPlaying((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800 transition-all self-start sm:self-auto"
          >
            {isAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isAutoPlaying ? 'Pause Flow' : 'Auto-Play Steps'}</span>
          </button>
        </div>

        <div className="scroll-reveal bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-6">
          <div className="overflow-x-auto pb-2">
            <div className="min-w-[680px]">
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden mb-5">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 rounded-full progress-track-fill"
                  style={{ width: `${((activeFlowIdx + 1) / SPLASH_FLOW_STEPS.length) * 100}%` }}
                />
              </div>
              <div className="grid grid-cols-6 gap-3">
                {SPLASH_FLOW_STEPS.map((st, idx) => {
                  const Icon = st.icon;
                  const isDone = idx < activeFlowIdx;
                  const isActive = idx === activeFlowIdx;
                  const ringCls = isActive
                    ? 'bg-blue-600 text-white border-blue-600 pulse-ring'
                    : isDone
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-400 border-slate-300 hover:border-slate-400';
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => { setIsAutoPlaying(false); setActiveFlowIdx(idx); }}
                      className="flex flex-col items-center text-center group focus:outline-none"
                    >
                      <div className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${ringCls}`}>
                        {isDone ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                      </div>
                      <div className={`mt-2.5 text-xs font-semibold ${isActive ? 'text-slate-900' : 'text-slate-600'} group-hover:text-slate-900`}>
                        {st.short}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{st.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div key={currentStep.id} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center bg-slate-50/90 rounded-2xl border border-slate-200/80 p-5 sm:p-6 slide-swap">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-semibold text-slate-400">STEP 0{activeFlowIdx + 1}</span>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${currentStep.badgeCls}`}>
                  {currentStep.badge}
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900">{currentStep.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">{currentStep.desc}</p>
            </div>
            <div className="lg:col-span-5 space-y-2.5">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 mb-1.5">
                  <span>{currentStep.chatFrom}</span>
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                <div className="text-xs text-slate-800 leading-relaxed">{currentStep.chatText}</div>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/80 border border-slate-200/70 text-[11px] text-slate-600">
                <LayoutDashboard className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>{currentStep.dashNote}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* RECOMMENDED UPGRADES / SAFEGUARDS */}
      <section id="upgrades" className="max-w-7xl mx-auto px-4 sm:px-6 pb-14 sm:pb-20">
        <div className="scroll-reveal mb-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-emerald-600 mb-1.5">Recommended Upgrades</div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">Built-in guardrails for your draft flow</h2>
        </div>

        <div className="scroll-reveal grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-0.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mb-3.5">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Role &amp; Qty Gate</h3>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              Validates authorized manager identity, part name, and quantity before alerting any vendor.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-0.5">
            <div className="w-9 h-9 rounded-xl bg-violet-50 border border-violet-200 text-violet-600 flex items-center justify-center mb-3.5">
              <Camera className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Dispatch Photo Proof</h3>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              Collects a quick photo of the packed part before issuing the live GPS link to prevent dry runs.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-0.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mb-3.5">
              <Navigation className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Smart &gt;30m GPS Nudge</h3>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              Auto-messages only if the vendor ignores the link or stays within 30m of start coordinates.
            </p>
          </div>
        </div>
      </section>

      {/* ONBOARDING: REGISTER MANAGERS & VENDORS */}
      <section id="register" className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
        <div className="scroll-reveal bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 sm:px-7 py-5 border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-white via-white to-slate-50/80">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 mb-1">
                <Database className="w-3.5 h-3.5" />
                <span>Step 1 &middot; Initial Directory Setup</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">Register managers &amp; vendors</h2>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/80 self-start lg:self-auto" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeDirTab === 'managers'}
                onClick={() => switchTab('managers')}
                className={`tab-pill inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold ${
                  activeDirTab === 'managers' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Managers</span>
                <span className="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums text-[11px]">{managers.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeDirTab === 'vendors'}
                onClick={() => switchTab('vendors')}
                className={`tab-pill inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold ${
                  activeDirTab === 'vendors' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-blue-600" />
                <span>Vendors</span>
                <span className="px-1.5 py-0.5 rounded-full bg-slate-200/70 text-slate-600 tabular-nums text-[11px]">{vendors.length}</span>
              </button>
            </div>
          </div>

          <div className="px-5 sm:px-7 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/50">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dirSearch}
                  onChange={(e) => setDirSearch(e.target.value)}
                  placeholder="Search name, WhatsApp ID..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
              </div>
              <select
                value={dirFilter}
                onChange={(e) => setDirFilter(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                {activeDirTab === 'managers' ? (
                  <>
                    <option value="all">All Roles</option>
                    <option value="shift_manager">Shift Manager</option>
                    <option value="maintenance_lead">Maintenance Lead</option>
                    <option value="plant_head">Plant Head</option>
                  </>
                ) : (
                  <>
                    <option value="all">All Priorities</option>
                    <option value="1">Priority 1</option>
                    <option value="2">Priority 2</option>
                    <option value="3">Priority 3</option>
                  </>
                )}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeDirTab === 'vendors' && (
                <>
                  <input ref={splashCsvRef} type="file" accept=".csv,.txt" onChange={onImportCsv} className="hidden" />
                  <button
                    type="button"
                    onClick={() => splashCsvRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import CSV</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={activeDirTab === 'managers' ? onAddManager : onAddVendor}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{activeDirTab === 'managers' ? 'Add Manager' : 'Add Vendor'}</span>
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-7">
            {activeDirTab === 'managers' ? (
              filteredDirManagers.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                    <Inbox className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-medium text-slate-700">No matching records</p>
                  <p className="text-xs text-slate-500 mt-1">Try clearing your search or add a new entry above.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredDirManagers.map((m) => {
                    const active = (m.active ?? 1) === 1;
                    const isDummy = String(m.phone || '').toLowerCase().endsWith('@dummy.local');
                    return (
                      <div key={m.id} className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 pop-in ${active ? '' : 'opacity-65'}`}>
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-sm font-semibold text-slate-900 truncate">{m.name}</h3>
                              <div className="mt-0.5 text-xs font-mono text-slate-500 flex items-center gap-1.5 truncate">
                                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="truncate">{m.phone}</span>
                              </div>
                            </div>
                            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                              {active ? 'Authorized' : 'Blocked'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 capitalize">{(m.role || 'shift_manager').replace(/_/g, ' ')}</span>
                            <span>{m.assigned_line || 'No line'}</span>
                            {isDummy && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px]">Placeholder</span>}
                          </div>
                        </div>
                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                          <button type="button" onClick={() => onToggleManager(m.id)} role="switch" aria-checked={active} className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${active ? 'bg-emerald-600' : 'bg-slate-300'}`}>
                            <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${active ? 'translate-x-[18px]' : 'translate-x-1'}`} />
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button type="button" onClick={() => onEditManager(m)} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
                              <Edit3 className="w-3.5 h-3.5" /><span>Edit</span>
                            </button>
                            <button type="button" onClick={() => onDeleteManager(m)} className="inline-flex items-center p-1.5 text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50" aria-label="Delete manager">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : filteredDirVendors.length === 0 ? (
              <div className="py-12 text-center">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                  <Inbox className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-slate-700">No matching records</p>
                <p className="text-xs text-slate-500 mt-1">Try clearing your search or add a new entry above.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredDirVendors.map((v) => {
                  const active = (v.active ?? 1) === 1;
                  const isDummy = String(v.phone || '').toLowerCase().endsWith('@dummy.local');
                  return (
                    <div key={v.id} className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 pop-in ${active ? '' : 'opacity-65'}`}>
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-slate-900 truncate">{v.name}</h3>
                            <div className="mt-0.5 text-xs font-mono text-slate-500 flex items-center gap-1.5 truncate">
                              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{v.phone}</span>
                            </div>
                          </div>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${v.tier === 1 ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                            P{v.tier}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 capitalize">{v.category || 'general'}</span>
                          <span>{Number(v.distance_km).toFixed(1)} km</span>
                          {isDummy && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px]">Placeholder</span>}
                        </div>
                      </div>
                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                        <button type="button" onClick={() => onToggleVendor(v.id)} role="switch" aria-checked={active} className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${active ? 'bg-emerald-600' : 'bg-slate-300'}`}>
                          <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${active ? 'translate-x-[18px]' : 'translate-x-1'}`} />
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => onEditVendor(v)} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
                            <Edit3 className="w-3.5 h-3.5" /><span>Edit</span>
                          </button>
                          <button type="button" onClick={() => onDeleteVendor(v)} className="inline-flex items-center p-1.5 text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50" aria-label="Delete vendor">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="px-5 sm:px-7 py-4 border-t border-slate-200/80 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <strong className="font-semibold text-slate-900">{activeMgrCount} active manager{activeMgrCount === 1 ? '' : 's'}</strong>
              </span>
              <span className="text-slate-300">&bull;</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <strong className="font-semibold text-slate-900">{activeVndCount} active vendor{activeVndCount === 1 ? '' : 's'}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={handleExportJson} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors">
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>
              <button type="button" onClick={openSim} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm transition-all">
                <Rocket className="w-3.5 h-3.5" />
                <span>Test Dispatch Flow</span>
              </button>
              <button type="button" onClick={() => onEnterDashboard('operations')} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 shadow-sm transition-all">
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Enter Operations Dashboard</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Intelligent Spare Part Discovery and Delivery Tracking System &middot; WhatsApp LLM Agent &amp; Dashboard</span>
          <span>Aligned with Manager &amp; Vendor schemas</span>
        </div>
      </footer>

      {/* Simulation Preview Modal */}
      {simOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden pop-in">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 live-dot" />
                <h3 className="text-sm font-semibold text-slate-900">Live Dispatch Test (Your Registered Team)</h3>
              </div>
              <button type="button" onClick={() => setSimOpen(false)} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 mb-1">Initiating Manager</div>
                  <div className="font-semibold text-slate-900 truncate">{activeSimMgr ? activeSimMgr.name : 'No active manager'}</div>
                  <div className="font-mono text-[11px] text-slate-500 truncate">{activeSimMgr ? `${activeSimMgr.phone} · ${activeSimMgr.assigned_line || 'Plant'}` : 'Add one in Setup Directory'}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 mb-1">Alerting Suppliers</div>
                  <div className="font-semibold text-slate-900">{allSimVnd.length} active ({activeSimP1.length} P1 / {activeSimP2.length} P2)</div>
                  <div className="text-[11px] text-slate-500 truncate">{allSimVnd.length ? allSimVnd.map((v) => v.name).slice(0, 2).join(', ') + (allSimVnd.length > 2 ? '...' : '') : 'Add vendors first'}</div>
                </div>
              </div>

              <div className="bg-slate-900 text-slate-100 rounded-2xl p-4 font-mono text-xs space-y-2 min-h-[168px] max-h-[240px] overflow-y-auto">
                {simLogs.map((l, i) => (
                  <div key={i} className={`${l.cls} pop-in`}>{l.msg}</div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-500">Preview uses your active registered records above.</span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={runSimulation} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700">
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Run Again</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const seedRef = useRef(createSeedState());
  const [activeTab, setActiveTab] = useState('operations');
  const [showSplash, setShowSplash] = useState(true);
  const [incidents, setIncidents] = useState(seedRef.current.incidents);
  const [vendors, setVendors] = useState(seedRef.current.vendors);
  const [managers, setManagers] = useState(seedRef.current.managers);
  const [logs, setLogs] = useState(seedRef.current.logs);
  const [selectedIncidentId, setSelectedIncidentId] = useState(seedRef.current.incidents[0]?.id ?? null);

  // Independently minimizable visual trackers
  const [panels, setPanels] = useState({
    agent: true,
    manager: true,
    queue: true,
    gps: true,
    trends: true,
    history: true,
    logs: true,
  });

  const [logFilter, setLogFilter] = useState('all');
  const [logSearch, setLogSearch] = useState('');
  const [sseState, setSseState] = useState(LIVE_API_ENABLED ? 'connecting' : 'local');
  const [isSyncing, setIsSyncing] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [toast, setToast] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  const [vendorSearch, setVendorSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);
  const fileInputRef = useRef(null);

  const [managerSearch, setManagerSearch] = useState('');
  const [managerRoleFilter, setManagerRoleFilter] = useState('all');
  const [managerModalOpen, setManagerModalOpen] = useState(false);
  const [editingManager, setEditingManager] = useState(null);

  const showToast = useCallback((message, type = 'info') => setToast({ message, type }), []);
  const togglePanel = (key) => setPanels((prev) => ({ ...prev, [key]: !prev[key] }));
  const setAllPanels = (open) =>
    setPanels({ agent: open, manager: open, queue: open, gps: open, trends: open, history: open, logs: open });

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const appendLog = useCallback((incId, message, level = 'info') => {
    setLogs((prev) => [
      { id: Date.now() + Math.floor(Math.random() * 1000), incident_id: incId, message, level, created_at: new Date().toISOString() },
      ...prev.slice(0, 49),
    ]);
  }, []);

  const fetchDashboard = useCallback(async () => {
    if (!LIVE_API_ENABLED) return;
    setIsSyncing(true);
    try {
      const [dash, vRes, mRes] = await Promise.all([
        apiRequest(ROUTES.dashboard),
        apiRequest(ROUTES.vendors),
        apiRequest(ROUTES.managers).catch(() => ({ managers: [] })),
      ]);
      setIncidents(dash.incidents || []);
      setLogs(dash.logs || []);
      setVendors(vRes.vendors || []);
      if (mRes?.managers) setManagers(mRes.managers);
      setSelectedIncidentId((prev) => {
        if (prev && (dash.incidents || []).some((i) => i.id === prev)) return prev;
        return dash.incidents?.[0]?.id ?? null;
      });
      setSseState('connected');
    } catch (err) {
      setSseState('error');
      showToast(`Sync failed: ${err.message}`, 'error');
    } finally {
      setIsSyncing(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!LIVE_API_ENABLED) return undefined;
    fetchDashboard();
    const es = new EventSource(`${API_BASE}${ROUTES.stream}`);
    es.onopen = () => setSseState('connected');
    es.onmessage = () => fetchDashboard();
    es.onerror = () => setSseState('error');
    return () => es.close();
  }, [fetchDashboard]);

  const activeIncident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) || incidents[0] || null,
    [incidents, selectedIncidentId]
  );

  const openIncidents = useMemo(() => incidents.filter((i) => !isTerminalStatus(i.status)), [incidents]);
  const pastIncidents = useMemo(() => incidents.filter((i) => isTerminalStatus(i.status)), [incidents]);

  const rankedOutreach = useMemo(() => {
    if (!activeIncident?.outreach) return [];
    return [...activeIncident.outreach].sort(
      (a, b) =>
        (a.priority_tier ?? 9) - (b.priority_tier ?? 9) ||
        (a.eta_minutes ?? 9999) - (b.eta_minutes ?? 9999) ||
        a.id - b.id
    );
  }, [activeIncident]);

  const bestQuote = useMemo(() => rankedOutreach.find((o) => typeof o.eta_minutes === 'number') || null, [rankedOutreach]);

  const selectedVendor = useMemo(() => {
    if (!activeIncident?.selected_vendor_id) return null;
    return (
      vendors.find((v) => v.id === activeIncident.selected_vendor_id) ||
      rankedOutreach.find((o) => o.vendor_id === activeIncident.selected_vendor_id) ||
      null
    );
  }, [activeIncident, vendors, rankedOutreach]);

  const matchedManager = useMemo(() => {
    if (!activeIncident) return null;
    return managers.find((m) => m.id === activeIncident.manager_id || m.phone === activeIncident.manager_chat_id) || null;
  }, [activeIncident, managers]);

  const analytics = useMemo(() => {
    const closedList = incidents.filter((i) => ['CLOSED', 'DELIVERED'].includes(i.status));
    const totalWastedMin = incidents.reduce((sum, i) => {
      const endMs = i.closed_at ? new Date(i.closed_at).getTime() : isTerminalStatus(i.status) ? new Date(i.created_at).getTime() : nowMs;
      return sum + Math.max(1, Math.round((endMs - new Date(i.created_at).getTime()) / 60_000));
    }, 0);
    const closedDurations = closedList.map((i) => {
      const endMs = i.closed_at ? new Date(i.closed_at).getTime() : nowMs;
      return Math.max(1, Math.round((endMs - new Date(i.created_at).getTime()) / 60_000));
    });
    const avgCloseMin = closedDurations.length
      ? Math.round(closedDurations.reduce((a, b) => a + b, 0) / closedDurations.length)
      : null;
    const totalSavedMin = closedDurations.reduce((sum, dur) => sum + Math.max(0, MANUAL_BASELINE_MIN - dur), 0);

    const activeEta =
      (activeIncident &&
        (rankedOutreach.find((o) => o.status === 'SELECTED')?.eta_minutes ?? bestQuote?.eta_minutes)) ||
      null;
    const expectedReopenIso =
      activeIncident && !isTerminalStatus(activeIncident.status) && activeEta != null
        ? new Date(new Date(activeIncident.created_at).getTime() + activeEta * 60_000).toISOString()
        : null;

    const trendData = [...incidents]
      .sort((a, b) => a.id - b.id)
      .slice(-8)
      .map((i) => {
        const endMs = i.closed_at ? new Date(i.closed_at).getTime() : nowMs;
        const elapsed = Math.max(1, Math.round((endMs - new Date(i.created_at).getTime()) / 60_000));
        return { name: `#${i.id}`, actual: Math.min(180, elapsed), baseline: MANUAL_BASELINE_MIN };
      });

    return { activeCount: openIncidents.length, closedCount: closedList.length, totalWastedMin, avgCloseMin, totalSavedMin, expectedReopenIso, activeEta, trendData };
  }, [incidents, openIncidents.length, activeIncident, rankedOutreach, bestQuote, nowMs]);

  const responseTrendData = useMemo(
    () =>
      rankedOutreach.map((o) => {
        const replyMin =
          o.replied_at && o.sent_at
            ? Math.max(0.2, Number(((new Date(o.replied_at).getTime() - new Date(o.sent_at).getTime()) / 60_000).toFixed(1)))
            : 0;
        return { vendor: (o.vendor_name || `V${o.vendor_id}`).replace('Dummy ', '').slice(0, 14), replyMin, etaMin: o.eta_minutes ?? 0 };
      }),
    [rankedOutreach]
  );

  const agentSteps = useMemo(() => getAgentTrackSteps(activeIncident), [activeIncident]);
  const managerSteps = useMemo(() => getManagerTrackSteps(activeIncident), [activeIncident]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((l) => {
      if (logFilter !== 'all' && l.level !== logFilter) return false;
      if (q && !`${l.message} LD-${l.incident_id || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [logs, logFilter, logSearch]);

  const filteredVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    return [...vendors]
      .filter((v) => {
        if (tierFilter !== 'all' && String(v.tier) !== tierFilter) return false;
        if (q && !`${v.name} ${v.phone} ${v.category || ''}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.tier - b.tier || a.distance_km - b.distance_km);
  }, [vendors, vendorSearch, tierFilter]);

  const filteredManagers = useMemo(() => {
    const q = managerSearch.trim().toLowerCase();
    return managers.filter((m) => {
      if (managerRoleFilter !== 'all' && (m.role || 'shift_manager') !== managerRoleFilter) return false;
      if (q && !`${m.name} ${m.phone} ${m.assigned_line || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [managers, managerSearch, managerRoleFilter]);

  const copyText = (text, key) => {
    const done = () => {
      setCopiedKey(key);
      showToast('Tracking link copied.');
      setTimeout(() => setCopiedKey(null), 1800);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => done());
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch {}
      document.body.removeChild(ta);
      done();
    }
  };

  /**
   * ==========================================================================
   * ACTION HANDLERS
   * ==========================================================================
   */
  const handleProceedIncident = async (incId) => {
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.proceed(incId), { method: 'POST' });
        showToast(`Validated #${incId}. Dispatched to Priority 1 vendors.`);
        fetchDashboard();
      } catch (err) {
        showToast(`Cannot proceed: ${err.message}`, 'error');
      }
      return;
    }
    const nowIso = new Date().toISOString();
    const p1Vendors = vendors.filter((v) => v.tier === 1 && (v.active ?? 1) === 1);
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id !== incId
          ? inc
          : {
              ...inc,
              status: 'WAITING_P1',
              p1_first_sent_at: nowIso,
              outreach: p1Vendors.map((v, idx) => ({
                id: Date.now() + idx,
                incident_id: incId,
                vendor_id: v.id,
                vendor_name: v.name,
                phone: v.phone,
                distance_km: v.distance_km,
                wave: 1,
                priority_tier: 1,
                status: 'SENT',
                reply_text: null,
                eta_minutes: null,
                sent_at: nowIso,
                replied_at: null,
              })),
            }
      )
    );
    appendLog(incId, `Validated by Dashboard. Alerted ${p1Vendors.length} P1 vendor(s) (2m timer started).`, 'success');
    showToast(`Alerted ${p1Vendors.length} Priority 1 vendor(s).`);
  };

  const handleFinalizeVendor = async (incId, vendorId, vendorName) => {
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.finalize(incId, vendorId), { method: 'POST' });
        showToast(`Selected ${vendorName}. Waiting 2m for dispatch photo.`);
        fetchDashboard();
      } catch (err) {
        showToast(`Failed: ${err.message}`, 'error');
      }
      return;
    }
    const nowIso = new Date().toISOString();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id !== incId
          ? inc
          : {
              ...inc,
              status: 'AWAITING_SHIP_PHOTO',
              selected_vendor_id: vendorId,
              confirmed_by: 'Dashboard',
              confirmed_at: nowIso,
              vendor_selected_at: nowIso,
              outreach: inc.outreach.map((o) => ({ ...o, status: o.vendor_id === vendorId ? 'SELECTED' : o.status })),
            }
      )
    );
    appendLog(incId, `Selected ${vendorName} (Dashboard). Awaiting dispatch photo (2m timer).`, 'success');
    showToast(`${vendorName} selected. Awaiting ship photo.`);
  };

  const handleSimulateShipPhoto = (incId) => {
    const token = Math.random().toString(16).slice(2, 12);
    const nowIso = new Date().toISOString();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id !== incId
          ? inc
          : {
              ...inc,
              status: 'IN_TRANSIT',
              ship_photo_path: '/ship_simulated.jpg',
              tracking_token: token,
              first_lat: 18.5204,
              first_lng: 73.8567,
              last_lat: 18.5204,
              last_lng: 73.8567,
              last_location_update: nowIso,
            }
      )
    );
    appendLog(incId, 'Dispatch photo confirmed. Live GPS tracking link sent.', 'success');
    showToast('Dispatch photo confirmed — GPS tracking started.');
  };

  const handleSimulateGpsMove = async (incId) => {
    if (!activeIncident?.tracking_token) return;
    const nextLat = Number(((activeIncident.last_lat ?? 18.5204) + 0.0041).toFixed(4));
    const nextLng = Number(((activeIncident.last_lng ?? 73.8567) + 0.005).toFixed(4));
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.track(activeIncident.tracking_token), { method: 'POST', body: JSON.stringify({ lat: nextLat, lng: nextLng }) });
        fetchDashboard();
      } catch (err) {
        showToast(`GPS ping failed: ${err.message}`, 'error');
      }
      return;
    }
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id !== incId
          ? inc
          : { ...inc, status: 'READY_TO_CLOSE', first_location_moved: 1, last_lat: nextLat, last_lng: nextLng, last_location_update: new Date().toISOString() }
      )
    );
    appendLog(incId, `First GPS movement detected (${nextLat}, ${nextLng}). Ready to close.`, 'success');
    showToast('Movement verified — ready to end operation.');
  };

  const handleCloseIncident = async (incId) => {
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.deliver(incId), { method: 'POST' });
        showToast(`Operation #${incId} closed.`);
        fetchDashboard();
      } catch (err) {
        showToast(`Close failed: ${err.message}`, 'error');
      }
      return;
    }
    const nowIso = new Date().toISOString();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id !== incId
          ? inc
          : {
              ...inc,
              status: 'CLOSED',
              confirmed_by: 'Dashboard (Manager Agreed)',
              closed_at: nowIso,
              outreach: inc.outreach.map((o) => (['SENT', 'REPLIED'].includes(o.status) ? { ...o, status: 'REJECTED' } : o)),
            }
      )
    );
    appendLog(incId, `Operation #${incId} completed & closed. All queued vendors notified.`, 'success');
    showToast(`Operation #${incId} closed.`);
  };

  const handleStopIncident = async (incId) => {
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.stop(incId), { method: 'POST' });
        showToast(`Operation #${incId} stopped.`);
        fetchDashboard();
      } catch (err) {
        showToast(`Stop failed: ${err.message}`, 'error');
      }
      return;
    }
    const nowIso = new Date().toISOString();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id !== incId
          ? inc
          : {
              ...inc,
              status: 'CANCELLED',
              closed_at: nowIso,
              outreach: inc.outreach.map((o) => (['SENT', 'REPLIED', 'WAITING_ETA'].includes(o.status) ? { ...o, status: 'REJECTED' } : o)),
            }
      )
    );
    appendLog(incId, `Operation #${incId} stopped from dashboard.`, 'alert');
    showToast(`Operation #${incId} stopped.`);
  };

  const handleDeleteIncident = async (incId) => {
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.deleteIncident(incId), { method: 'DELETE' });
        showToast(`Deleted operation #${incId}.`);
        fetchDashboard();
      } catch (err) {
        showToast(`Delete failed: ${err.message}`, 'error');
      }
      setConfirmState(null);
      return;
    }
    setIncidents((prev) => prev.filter((i) => i.id !== incId));
    setLogs((prev) => prev.filter((l) => l.incident_id !== incId));
    if (selectedIncidentId === incId) {
      const next = incidents.find((i) => i.id !== incId);
      setSelectedIncidentId(next?.id ?? null);
    }
    setConfirmState(null);
    showToast(`Deleted operation #${incId}.`);
  };

  const handleSaveVendor = async (payload) => {
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.vendors, { method: 'POST', body: JSON.stringify(payload) });
        setVendorModalOpen(false);
        setEditingVendor(null);
        showToast('Vendor saved.');
        fetchDashboard();
      } catch (err) {
        showToast(`Save failed: ${err.message}`, 'error');
      }
      return;
    }
    setVendors((prev) => {
      if (payload.id) return prev.map((v) => (v.id === payload.id ? { ...v, ...payload } : v));
      const nextId = prev.length ? Math.max(...prev.map((v) => v.id)) + 1 : 1;
      return [...prev, { ...payload, id: nextId }];
    });
    setVendorModalOpen(false);
    setEditingVendor(null);
    showToast(payload.id ? 'Vendor updated.' : 'Vendor added.');
  };

  const handleToggleVendor = async (vendorId) => {
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.vendorToggle(vendorId), { method: 'PATCH' });
        fetchDashboard();
      } catch (err) {
        showToast(`Toggle failed: ${err.message}`, 'error');
      }
      return;
    }
    setVendors((prev) => prev.map((v) => (v.id === vendorId ? { ...v, active: v.active ? 0 : 1 } : v)));
  };

  const handleDeleteVendor = async (vendorId) => {
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.deleteVendor(vendorId), { method: 'DELETE' });
        showToast('Vendor deleted.');
        fetchDashboard();
      } catch (err) {
        showToast(`Delete failed: ${err.message}`, 'error');
      }
      setConfirmState(null);
      return;
    }
    setVendors((prev) => prev.filter((v) => v.id !== vendorId));
    setConfirmState(null);
    showToast('Vendor deleted.');
  };

  const handleSaveManager = async (payload) => {
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.managers, { method: 'POST', body: JSON.stringify(payload) });
        setManagerModalOpen(false);
        setEditingManager(null);
        showToast('Manager saved.');
        fetchDashboard();
      } catch (err) {
        showToast(`Save failed: ${err.message}`, 'error');
      }
      return;
    }
    setManagers((prev) => {
      if (payload.id) return prev.map((m) => (m.id === payload.id ? { ...m, ...payload } : m));
      const nextId = prev.length ? Math.max(...prev.map((m) => m.id)) + 1 : 1;
      return [...prev, { ...payload, id: nextId }];
    });
    setManagerModalOpen(false);
    setEditingManager(null);
    showToast(payload.id ? 'Manager updated.' : 'Manager added.');
  };

  const handleToggleManager = async (managerId) => {
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.managerToggle(managerId), { method: 'PATCH' });
        fetchDashboard();
      } catch (err) {
        showToast(`Toggle failed: ${err.message}`, 'error');
      }
      return;
    }
    setManagers((prev) => prev.map((m) => (m.id === managerId ? { ...m, active: m.active ? 0 : 1 } : m)));
  };

  const handleDeleteManager = async (managerId) => {
    if (LIVE_API_ENABLED) {
      try {
        await apiRequest(ROUTES.deleteManager(managerId), { method: 'DELETE' });
        showToast('Manager deleted.');
        fetchDashboard();
      } catch (err) {
        showToast(`Delete failed: ${err.message}`, 'error');
      }
      setConfirmState(null);
      return;
    }
    setManagers((prev) => prev.filter((m) => m.id !== managerId));
    setConfirmState(null);
    showToast('Manager deleted.');
  };

  const handleImportCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (LIVE_API_ENABLED) {
      const fd = new FormData();
      fd.append('file', file);
      try {
        const res = await apiRequest(ROUTES.vendorsImport, { method: 'POST', body: fd });
        showToast(`Imported ${res.imported} vendor(s).`);
        fetchDashboard();
      } catch (err) {
        showToast(`Import failed: ${err.message}`, 'error');
      }
      return;
    }
    showToast(`Parsed ${file.name} (local preview).`);
  };

  const elapsedMs = activeIncident
    ? (activeIncident.closed_at ? new Date(activeIncident.closed_at).getTime() : nowMs) -
      new Date(activeIncident.created_at).getTime()
    : 0;

  const trackingUrl = activeIncident?.tracking_token
    ? `${API_BASE || window.location.origin}/track/${activeIncident.tracking_token}`
    : null;

  const canProceedValidation =
    activeIncident?.status === 'AWAITING_VALIDATION' &&
    Boolean(activeIncident?.part_name) &&
    Number(activeIncident?.quantity) > 0;

  return (
    <div className="min-h-screen w-full overflow-x-hidden overflow-y-auto bg-[#F7F8FA] text-slate-900 font-sans antialiased">
      {/* Global scroll & smooth animation styles (fixes Vite overflow:hidden clipping) */}
      <style>{`
        html, body, #root {
          height: auto !important;
          min-height: 100%;
          overflow-y: auto !important;
          overflow-x: hidden !important;
          scroll-behavior: smooth;
        }
        .hero-mesh {
          background:
            radial-gradient(60rem 36rem at 85% -5%, rgba(37, 99, 235, 0.12), transparent 60%),
            radial-gradient(50rem 30rem at 10% 10%, rgba(16, 185, 129, 0.09), transparent 55%),
            radial-gradient(40rem 24rem at 50% 90%, rgba(99, 102, 241, 0.06), transparent 60%),
            #F7F8FA;
        }
        .grid-dots {
          background-image: radial-gradient(rgba(15, 23, 42, 0.06) 1px, transparent 1px);
          background-size: 24px 24px;
          mask-image: radial-gradient(ellipse 75% 65% at 50% 35%, #000 35%, transparent 100%);
          -webkit-mask-image: radial-gradient(ellipse 75% 65% at 50% 35%, #000 35%, transparent 100%);
        }
        .glass-card {
          background: rgba(255, 255, 255, 0.86);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
        }
        @keyframes fadeUpSplash {
          from { opacity: 0; transform: translateY(18px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes floatSlow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
        }
        @keyframes pulseRing {
          0% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.42); }
          70% { box-shadow: 0 0 0 10px rgba(37, 99, 235, 0); }
          100% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0); }
        }
        @keyframes liveDot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(0.85); }
        }
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(14px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes shimmerMove {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        @keyframes popIn {
          from { opacity: 0; transform: scale(0.95) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .anim-fade-up { animation: fadeUpSplash 0.65s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .delay-1 { animation-delay: 0.08s; }
        .delay-2 { animation-delay: 0.16s; }
        .delay-3 { animation-delay: 0.24s; }
        .delay-4 { animation-delay: 0.32s; }
        .float-slow { animation: floatSlow 6s ease-in-out infinite; }
        .pulse-ring { animation: pulseRing 2.2s ease-out infinite; }
        .live-dot { animation: liveDot 1.6s ease-in-out infinite; }
        .pop-in { animation: popIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .slide-swap { animation: slideInRight 0.32s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .shimmer-bar {
          background: linear-gradient(90deg, #2563eb 0%, #60a5fa 50%, #10b981 100%);
          background-size: 200% 100%;
          animation: shimmerMove 3.2s linear infinite;
        }
        .progress-track-fill { transition: width 0.55s cubic-bezier(0.22, 1, 0.36, 1); }
        .tab-pill { transition: all 0.22s cubic-bezier(0.22, 1, 0.36, 1); }
        .scroll-reveal {
          opacity: 0;
          transform: translateY(20px);
          transition: opacity 0.65s cubic-bezier(0.22, 1, 0.36, 1), transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .scroll-reveal.is-visible {
          opacity: 1;
          transform: translateY(0);
        }
        .panel-collapse {
          display: grid;
          grid-template-rows: 0fr;
          opacity: 0;
          transition: grid-template-rows 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease;
        }
        .panel-collapse.is-open {
          grid-template-rows: 1fr;
          opacity: 1;
        }
        .panel-collapse-inner {
          overflow: hidden;
          min-height: 0;
        }
        @keyframes nodePulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.35); }
          50% { box-shadow: 0 0 0 6px rgba(37, 99, 235, 0); }
        }
        .node-pulse {
          animation: nodePulse 1.8s ease-in-out infinite;
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade {
          animation: fadeUp 0.2s ease-out both;
        }
      `}</style>

      {showSplash ? (
        <SplashOnboarding
          managers={managers}
          vendors={vendors}
          onEnterDashboard={(tab = 'operations') => {
            setActiveTab(tab);
            setShowSplash(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onAddManager={() => { setEditingManager(null); setManagerModalOpen(true); }}
          onEditManager={(m) => { setEditingManager(m); setManagerModalOpen(true); }}
          onToggleManager={handleToggleManager}
          onDeleteManager={(m) =>
            setConfirmState({
              title: `Delete Manager "${m.name}"?`,
              message: 'This manager card will be permanently removed from authorized senders.',
              onConfirm: () => handleDeleteManager(m.id),
            })
          }
          onAddVendor={() => { setEditingVendor(null); setVendorModalOpen(true); }}
          onEditVendor={(v) => { setEditingVendor(v); setVendorModalOpen(true); }}
          onToggleVendor={handleToggleVendor}
          onDeleteVendor={(v) =>
            setConfirmState({
              title: `Delete Vendor "${v.name}"?`,
              message: 'This vendor card will be permanently removed from your database.',
              onConfirm: () => handleDeleteVendor(v.id),
            })
          }
          onImportCsv={handleImportCsv}
          showToast={showToast}
        />
      ) : (
      <>
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-5 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-xs">
                <Activity className="w-4 h-4" />
              </div>
              <div className="leading-tight hidden sm:block">
                <div className="text-sm font-semibold text-slate-900 tracking-tight">Intelligent Spare Part Discovery and Delivery Tracking System</div>
                <div className="text-[11px] text-slate-500">Groq Agent Operations</div>
              </div>
            </div>

            <nav className="flex items-center gap-1" role="tablist">
              {[
                { key: 'operations', label: 'Operations', icon: Layers, count: analytics.activeCount },
                { key: 'vendors', label: 'Vendors', icon: Users, count: vendors.length },
                { key: 'managers', label: 'Managers', icon: ShieldCheck, count: managers.length },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.key;
                return (
                  <button
                    key={t.key}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(t.key)}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                      active ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden xs:inline sm:inline">{t.label}</span>
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 tabular-nums">
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                sseState === 'connected'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : sseState === 'error'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${sseState === 'connected' ? 'animate-pulse' : ''}`} />
              <span>{sseState === 'connected' ? 'Live' : sseState === 'error' ? 'Reconnecting' : 'Preview'}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowSplash(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden sm:inline">Intro / Setup</span>
            </button>

            {LIVE_API_ENABLED && (
              <button
                onClick={fetchDashboard}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-16 space-y-6">
        {activeTab === 'operations' && (
          <>
            {/* Analytics Summary Row */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Total Time Wasted</span>
                  <Clock className="w-4 h-4 text-rose-500" />
                </div>
                <div className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
                  {analytics.totalWastedMin} <span className="text-sm font-normal text-slate-500">mins</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">Across {incidents.length} operation(s)</div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Expected Line Reopen</span>
                  <Timer className="w-4 h-4 text-blue-600" />
                </div>
                <div className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
                  {analytics.expectedReopenIso ? formatClock(analytics.expectedReopenIso) : 'Idle'}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {analytics.activeEta != null ? `ETA ${analytics.activeEta}m from request` : 'No active delivery ETA'}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Time Saved vs Manual</span>
                  <TrendingDown className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="mt-2 text-2xl font-semibold text-emerald-700 tabular-nums">
                  {analytics.totalSavedMin} <span className="text-sm font-normal text-slate-500">mins</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Vs {MANUAL_BASELINE_MIN}m baseline{analytics.avgCloseMin ? ` (avg ${analytics.avgCloseMin}m)` : ''}
                </div>
              </div>
            </section>

            {/* Quick Incident Selector + Expand/Minimize Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
                {incidents.slice(0, 6).map((inc) => {
                  const selected = activeIncident?.id === inc.id;
                  return (
                    <button
                      key={inc.id}
                      onClick={() => setSelectedIncidentId(inc.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border whitespace-nowrap transition-all ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="font-mono">#{inc.id}</span>
                      {inc.status === 'AWAITING_VALIDATION' && <AlertCircle className={`w-3.5 h-3.5 ${selected ? 'text-amber-300' : 'text-amber-600'}`} />}
                      <span className="max-w-[140px] truncate">{inc.part_name || 'Pending part'}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button onClick={() => setAllPanels(true)} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
                  <Maximize2 className="w-3.5 h-3.5" /> Expand all
                </button>
                <button onClick={() => setAllPanels(false)} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
                  <Minimize2 className="w-3.5 h-3.5" /> Minimize all
                </button>
              </div>
            </div>

            {/* Active Incident Summary Header */}
            {activeIncident ? (
              <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                      {activeIncident.photo_path ? (
                        <img src={`${API_BASE}${activeIncident.photo_path}`} alt={activeIncident.part_name || 'Part'} className="w-full h-full object-cover" />
                      ) : (
                        <Package className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-xs font-mono font-semibold text-slate-500">LD-{activeIncident.id}</span>
                        <StatusBadge status={activeIncident.status} />
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          Qty: {activeIncident.quantity ?? 'Missing'}
                        </span>
                      </div>
                      <h1 className="text-base sm:text-lg font-semibold text-slate-900 break-words">
                        {activeIncident.part_name || 'Unspecified Part — waiting for manager'}
                      </h1>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3.5 h-3.5" />
                          {matchedManager ? `${matchedManager.name} (${(matchedManager.role || '').replace(/_/g, ' ')})` : activeIncident.manager_chat_id}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          Elapsed: {formatDuration(elapsedMs)}
                        </span>
                        {selectedVendor && (
                          <span className="inline-flex items-center gap-1 text-blue-700 font-medium">
                            <Truck className="w-3.5 h-3.5" />
                            {selectedVendor.name || selectedVendor.vendor_name}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Backend Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {activeIncident.status === 'AWAITING_VALIDATION' && (
                      <button
                        onClick={() => handleProceedIncident(activeIncident.id)}
                        disabled={!canProceedValidation}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Proceed to P1 Vendors</span>
                      </button>
                    )}
                    {activeIncident.status === 'AWAITING_SHIP_PHOTO' && !LIVE_API_ENABLED && (
                      <button onClick={() => handleSimulateShipPhoto(activeIncident.id)} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-violet-700 bg-violet-50 border border-violet-200 rounded-lg hover:bg-violet-100">
                        <Camera className="w-3.5 h-3.5" />
                        <span>Simulate Ship Photo</span>
                      </button>
                    )}
                    {activeIncident.status === 'IN_TRANSIT' && !LIVE_API_ENABLED && (
                      <button onClick={() => handleSimulateGpsMove(activeIncident.id)} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100">
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Simulate GPS Move</span>
                      </button>
                    )}
                    {['IN_TRANSIT', 'READY_TO_CLOSE'].includes(activeIncident.status) && (
                      <button onClick={() => handleCloseIncident(activeIncident.id)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Close Operation</span>
                      </button>
                    )}
                    {!isTerminalStatus(activeIncident.status) && (
                      <button onClick={() => handleStopIncident(activeIncident.id)} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Stop</span>
                      </button>
                    )}
                    {isTerminalStatus(activeIncident.status) && (
                      <button
                        onClick={() =>
                          setConfirmState({
                            title: `Delete Operation #${activeIncident.id}?`,
                            message: 'This permanently removes the incident, outreach history, and logs from the database.',
                            onConfirm: () => handleDeleteIncident(activeIncident.id),
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>

                {activeIncident.status === 'AWAITING_VALIDATION' && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-semibold">Validation gate active:</span>{' '}
                      {canProceedValidation
                        ? `Ready to alert Priority 1 vendors for "${activeIncident.part_name}" (Qty: ${activeIncident.quantity}). Manager can reply YES on WhatsApp or click Proceed above.`
                        : 'Missing valid tool/part name or quantity. Waiting for the manager to reply on WhatsApp before contacting vendors.'}
                    </div>
                  </div>
                )}
              </section>
            ) : (
              <section className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                <Package className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-800">No operations recorded</p>
                <p className="text-xs text-slate-500 mt-1">Send a part photo from an authorized manager WhatsApp account to begin.</p>
              </section>
            )}

            {/* Main 2-Column Workspace */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left Column: Minimizable Trackers, Queue, Analytics, Past Ops */}
              <div className="xl:col-span-8 space-y-5">
                {activeIncident && (
                  <>
                    <CollapsibleSection
                      id="agent-tracker"
                      icon={Bot}
                      iconClass="text-blue-600"
                      title="Agent Workflow Tracker"
                      badge="8 Stages · Groq + Watchdog"
                      isOpen={panels.agent}
                      onToggle={() => togglePanel('agent')}
                    >
                      <div className="p-5">
                        <AnimatedTrack steps={agentSteps} accent="blue" />
                      </div>
                    </CollapsibleSection>

                    <CollapsibleSection
                      id="manager-tracker"
                      icon={ShieldCheck}
                      iconClass="text-emerald-600"
                      title="Manager Decisions Tracker"
                      badge="6 Checkpoints"
                      isOpen={panels.manager}
                      onToggle={() => togglePanel('manager')}
                    >
                      <div className="p-5">
                        <AnimatedTrack steps={managerSteps} accent="emerald" />
                      </div>
                    </CollapsibleSection>

                    <CollapsibleSection
                      id="vendor-queue"
                      icon={MessageSquare}
                      iconClass="text-slate-700"
                      title="Ranked Vendor Queue"
                      badge={`${rankedOutreach.length} vendor(s)`}
                      isOpen={panels.queue}
                      onToggle={() => togglePanel('queue')}
                    >
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                              <th className="px-5 py-3">Vendor</th>
                              <th className="px-3 py-3">Priority</th>
                              <th className="px-3 py-3">Status</th>
                              <th className="px-3 py-3">Quote</th>
                              <th className="px-3 py-3 text-right">ETA</th>
                              <th className="px-5 py-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-sm">
                            {rankedOutreach.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                                  {activeIncident.status === 'AWAITING_VALIDATION'
                                    ? 'Vendors are not contacted until the manager validates tool name, quantity, and confirms YES.'
                                    : 'No outreach records yet.'}
                                </td>
                              </tr>
                            ) : (
                              rankedOutreach.map((row, idx) => {
                                const canSelect =
                                  row.status === 'REPLIED' &&
                                  !['AWAITING_VALIDATION', 'AWAITING_SHIP_PHOTO', 'IN_TRANSIT', 'READY_TO_CLOSE', 'CLOSED', 'CANCELLED'].includes(activeIncident.status);
                                return (
                                  <tr key={row.id} className={`hover:bg-slate-50/70 transition-colors ${row.status === 'SELECTED' ? 'bg-emerald-50/40' : ''}`}>
                                    <td className="px-5 py-3">
                                      <div className="font-medium text-slate-900 flex items-center gap-2">
                                        <span>{row.vendor_name}</span>
                                        {idx === 0 && row.status === 'REPLIED' && (
                                          <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">Top</span>
                                        )}
                                      </div>
                                      <div className="text-xs text-slate-500 font-mono">{row.phone}</div>
                                    </td>
                                    <td className="px-3 py-3 text-xs font-medium text-slate-700">P{row.priority_tier ?? row.wave}</td>
                                    <td className="px-3 py-3"><StatusBadge status={row.status} map={OUTREACH_BADGE} /></td>
                                    <td className="px-3 py-3 text-xs text-slate-600 max-w-[180px] truncate">{row.reply_text || '—'}</td>
                                    <td className="px-3 py-3 text-right font-semibold tabular-nums">{row.eta_minutes != null ? `${row.eta_minutes}m` : '—'}</td>
                                    <td className="px-5 py-3 text-right">
                                      {row.status === 'SELECTED' ? (
                                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><CheckCircle2 className="w-3.5 h-3.5" /> Selected</span>
                                      ) : canSelect ? (
                                        <button onClick={() => handleFinalizeVendor(activeIncident.id, row.vendor_id, row.vendor_name)} className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700">
                                          Finalize
                                        </button>
                                      ) : (
                                        <span className="text-xs text-slate-400">—</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </CollapsibleSection>

                    {activeIncident.tracking_token && (
                      <CollapsibleSection
                        id="gps-tracker"
                        icon={Truck}
                        iconClass="text-emerald-600"
                        title="Live GPS Delivery Tracker"
                        badge={activeIncident.first_location_moved ? 'Moving' : 'Awaiting Move'}
                        isOpen={panels.gps}
                        onToggle={() => togglePanel('gps')}
                      >
                        <div className="p-5 space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                              <div className="text-slate-500">Assigned Vendor</div>
                              <div className="mt-0.5 font-semibold text-slate-900 truncate">{selectedVendor?.name || selectedVendor?.vendor_name || '—'}</div>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                              <div className="text-slate-500">Coordinates</div>
                              <div className="mt-0.5 font-mono font-semibold text-slate-900">
                                {activeIncident.last_lat != null ? `${activeIncident.last_lat.toFixed(4)}, ${activeIncident.last_lng.toFixed(4)}` : '—'}
                              </div>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                              <div className="text-slate-500">Last Update</div>
                              <div className="mt-0.5 font-semibold text-slate-900">{formatRelative(activeIncident.last_location_update, nowMs)}</div>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {trackingUrl && (
                              <button onClick={() => copyText(trackingUrl, 'gps')} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50">
                                {copiedKey === 'gps' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>Copy Tracking Link</span>
                              </button>
                            )}
                            {activeIncident.last_lat != null && (
                              <a href={`https://www.google.com/maps?q=${activeIncident.last_lat},${activeIncident.last_lng}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50">
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Open in Maps</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </CollapsibleSection>
                    )}
                  </>
                )}

                <CollapsibleSection
                  id="analytics-trends"
                  icon={BarChart3}
                  iconClass="text-slate-700"
                  title="Analytics & Response Trends"
                  isOpen={panels.trends}
                  onToggle={() => togglePanel('trends')}
                >
                  <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <div className="text-xs font-semibold text-slate-700 mb-2">Downtime vs {MANUAL_BASELINE_MIN}m Manual Baseline</div>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={analytics.trendData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                            <defs>
                              <linearGradient id="actualFill" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                                <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                            <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#e2e8f0' }} />
                            <Area type="monotone" dataKey="baseline" stroke="#cbd5e1" strokeDasharray="4 4" fill="none" strokeWidth={1.5} name="Baseline (m)" />
                            <Area type="monotone" dataKey="actual" stroke="#2563eb" fill="url(#actualFill)" strokeWidth={2} name="Actual (m)" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-700 mb-2">Vendor Reply Time vs Quoted ETA (m)</div>
                      <div className="h-44 w-full">
                        {responseTrendData.length === 0 ? (
                          <div className="h-full flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                            No vendor responses for this incident yet.
                          </div>
                        ) : (
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={responseTrendData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                              <XAxis dataKey="vendor" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#e2e8f0' }} />
                              <Bar dataKey="replyMin" fill="#64748b" radius={[4, 4, 0, 0]} name="Reply Time (m)" />
                              <Bar dataKey="etaMin" fill="#2563eb" radius={[4, 4, 0, 0]} name="Quoted ETA (m)" />
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                      </div>
                    </div>
                  </div>
                </CollapsibleSection>

                <CollapsibleSection
                  id="past-ops"
                  icon={History}
                  iconClass="text-slate-700"
                  title="Past Operations"
                  badge={`${pastIncidents.length} archived`}
                  isOpen={panels.history}
                  onToggle={() => togglePanel('history')}
                >
                  <div className="divide-y divide-slate-100">
                    {pastIncidents.length === 0 ? (
                      <div className="px-5 py-8 text-center text-xs text-slate-500">No closed or stopped operations yet.</div>
                    ) : (
                      pastIncidents.map((inc) => (
                        <div key={inc.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <button onClick={() => setSelectedIncidentId(inc.id)} className="text-sm font-medium text-slate-900 hover:text-blue-600 truncate">
                                LD-{inc.id} · {inc.part_name || 'Part'} {inc.quantity ? `(Qty ${inc.quantity})` : ''}
                              </button>
                              <StatusBadge status={inc.status} />
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              Started {formatDateTime(inc.created_at)} {inc.closed_at ? `· Closed ${formatClock(inc.closed_at)}` : ''}
                            </div>
                          </div>
                          <button
                            onClick={() =>
                              setConfirmState({
                                title: `Delete Operation #${inc.id}?`,
                                message: 'This removes the past operation and its associated logs from the database.',
                                onConfirm: () => handleDeleteIncident(inc.id),
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </CollapsibleSection>
              </div>

              {/* Right Column: Sticky Agent Logs */}
              <div className="xl:col-span-4 xl:sticky xl:top-20">
                <CollapsibleSection
                  id="agent-logs"
                  icon={Activity}
                  iconClass="text-slate-700"
                  title="Agent Logs"
                  badge={`${filteredLogs.length}`}
                  isOpen={panels.logs}
                  onToggle={() => togglePanel('logs')}
                >
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 space-y-2.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={logSearch}
                        onChange={(e) => setLogSearch(e.target.value)}
                        placeholder="Search logs or #id..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>
                    <div className="flex items-center gap-1 overflow-x-auto">
                      <Filter className="w-3.5 h-3.5 text-slate-400 mr-1 shrink-0" />
                      {['all', 'success', 'warning', 'alert'].map((lvl) => (
                        <button
                          key={lvl}
                          onClick={() => setLogFilter(lvl)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize ${
                            logFilter === lvl ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-white'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                    {filteredLogs.length === 0 ? (
                      <div className="px-5 py-8 text-center text-xs text-slate-400">No matching logs.</div>
                    ) : (
                      filteredLogs.map((log) => {
                        const meta = LOG_META[log.level] || LOG_META.info;
                        return (
                          <div key={log.id} className="px-4 py-3 flex items-start gap-2.5 hover:bg-slate-50/60">
                            <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${meta.dot}`} />
                            <div className="min-w-0 flex-1">
                              <p className={`text-xs leading-relaxed break-words ${meta.text}`}>{log.message}</p>
                              <div className="mt-1 text-[11px] font-mono text-slate-400">
                                {formatDateTime(log.created_at)} {log.incident_id ? `· LD-${log.incident_id}` : ''}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </CollapsibleSection>
              </div>
            </div>
          </>
        )}

        {/* VENDORS TAB */}
        {activeTab === 'vendors' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input type="text" value={vendorSearch} onChange={(e) => setVendorSearch(e.target.value)} placeholder="Search vendors, phone, category..." className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
                </div>
                <select value={tierFilter} onChange={(e) => setTierFilter(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  <option value="all">All Priorities</option>
                  <option value="1">Priority 1</option>
                  <option value="2">Priority 2</option>
                  <option value="3">Priority 3</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input ref={fileInputRef} type="file" accept=".csv,.txt" onChange={handleImportCsv} className="hidden" />
                <button onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50">
                  <Upload className="w-4 h-4" /> Import CSV
                </button>
                <button onClick={() => { setEditingVendor(null); setVendorModalOpen(true); }} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700">
                  <Plus className="w-4 h-4" /> Add Vendor
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredVendors.map((v) => {
                const active = (v.active ?? 1) === 1;
                const isDummy = String(v.phone || '').toLowerCase().endsWith('@dummy.local');
                return (
                  <div key={v.id} className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs transition-all hover:shadow-md flex flex-col justify-between gap-4 ${!active ? 'opacity-65' : ''}`}>
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 truncate">{v.name}</h3>
                          <div className="mt-0.5 text-xs font-mono text-slate-500 flex items-center gap-1.5 truncate">
                            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{v.phone}</span>
                          </div>
                        </div>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${v.tier === 1 ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                          P{v.tier}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="px-2 py-0.5 rounded bg-slate-100 capitalize">{v.category || 'general'}</span>
                        <span>{Number(v.distance_km).toFixed(1)} km</span>
                        {isDummy && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px]">Placeholder</span>}
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <button onClick={() => handleToggleVendor(v.id)} role="switch" aria-checked={active} className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${active ? 'bg-emerald-600' : 'bg-slate-300'}`}>
                        <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${active ? 'translate-x-[18px]' : 'translate-x-1'}`} />
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => { setEditingVendor(v); setVendorModalOpen(true); }} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50">
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button onClick={() => setConfirmState({ title: `Delete Vendor "${v.name}"?`, message: 'This vendor card will be permanently removed from your database.', onConfirm: () => handleDeleteVendor(v.id) })} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-md hover:bg-rose-50">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* MANAGERS TAB */}
        {activeTab === 'managers' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input type="text" value={managerSearch} onChange={(e) => setManagerSearch(e.target.value)} placeholder="Search managers, phone, line..." className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
                </div>
                <select value={managerRoleFilter} onChange={(e) => setManagerRoleFilter(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  <option value="all">All Roles</option>
                  <option value="shift_manager">Shift Manager</option>
                  <option value="maintenance_lead">Maintenance Lead</option>
                  <option value="plant_head">Plant Head</option>
                </select>
              </div>
              <button onClick={() => { setEditingManager(null); setManagerModalOpen(true); }} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 shrink-0">
                <Plus className="w-4 h-4" /> Add Manager
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredManagers.map((m) => {
                const active = (m.active ?? 1) === 1;
                const isDummy = String(m.phone || '').toLowerCase().endsWith('@dummy.local');
                const handled = incidents.filter((i) => i.manager_id === m.id || i.manager_chat_id === m.phone).length;
                return (
                  <div key={m.id} className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs transition-all hover:shadow-md flex flex-col justify-between gap-4 ${!active ? 'opacity-65' : ''}`}>
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 truncate">{m.name}</h3>
                          <div className="mt-0.5 text-xs font-mono text-slate-500 flex items-center gap-1.5 truncate">
                            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{m.phone}</span>
                          </div>
                        </div>
                        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                          {active ? 'Authorized' : 'Blocked'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="px-2 py-0.5 rounded bg-slate-100 capitalize">{(m.role || 'shift_manager').replace(/_/g, ' ')}</span>
                        <span>{m.assigned_line || 'No line'}</span>
                        <span>· {handled} incident(s)</span>
                        {isDummy && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px]">Placeholder</span>}
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <button onClick={() => handleToggleManager(m.id)} role="switch" aria-checked={active} className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${active ? 'bg-emerald-600' : 'bg-slate-300'}`}>
                        <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${active ? 'translate-x-[18px]' : 'translate-x-1'}`} />
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => { setEditingManager(m); setManagerModalOpen(true); }} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50">
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button onClick={() => setConfirmState({ title: `Delete Manager "${m.name}"?`, message: 'This manager card will be permanently removed from authorized senders.', onConfirm: () => handleDeleteManager(m.id) })} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-md hover:bg-rose-50">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      </>
      )}

      <VendorModal isOpen={vendorModalOpen} onClose={() => { setVendorModalOpen(false); setEditingVendor(null); }} initialVendor={editingVendor} onSave={handleSaveVendor} />
      <ManagerModal isOpen={managerModalOpen} onClose={() => { setManagerModalOpen(false); setEditingManager(null); }} initialManager={editingManager} onSave={handleSaveManager} />
      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => setConfirmState(null)}
      />
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}