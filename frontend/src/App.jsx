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
  UserPlus,
  Workflow,
  Building2,
  MapPin,
  Mail,
  Globe,
  Factory,
  BadgeCheck,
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

const DASHBOARD_CACHE_KEY = 'spare_part_dashboard_cache_v1';

function loadDashboardCache() {
  try {
    const raw = window.localStorage.getItem(DASHBOARD_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.incidents) ? parsed : null;
  } catch {
    return null;
  }
}

function saveDashboardCache(data) {
  try {
    window.localStorage.setItem(DASHBOARD_CACHE_KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable: ignore */
  }
}

/**
 * ============================================================================
 * PREVIEW SEED DATA (Matches updated main.py + AWAITING_VALIDATION + quantity)
 * ============================================================================
 */
const INITIAL_VENDORS = [
  { id: 1, name: 'Sharma Bearing House', phone: '919822014501@c.us', category: 'mechanical', distance_km: 2.0, tier: 1, active: 1 },
  { id: 2, name: 'Kothrud Industrial Supplies', phone: '919860327718@c.us', category: 'mechanical', distance_km: 4.5, tier: 1, active: 1 },
  { id: 3, name: 'Bhosari Engineering Stores', phone: '919890455632@c.us', category: 'mechanical', distance_km: 6.5, tier: 2, active: 1 },
  { id: 4, name: 'Chakan Electricals', phone: '919921068840@c.us', category: 'electrical', distance_km: 8.0, tier: 2, active: 1 },
];

const INITIAL_MANAGERS = [
  { id: 1, name: 'Rohan Patil', phone: '919175802219@c.us', role: 'shift_manager', assigned_line: 'Line 1', active: 1 },
  { id: 2, name: 'Anjali Deshmukh', phone: '919767134405@c.us', role: 'plant_head', assigned_line: 'All Lines', active: 1 },
];

function createSeedState() {
  const now = Date.now();
  const minAgo = (m) => new Date(now - m * 60_000).toISOString();

  const incidents = [
    {
      id: 105,
      manager_id: 1,
      manager_chat_id: '919175802219@c.us',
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
      manager_chat_id: '919175802219@c.us',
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
        { id: 41, incident_id: 104, vendor_id: 1, vendor_name: 'Sharma Bearing House', phone: '919822014501@c.us', distance_km: 2.0, wave: 1, priority_tier: 1, status: 'REPLIED', reply_text: 'YES 22 mins, ready at counter', eta_minutes: 22, sent_at: minAgo(5.8), replied_at: minAgo(4.1) },
        { id: 42, incident_id: 104, vendor_id: 2, vendor_name: 'Kothrud Industrial Supplies', phone: '919860327718@c.us', distance_km: 4.5, wave: 1, priority_tier: 1, status: 'REPLIED', reply_text: 'YES available, dispatch in 35 mins', eta_minutes: 35, sent_at: minAgo(5.8), replied_at: minAgo(2.9) },
        { id: 43, incident_id: 104, vendor_id: 3, vendor_name: 'Bhosari Engineering Stores', phone: '919890455632@c.us', distance_km: 6.5, wave: 2, priority_tier: 2, status: 'REPLIED', reply_text: 'YES 28 mins backup stock', eta_minutes: 28, sent_at: minAgo(3.8), replied_at: minAgo(2.2) },
      ],
    },
    {
      id: 103,
      manager_id: 1,
      manager_chat_id: '919175802219@c.us',
      part_name: 'Proximity Sensor M12 NPN (Conveyor B)',
      quantity: 3,
      photo_path: null,
      ship_photo_path: '/ship_sample.jpg',
      status: 'READY_TO_CLOSE',
      selected_vendor_id: 4,
      confirmed_by: 'Rohan Patil',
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
        { id: 31, incident_id: 103, vendor_id: 1, vendor_name: 'Sharma Bearing House', phone: '919822014501@c.us', distance_km: 2.0, wave: 1, priority_tier: 1, status: 'NO_REPLY', reply_text: null, eta_minutes: null, sent_at: minAgo(26.5), replied_at: null },
        { id: 32, incident_id: 103, vendor_id: 4, vendor_name: 'Chakan Electricals', phone: '919921068840@c.us', distance_km: 8.0, wave: 2, priority_tier: 2, status: 'SELECTED', reply_text: 'In stock, ETA 18 mins', eta_minutes: 18, sent_at: minAgo(24.5), replied_at: minAgo(22.1) },
      ],
    },
    {
      id: 102,
      manager_id: 2,
      manager_chat_id: '919767134405@c.us',
      part_name: 'Pneumatic Cylinder Seal Kit 50mm',
      quantity: 2,
      photo_path: null,
      ship_photo_path: '/ship_sample.jpg',
      status: 'CLOSED',
      selected_vendor_id: 1,
      confirmed_by: 'Anjali Deshmukh',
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
        { id: 21, incident_id: 102, vendor_id: 1, vendor_name: 'Sharma Bearing House', phone: '919822014501@c.us', distance_km: 2.0, wave: 1, priority_tier: 1, status: 'SELECTED', reply_text: 'YES 24 mins', eta_minutes: 24, sent_at: minAgo(144), replied_at: minAgo(142.2) },
      ],
    },
    {
      id: 101,
      manager_id: 1,
      manager_chat_id: '919175802219@c.us',
      part_name: 'V-Belt B-52 (Compressor Drive)',
      quantity: 4,
      photo_path: null,
      ship_photo_path: '/ship_sample.jpg',
      status: 'CLOSED',
      selected_vendor_id: 2,
      confirmed_by: 'Rohan Patil',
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
        { id: 11, incident_id: 101, vendor_id: 2, vendor_name: 'Kothrud Industrial Supplies', phone: '919860327718@c.us', distance_km: 4.5, wave: 1, priority_tier: 1, status: 'SELECTED', reply_text: 'YES 30 mins', eta_minutes: 30, sent_at: minAgo(298), replied_at: minAgo(295.4) },
      ],
    },
  ];

  const logs = [
    { id: 8, incident_id: 105, message: 'Request #105 held in AWAITING_VALIDATION (part="Deep Groove Ball Bearing 6205-2RS", qty=2). Waiting for manager YES.', level: 'info', created_at: minAgo(1.2) },
    { id: 7, incident_id: 104, message: 'Blocked manager-like command from Kothrud Industrial Supplies via Groq role check.', level: 'warning', created_at: minAgo(1.5) },
    { id: 6, incident_id: 104, message: '1m quote window closed. Ranked 3 responders by priority & lowest ETA; sent list to manager.', level: 'info', created_at: minAgo(1.2) },
    { id: 5, incident_id: 104, message: 'Sharma Bearing House quoted 22m ("YES 22 mins, ready at counter").', level: 'success', created_at: minAgo(4.1) },
    { id: 4, incident_id: 103, message: 'First real GPS movement detected (>30m)! Ready for manager to close operation.', level: 'success', created_at: minAgo(0.8) },
    { id: 3, incident_id: 103, message: 'Dispatch photo received from Chakan Electricals. Live GPS link sent.', level: 'success', created_at: minAgo(16.0) },
    { id: 2, incident_id: 102, message: 'Operation #102 completed & closed by Anjali Deshmukh (33m total).', level: 'success', created_at: minAgo(112) },
    { id: 1, incident_id: 101, message: 'Operation #101 completed & closed by Rohan Patil (41m total).', level: 'success', created_at: minAgo(258) },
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
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. 919822014501@c.us" className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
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
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. 919175802219@c.us" className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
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
 * INTRODUCTORY SPLASH SCREEN
 * ============================================================================
 */

/* ---- WhatsApp agent demo: one master timeline (ms) drives every element ---- */
const DEMO_LOOP_MS = 24000;
const DEMO_T = {
  photoTypeFrom: 300,
  photo: 1600,
  typing1: [2500, 3300],
  confirm: 3300,
  tap1: 4900,
  yes: 5200,
  typing2: [5900, 6500],
  ack: 6500,
  suppliers: 7000,
  typing3: [11000, 11700],
  rank: 11700,
  tap2: 13300,
  approve: 13600,
  typing4: [14300, 14900],
  track: 14900,
  trackEnd: 20400,
  delivered: 20800,
};
const DEMO_SCENES = [
  { label: 'Request', start: 0, rest: 5400 },
  { label: 'Find', start: 5800, rest: 10900 },
  { label: 'Approve', start: 11000, rest: 13900 },
  { label: 'Track', start: 14300, rest: 21500 },
];
const DEMO_SUPPLIERS = [
  { name: 'Sharma Bearing House', km: '2.0', eta: 22, replyAt: 8600 },
  { name: 'Bhosari Engineering Stores', km: '6.5', eta: 28, replyAt: 9500 },
  { name: 'Kothrud Industrial Supplies', km: '4.5', eta: 35, replyAt: 10200 },
];
const DEMO_MESSAGES = [
  { id: 'photo', from: 'me', at: DEMO_T.photo, kind: 'photo', time: '10:42' },
  { id: 'confirm', from: 'agent', at: DEMO_T.confirm, kind: 'confirm', time: '10:42' },
  { id: 'yes', from: 'me', at: DEMO_T.yes, kind: 'text', text: 'Yes, confirm', time: '10:43' },
  { id: 'ack', from: 'agent', at: DEMO_T.ack, kind: 'text', text: 'Confirmed. Contacting nearby suppliers now.', time: '10:43' },
  { id: 'suppliers', from: 'agent', at: DEMO_T.suppliers, kind: 'suppliers', time: '10:43' },
  { id: 'rank', from: 'agent', at: DEMO_T.rank, kind: 'rank', time: '10:46' },
  { id: 'approve', from: 'me', at: DEMO_T.approve, kind: 'text', text: 'Approve fastest', time: '10:46' },
  { id: 'track', from: 'agent', at: DEMO_T.track, kind: 'track', time: '10:47' },
  { id: 'done', from: 'agent', at: DEMO_T.delivered, kind: 'done', time: '11:09' },
];
const DEMO_TYPING = [DEMO_T.typing1, DEMO_T.typing2, DEMO_T.typing3, DEMO_T.typing4];
const DEMO_CAPTION = 'Bearing 6205-2RS broke on Line 3. Need 2, urgent.';
const DEMO_CHIPS = [
  [{ icon: Camera, text: 'Photo received' }, { icon: ShieldCheck, text: 'Manager verified' }],
  [{ icon: Send, text: '3 suppliers pinged' }, { icon: Clock, text: 'Fastest 22 min' }],
  [{ icon: ListOrdered, text: 'Ranked by ETA' }, { icon: TrendingDown, text: `${MANUAL_BASELINE_MIN - 22} min saved` }],
  [{ icon: Navigation, text: 'Live GPS' }, { icon: CheckCircle2, text: 'Movement verified' }],
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const demoSceneAt = (t) => {
  let idx = 0;
  DEMO_SCENES.forEach((s, i) => { if (t >= s.start) idx = i; });
  return idx;
};
const bezierPoint = (pts, p) => {
  const u = 1 - p;
  const [a, b, c, d] = pts;
  return [
    u * u * u * a[0] + 3 * u * u * p * b[0] + 3 * u * p * p * c[0] + p * p * p * d[0],
    u * u * u * a[1] + 3 * u * u * p * b[1] + 3 * u * p * p * c[1] + p * p * p * d[1],
  ];
};
const ROUTE_PTS = [[26, 94], [84, 116], [124, 8], [214, 30]];

function BearingArt({ uid = 'b' }) {
  const balls = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2;
    return [50 + Math.cos(a) * 25.5, 50 + Math.sin(a) * 25.5];
  });
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-o`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e2e8f0" />
          <stop offset="1" stopColor="#64748b" />
        </linearGradient>
        <radialGradient id={`${uid}-s`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#94a3b8" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="45" fill={`url(#${uid}-o)`} />
      <circle cx="50" cy="50" r="35" fill="#0f172a" />
      {balls.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="6.2" fill={`url(#${uid}-s)`} />
      ))}
      <circle cx="50" cy="50" r="18" fill={`url(#${uid}-o)`} />
      <circle cx="50" cy="50" r="8.5" fill="#0b141a" />
    </svg>
  );
}

function Ticks({ age }) {
  const delivered = age > 450;
  const read = age > 1100;
  return (
    <svg viewBox="0 0 18 11" className="h-[10px] w-[15px] transition-colors duration-300" fill="none" stroke={read ? '#53bdeb' : 'rgba(255,255,255,0.55)'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 5.8 4.2 9 10.2 2.2" />
      {delivered && <path d="M7 7.7 8.2 9 15.2 2.2" />}
    </svg>
  );
}

function TapRipple({ at, t }) {
  const age = t - at;
  if (age < 0 || age > 700) return null;
  return <span key={at} className="sx-ripple pointer-events-none absolute left-1/2 top-1/2 h-10 w-10 rounded-full bg-sky-300/40" />;
}

function WaButtons({ items, tapAt, t }) {
  return (
    <div className="mt-2 border-t border-white/10">
      {items.map((label, i) => {
        const primary = i === 0;
        const pressed = primary && t >= tapAt && t < tapAt + 450;
        return (
          <div
            key={label}
            className={`relative overflow-hidden py-2 text-center text-[12.5px] font-medium transition-colors duration-200 ${i > 0 ? 'border-t border-white/10' : ''} ${
              pressed ? 'bg-white/10 text-sky-200' : 'text-[#53bdeb]'
            }`}
          >
            {primary && <TapRipple at={tapAt} t={t} />}
            {label}
          </div>
        );
      })}
    </div>
  );
}

function ConfirmCard({ t }) {
  const confirmed = t >= DEMO_T.tap1 + 250;
  return (
    <div className="w-[216px]">
      <div className="flex items-center gap-2.5 rounded-xl bg-black/25 p-2">
        <div className="h-11 w-11 shrink-0 rounded-lg bg-slate-900/60 p-1.5"><BearingArt uid="c" /></div>
        <div className="min-w-0 leading-tight">
          <div className="text-[12px] font-semibold text-white">Ball Bearing 6205-2RS</div>
          <div className="mt-0.5 text-[11px] text-white/60">Qty 2 · Line 3</div>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[11.5px] text-white/80">
        {confirmed ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> : <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />}
        {confirmed ? 'Confirmed by manager' : 'Manager verified. Confirm this part?'}
      </div>
      <WaButtons items={['Yes, confirm', 'Edit']} tapAt={DEMO_T.tap1} t={t} />
    </div>
  );
}

function SuppliersCard({ t }) {
  return (
    <div className="w-[216px]">
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-white/60">
        <span>Nearby suppliers</span>
        <span className="rounded-full bg-white/10 px-1.5 py-px text-[10px] normal-case tracking-normal text-white/70">Priority 1 + 2</span>
      </div>
      <div className="space-y-1.5">
        {DEMO_SUPPLIERS.map((s, i) => {
          const sentAt = DEMO_T.suppliers + 250 + i * 350;
          const sent = t >= sentAt;
          const replied = t >= s.replyAt;
          return (
            <div
              key={s.name}
              className={`flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors duration-500 ${replied ? 'bg-emerald-400/15' : 'bg-black/25'}`}
            >
              <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-colors duration-500 ${replied ? 'bg-emerald-400 text-slate-900' : 'bg-white/10 text-white/70'}`}>
                {s.name[0]}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-[11.5px] font-medium text-white">{s.name}</div>
                <div className="text-[10px] text-white/50">{s.km} km</div>
              </div>
              <div className="shrink-0 text-right">
                {replied ? (
                  <div className="pop-in text-[11px] font-semibold text-emerald-300">{s.eta} min</div>
                ) : sent ? (
                  <div className="flex items-center gap-[3px] pr-1">
                    {[0, 1, 2].map((d) => (
                      <span key={d} className="sx-dot h-1 w-1 rounded-full bg-white/60" style={{ animationDelay: `${d * 0.15}s` }} />
                    ))}
                  </div>
                ) : (
                  <div className="text-[10px] text-white/30">queued</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RankCard({ t }) {
  const grown = t >= DEMO_T.rank + 350;
  const approved = t >= DEMO_T.tap2 + 250;
  const ranked = [...DEMO_SUPPLIERS].sort((a, b) => a.eta - b.eta);
  return (
    <div className="w-[216px]">
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/60">Fastest first</div>
      <div className="space-y-1.5">
        {ranked.map((s, i) => (
          <div key={s.name} className={`rounded-xl px-2.5 py-1.5 ${i === 0 ? 'bg-emerald-400/20 ring-1 ring-emerald-300/40' : 'bg-black/25'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className={`text-[10px] font-bold tabular-nums ${i === 0 ? 'text-emerald-300' : 'text-white/40'}`}>{i + 1}</span>
                <span className="truncate text-[11.5px] font-medium text-white">{s.name}</span>
              </div>
              <span className={`shrink-0 text-[11px] font-semibold tabular-nums ${i === 0 ? 'text-emerald-300' : 'text-white/70'}`}>{s.eta} min</span>
            </div>
            <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full ${i === 0 ? 'bg-emerald-400' : 'bg-white/40'}`}
                style={{ width: grown ? `${(s.eta / 35) * 100}%` : '0%', transition: `width 900ms cubic-bezier(0.22,1,0.36,1) ${i * 120}ms` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-white/80">
        {approved ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> : <Clock className="h-3.5 w-3.5 text-amber-300" />}
        {approved ? 'Approved' : 'Waiting for your approval'}
      </div>
      <WaButtons items={['Approve fastest', 'See all quotes']} tapAt={DEMO_T.tap2} t={t} />
    </div>
  );
}

function TrackCard({ t }) {
  const p = clamp01((t - DEMO_T.track - 300) / (DEMO_T.trackEnd - DEMO_T.track - 300));
  const [x, y] = bezierPoint(ROUTE_PTS, p);
  const minsLeft = p >= 1 ? 0 : Math.max(1, Math.round(22 * (1 - p)));
  const arrived = p >= 1;
  return (
    <div className="w-[216px]">
      <div className="mb-1.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/60">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-400 live-dot" /> Live tracking
        </div>
        <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold tabular-nums transition-colors duration-500 ${arrived ? 'bg-emerald-400 text-slate-900' : 'bg-white/10 text-white'}`}>
          {arrived ? 'Arrived' : `${minsLeft} min`}
        </span>
      </div>
      <div className="overflow-hidden rounded-xl bg-[#10222a] ring-1 ring-white/10">
        <svg viewBox="0 0 240 120" className="block h-auto w-full" aria-hidden="true">
          <rect width="240" height="120" fill="#10222a" />
          <path d="M-10 60 C 40 40 90 90 140 66 S 220 70 250 50" stroke="#16384a" strokeWidth="14" fill="none" />
          {[[8, 10, 34, 18], [52, 14, 26, 24], [160, 78, 40, 24], [204, 60, 28, 18], [96, 92, 36, 18], [18, 62, 22, 16], [128, 6, 24, 14]].map(([bx, by, bw, bh], i) => (
            <rect key={i} x={bx} y={by} width={bw} height={bh} rx="3" fill="rgba(255,255,255,0.04)" />
          ))}
          {[24, 52, 80].map((ly) => <line key={ly} x1="0" x2="240" y1={ly} y2={ly} stroke="rgba(255,255,255,0.05)" />)}
          {[40, 100, 160, 210].map((lx) => <line key={lx} y1="0" y2="120" x1={lx} x2={lx} stroke="rgba(255,255,255,0.05)" />)}
          <path d="M26 94 C 84 116 124 8 214 30" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.5" strokeDasharray="2 5" strokeLinecap="round" />
          <path d="M26 94 C 84 116 124 8 214 30" fill="none" stroke="#34d399" strokeWidth="3" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - p * 100} />
          <circle cx="26" cy="94" r="5" fill="#0b141a" stroke="#34d399" strokeWidth="2" />
          <g>
            <circle cx="214" cy="30" r="9" fill="rgba(56,189,248,0.2)" className="sx-pulse" style={{ transformOrigin: '214px 30px' }} />
            <circle cx="214" cy="30" r="5" fill="#38bdf8" stroke="#0b141a" strokeWidth="2" />
          </g>
          <g style={{ transform: `translate(${x}px, ${y}px)`, transition: 'transform 90ms linear' }}>
            {!arrived && <circle r="10" fill="rgba(255,255,255,0.18)" className="sx-pulse" />}
            <circle r="5.5" fill="#ffffff" stroke="#0b141a" strokeWidth="2" />
          </g>
        </svg>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
        <span className="truncate text-white/70">Sharma Bearing House</span>
        {p > 0.12 && (
          <span className="pop-in inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
            <Check className="h-2.5 w-2.5" /> Movement verified
          </span>
        )}
      </div>
    </div>
  );
}

function DoneCard() {
  return (
    <div className="w-[200px]">
      <div className="flex items-start gap-2">
        <CheckCircle2 className="mt-px h-4 w-4 shrink-0 text-slate-900" />
        <div className="text-[12.5px] font-semibold leading-snug text-slate-900">Part delivered. Line 3 is back up.</div>
      </div>
      <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-slate-900/10 px-2 py-0.5 text-[10.5px] font-semibold text-slate-900">
        <TrendingDown className="h-3 w-3" /> {MANUAL_BASELINE_MIN - 22} min saved vs manual
      </div>
    </div>
  );
}

function ChatBubble({ m, t }) {
  const me = m.from === 'me';
  const age = t - m.at;
  const accent = m.kind === 'done';
  const body = (() => {
    switch (m.kind) {
      case 'photo':
        return (
          <div className="w-[200px]">
            <div className="sx-sheen-host relative mb-1.5 flex h-[112px] items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#1b3a3a] via-[#12262b] to-[#0b141a]">
              <div className="h-[84px] w-[84px] drop-shadow-[0_8px_16px_rgba(0,0,0,0.5)]"><BearingArt uid="p" /></div>
              {['left-2 top-2 border-l-2 border-t-2', 'right-2 top-2 border-r-2 border-t-2', 'left-2 bottom-2 border-b-2 border-l-2', 'right-2 bottom-2 border-b-2 border-r-2'].map((c) => (
                <span key={c} className={`absolute h-3 w-3 rounded-[2px] border-white/70 ${c}`} />
              ))}
              <span className="sx-sheen absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
            </div>
            <div className="text-[12.5px] leading-snug text-white">{DEMO_CAPTION}</div>
          </div>
        );
      case 'confirm': return <ConfirmCard t={t} />;
      case 'suppliers': return <SuppliersCard t={t} />;
      case 'rank': return <RankCard t={t} />;
      case 'track': return <TrackCard t={t} />;
      case 'done': return <DoneCard />;
      default: return <div className="text-[12.5px] leading-snug">{m.text}</div>;
    }
  })();

  return (
    <div className={`sx-row ${age < 1200 ? 'sx-row-fresh' : ''}`}>
      <div className={`flex px-3 pb-1.5 ${me ? 'justify-end' : 'justify-start'}`}>
        <div
          className={`relative rounded-2xl px-2.5 pb-1.5 pt-2 shadow-[0_1px_1px_rgba(0,0,0,0.3)] ${
            me ? 'rounded-br-[5px] bg-[#005c4b] text-white' : accent ? 'rounded-bl-[5px] bg-emerald-400 text-slate-900' : 'rounded-bl-[5px] bg-[#202c33] text-slate-100'
          } ${age < 1200 ? 'sx-bubble-fresh' : ''}`}
        >
          {body}
          <div className={`mt-0.5 flex items-center justify-end gap-1 text-[9.5px] ${accent ? 'text-slate-700' : 'text-white/50'}`}>
            {m.time}
            {me && <Ticks age={age} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function PhoneScreen({ t }) {
  const sceneIdx = demoSceneAt(t);
  const typing = DEMO_TYPING.some(([a, b]) => t >= a && t < b);
  const composing = t >= DEMO_T.photoTypeFrom && t < DEMO_T.photo;
  const composeText = composing
    ? DEMO_CAPTION.slice(0, Math.ceil(((t - DEMO_T.photoTypeFrom) / (DEMO_T.photo - DEMO_T.photoTypeFrom)) * DEMO_CAPTION.length))
    : '';
  const visible = DEMO_MESSAGES.filter((m) => t >= m.at);

  return (
    <div className="relative h-[580px] overflow-hidden rounded-[36px] bg-[#0b141a]">
      {/* Status bar */}
      <div className="absolute inset-x-0 top-0 z-20 flex h-9 items-end justify-between px-7 pb-0.5 text-[11px] font-semibold text-white">
        <span className="tabular-nums">10:4{t < 5800 ? 2 : t < 14300 ? 3 : 7}</span>
        <span className="flex items-center gap-1.5 text-white">
          <svg viewBox="0 0 18 12" className="h-[9px] w-[14px]" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" /><rect x="10" y="3" width="3" height="9" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
          <svg viewBox="0 0 26 12" className="h-[10px] w-[20px]" fill="none" stroke="currentColor" strokeWidth="1"><rect x="0.5" y="0.5" width="21" height="11" rx="3.2" opacity="0.5" /><rect x="2" y="2" width="15" height="8" rx="2" fill="currentColor" stroke="none" /><rect x="23" y="4" width="2" height="4" rx="1" fill="currentColor" stroke="none" opacity="0.5" /></svg>
        </span>
      </div>
      <div className="absolute left-1/2 top-[9px] z-30 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-black" />

      {/* WhatsApp header */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 bg-[#1f2c34] px-3 pb-2.5 pt-11 shadow-[0_6px_16px_rgba(0,0,0,0.35)]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-white/80" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        <div className="relative shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white"><Bot className="h-[18px] w-[18px]" /></div>
          <span className="absolute -bottom-px -right-px h-2.5 w-2.5 rounded-full border-2 border-[#1f2c34] bg-emerald-400" />
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex items-center gap-1 text-[13px] font-semibold text-white">
            <span className="truncate">Agent that works for you</span>
            <CheckCircle2 className="h-3 w-3 shrink-0 fill-sky-400 text-[#1f2c34]" />
          </div>
          <div className={`text-[10.5px] transition-colors duration-300 ${typing ? 'text-emerald-300' : 'text-white/55'}`}>{typing ? 'typing…' : 'online'}</div>
        </div>
        <span key={sceneIdx} className="sx-chip-swap shrink-0 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
          {DEMO_SCENES[sceneIdx].label}
        </span>
        <Phone className="h-[17px] w-[17px] shrink-0 text-white/70" />
      </div>

      {/* Conversation */}
      <div
        className="absolute inset-x-0 bottom-[58px] top-[88px] flex flex-col justify-end overflow-hidden"
        style={{
          backgroundColor: '#0b141a',
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), radial-gradient(120% 70% at 50% 0%, rgba(16,185,129,0.06), transparent 60%)',
          backgroundSize: '18px 18px, 100% 100%',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 34px)',
          maskImage: 'linear-gradient(to bottom, transparent 0, #000 34px)',
        }}
      >
        <div className="flex justify-center pb-2">
          <span className="rounded-lg bg-[#1f2c34] px-2.5 py-0.5 text-[10px] font-medium text-white/60">Today</span>
        </div>
        {visible.map((m) => <ChatBubble key={m.id} m={m} t={t} />)}
        {typing && (
          <div className="sx-row sx-row-fresh">
            <div className="flex justify-start px-3 pb-1.5">
              <div className="flex items-center gap-[4px] rounded-2xl rounded-bl-[5px] bg-[#202c33] px-3 py-3">
                {[0, 1, 2].map((d) => (
                  <span key={d} className="sx-dot h-1.5 w-1.5 rounded-full bg-white/60" style={{ animationDelay: `${d * 0.16}s` }} />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex items-center gap-2 bg-[#0b141a] px-2.5 pb-4 pt-2">
        <div className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#1f2c34] px-3.5">
          <span className={`min-w-0 flex-1 truncate text-[12px] ${composing ? 'text-white' : 'text-white/40'}`}>
            {composing ? composeText : 'Message'}
            {composing && <span className="sx-caret ml-px inline-block h-3 w-px translate-y-[2px] bg-emerald-300" />}
          </span>
          <Camera className="h-4 w-4 shrink-0 text-white/50" />
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_0_0_rgba(16,185,129,0.5)]">
          {composing ? <Send className="h-4 w-4" /> : <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>}
        </div>
      </div>
    </div>
  );
}

function PhoneMockup() {
  const reducedMotion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );
  const [t, setT] = useState(reducedMotion ? DEMO_SCENES[2].rest : 0);
  const originRef = useRef(typeof performance !== 'undefined' ? performance.now() : 0);

  useEffect(() => {
    if (reducedMotion) return undefined;
    let raf;
    let last = 0;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 40) return;
      last = now;
      setT((now - originRef.current) % DEMO_LOOP_MS);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reducedMotion]);

  const jump = (i) => {
    if (reducedMotion) {
      setT(DEMO_SCENES[i].rest);
      return;
    }
    originRef.current = performance.now() - DEMO_SCENES[i].start;
    setT(DEMO_SCENES[i].start);
  };

  const sceneIdx = demoSceneAt(t);
  const chips = DEMO_CHIPS[sceneIdx];
  const sceneEnd = DEMO_SCENES[sceneIdx + 1] ? DEMO_SCENES[sceneIdx + 1].start : DEMO_LOOP_MS;
  const sceneProgress = clamp01((t - DEMO_SCENES[sceneIdx].start) / (sceneEnd - DEMO_SCENES[sceneIdx].start));
  const wrapFade = t > DEMO_LOOP_MS - 700 ? 'opacity-0' : 'opacity-100';

  return (
    <div className="relative mx-auto w-[292px] sm:w-[312px]">
      {/* Sonar rings + glow */}
      <div className="pointer-events-none absolute left-1/2 top-[44%] -z-10 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="sx-ring absolute inset-0 rounded-full border border-emerald-300/30" style={{ animationDelay: `${i * 1.6}s` }} />
        ))}
        <span className="sx-halo absolute inset-6 rounded-full" />
      </div>

      <div className="sx-float relative">
        {/* Hardware buttons */}
        <span className="absolute -left-[3px] top-[110px] h-9 w-[3px] rounded-l bg-slate-700" aria-hidden="true" />
        <span className="absolute -left-[3px] top-[160px] h-14 w-[3px] rounded-l bg-slate-700" aria-hidden="true" />
        <span className="absolute -right-[3px] top-[140px] h-20 w-[3px] rounded-r bg-slate-700" aria-hidden="true" />

        <div className="relative rounded-[46px] bg-gradient-to-b from-slate-600 via-slate-800 to-slate-900 p-[3px] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.8),0_0_0_1px_rgba(255,255,255,0.08)]">
          <div className="rounded-[43px] bg-black p-[8px]">
            <div className={`transition-opacity duration-500 ${wrapFade}`}>
              <PhoneScreen t={t} />
            </div>
          </div>
          <div className="pointer-events-none absolute inset-0 rounded-[46px] bg-gradient-to-br from-white/15 via-transparent to-transparent opacity-60" />
        </div>

        {/* Floating context chips */}
        {chips.map((c, i) => {
          const Icon = c.icon;
          return (
            <div
              key={`${sceneIdx}-${i}`}
              className={`sx-chip absolute hidden items-center gap-2 whitespace-nowrap rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_12px_30px_-8px_rgba(0,0,0,0.5)] backdrop-blur-xl md:flex ${
                i === 0 ? '-left-12 top-28 lg:-left-24' : '-right-10 bottom-44 lg:-right-24'
              }`}
              style={{ animationDelay: `${i * 140}ms` }}
            >
              <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${CHIP_TONES[sceneIdx]}`}><Icon className="h-3.5 w-3.5" /></span>
              {c.text}
            </div>
          );
        })}
      </div>

      {/* Scene stepper */}
      <div className="mt-8 grid grid-cols-4 gap-2">
        {DEMO_SCENES.map((s, i) => {
          const done = i < sceneIdx;
          const active = i === sceneIdx;
          return (
            <button key={s.label} type="button" onClick={() => jump(i)} className="group text-left" aria-label={`Show step ${i + 1}: ${s.label}`} aria-current={active ? 'step' : undefined}>
              <div className="h-[3px] overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-emerald-400" style={{ width: done ? '100%' : active ? `${sceneProgress * 100}%` : '0%' }} />
              </div>
              <div className={`mt-2 text-[11px] font-medium transition-colors ${active ? 'text-white' : 'text-white/40 group-hover:text-white/70'}`}>{s.label}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BackendNote({ onDismiss, tone = 'light' }) {
  return (
    <div
      role="status"
      className={`pop-in flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
        tone === 'dark'
          ? 'border-amber-300/30 bg-slate-900/80 text-amber-100 shadow-2xl backdrop-blur-xl'
          : 'border-amber-200 bg-amber-50 text-amber-900'
      }`}
    >
      <Database className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <p className="flex-1 leading-relaxed">
        <span className="font-semibold">Backend is off</span> due to unavailable resources. Showing the cached version.
      </p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss backend notice"
        className="shrink-0 rounded-md p-0.5 opacity-70 transition-opacity hover:opacity-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/* ---- SMIL helpers for the "Get started" illustrations ---- */
const kt = (...a) => a.map((n) => String(Math.round(n * 10000) / 10000)).join(';');
const winAnim = (t0, t1, dur) => ({
  attributeName: 'opacity',
  values: '0;0;1;1;0;0',
  keyTimes: kt(0, t0, t0 + 0.02, t1, t1 + 0.02, 1),
  dur: `${dur}s`,
  repeatCount: 'indefinite',
});

function TravelDot({ path, t0, t1, dur, color = '#ffffff', r = 3.5 }) {
  return (
    <g opacity="0">
      <circle r={r * 2.4} fill={color} opacity="0.25" />
      <circle r={r} fill={color} />
      <animateMotion path={path} dur={`${dur}s`} repeatCount="indefinite" calcMode="linear" keyPoints="0;0;1;1" keyTimes={kt(0, t0, t1, 1)} />
      <animate {...winAnim(t0 - 0.004, t1, dur)} />
    </g>
  );
}

const SvgCheck = ({ x = 0, y = 0, s = 1, color = '#052e1b', w = 1.8 }) => (
  <path d="M-3.4 0.2 L-0.9 2.8 L3.6 -2.6" transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
);
const SvgCross = ({ x = 0, y = 0, s = 1, color = '#fb7185', w = 1.8 }) => (
  <path d="M-3.4 -3.4 L3.4 3.4 M3.4 -3.4 L-3.4 3.4" transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" />
);

/* 1 - Register: company, vendors and manager roles */
function StepArtRegister() {
  const D = 7;
  const cards = [
    { x: 14, label: 'Vendor', tone: '#34d399', d: 0.6 },
    { x: 88, label: 'Vendor', tone: '#38bdf8', d: 1.2 },
    { x: 162, label: 'Manager', tone: '#c4b5fd', d: 1.8 },
  ];
  const links = ['M120 54 C 120 80, 46 72, 46 100', 'M120 54 L 120 100', 'M120 54 C 120 80, 194 72, 194 100'];
  return (
    <svg viewBox="0 0 240 160" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="sg1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>
      {links.map((d, i) => (
        <path key={d} d={d} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="3 4" strokeLinecap="round">
          <animate attributeName="stroke-dashoffset" from="14" to="0" dur="1.4s" repeatCount="indefinite" begin={`${i * 0.2}s`} />
        </path>
      ))}
      {/* company */}
      <g transform="translate(94 6)">
        <rect width="52" height="48" rx="14" fill="url(#sg1)" />
        <rect x="12" y="10" width="28" height="30" rx="3" fill="rgba(255,255,255,0.95)" />
        {[0, 1, 2].map((c) => [0, 1].map((r) => (
          <rect key={`${c}${r}`} x={16 + c * 8} y={14 + r * 8} width="5" height="5" rx="1" fill="#059669">
            <animate attributeName="opacity" values="1;0.25;1" dur="2.4s" begin={`${(c + r * 3) * 0.35}s`} repeatCount="indefinite" />
          </rect>
        )))}
        <rect x="22" y="30" width="8" height="10" rx="1.5" fill="#047857" />
      </g>
      {/* add */}
      <g transform="translate(206 24)">
        <circle r="10" fill="none" stroke="#34d399" strokeWidth="1.5">
          <animate attributeName="r" values="10;20" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.6;0" dur="1.8s" repeatCount="indefinite" />
        </circle>
        <circle r="10" fill="#34d399" />
        <path d="M-4.5 0H4.5M0 -4.5V4.5" stroke="#052e1b" strokeWidth="2" strokeLinecap="round" />
      </g>
      {/* people */}
      {cards.map((c, i) => {
        const a0 = c.d / D;
        const a1 = (c.d + 0.55) / D;
        const p0 = (c.d + 0.6) / D;
        return (
          <g key={`${c.label}${i}`} transform={`translate(${c.x} 100)`}>
            <g opacity="0">
              <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes={kt(0, a0, a1, 0.9, 0.97, 1)} dur={`${D}s`} repeatCount="indefinite" />
              <animateTransform attributeName="transform" type="translate" values="0 16;0 16;0 0;0 0;0 16;0 16" keyTimes={kt(0, a0, a1, 0.9, 0.97, 1)} dur={`${D}s`} repeatCount="indefinite" />
              <rect width="64" height="46" rx="11" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.18)" />
              <circle cx="17" cy="15" r="8" fill={c.tone} />
              <rect x="30" y="9" width="26" height="4.5" rx="2.25" fill="rgba(255,255,255,0.55)" />
              <rect x="30" y="18" width="17" height="3.5" rx="1.75" fill="rgba(255,255,255,0.22)" />
              <rect x="8" y="30" width="48" height="11" rx="5.5" fill={c.tone} opacity="0.2" />
              <text x="32" y="38.4" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={c.tone}>{c.label}</text>
              <g>
                <circle cx="60" cy="3" r="0" fill="#34d399">
                  <animate attributeName="r" values="0;0;8;6.5;6.5;0;0" keyTimes={kt(0, p0, p0 + 0.04, p0 + 0.07, 0.9, 0.97, 1)} dur={`${D}s`} repeatCount="indefinite" />
                </circle>
                <g opacity="0">
                  <animate attributeName="opacity" values="0;0;1;1;1;0;0" keyTimes={kt(0, p0 + 0.02, p0 + 0.05, p0 + 0.07, 0.9, 0.97, 1)} dur={`${D}s`} repeatCount="indefinite" />
                  <SvgCheck x={60} y={3} s={0.95} />
                </g>
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/* 2 - Request: manager sends the need over WhatsApp, operation starts */
function StepArtRequest() {
  const D = 5;
  return (
    <svg viewBox="0 0 240 160" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="sg2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#34d399" />
        </linearGradient>
      </defs>
      {/* phone */}
      <rect x="18" y="14" width="60" height="132" rx="13" fill="#0b141a" stroke="#38bdf8" strokeOpacity="0.6" strokeWidth="1.5" />
      <rect x="39" y="20" width="18" height="3.5" rx="1.75" fill="rgba(255,255,255,0.22)" />
      <rect x="26" y="38" width="30" height="14" rx="6" fill="#202c33" />
      <rect x="31" y="43" width="18" height="2.5" rx="1.25" fill="rgba(255,255,255,0.4)" />
      <g opacity="0">
        <animate {...winAnim(0.06, 0.94, D)} />
        <rect x="28" y="70" width="42" height="34" rx="9" fill="#005c4b" />
        <rect x="41" y="77" width="16" height="12" rx="2.8" fill="none" stroke="#fff" strokeWidth="1.6" />
        <rect x="45" y="74.5" width="8" height="3" rx="1" fill="#fff" />
        <circle cx="49" cy="83" r="3.2" fill="none" stroke="#fff" strokeWidth="1.5" />
        <rect x="35" y="94" width="28" height="3" rx="1.5" fill="rgba(255,255,255,0.55)" />
      </g>
      {/* message in flight */}
      <path d="M80 86 C 108 52, 138 120, 160 86" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="3 4" strokeLinecap="round">
        <animate attributeName="stroke-dashoffset" from="14" to="0" dur="1.2s" repeatCount="indefinite" />
      </path>
      <TravelDot path="M80 86 C 108 52, 138 120, 160 86" t0={0.2} t1={0.5} dur={D} color="#7dd3fc" r={4} />
      {/* agent */}
      {[0, 1.2].map((b) => (
        <circle key={b} cx="190" cy="86" r="28" fill="none" stroke="#38bdf8" strokeWidth="1.5">
          <animate attributeName="r" values="28;52" dur="2.4s" begin={`${b}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.55;0" dur="2.4s" begin={`${b}s`} repeatCount="indefinite" />
        </circle>
      ))}
      <circle cx="190" cy="86" r="28" fill="url(#sg2)" />
      <rect x="175" y="75" width="30" height="23" rx="8" fill="rgba(255,255,255,0.96)" />
      <circle cx="183" cy="85" r="2.8" fill="#0369a1"><animate attributeName="ry" values="2.8;0.4;2.8" dur="3s" repeatCount="indefinite" /></circle>
      <circle cx="197" cy="85" r="2.8" fill="#0369a1" />
      <rect x="184" y="91" width="12" height="2.2" rx="1.1" fill="#0369a1" />
      <path d="M190 75 V68" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <circle cx="190" cy="66" r="3" fill="#fff" />
      {/* started */}
      <g opacity="0">
        <animate {...winAnim(0.52, 0.94, D)} />
        <circle cx="212" cy="62" r="9" fill="#34d399" />
        <SvgCheck x={212} y={62} s={1.05} />
        <rect x="162" y="124" width="56" height="17" rx="8.5" fill="rgba(52,211,153,0.2)" />
        <text x="190" y="136" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#6ee7b7">Started</text>
      </g>
    </svg>
  );
}

/* 3 - Automate: priority vendors, fallback, manager validation, tracking */
function StepArtAutomate() {
  const D = 9;
  const vendors = [
    { y: 28, label: 'P1', fail: true },
    { y: 70, label: 'P1', fail: true },
    { y: 112, label: 'P2', fail: false },
  ];
  return (
    <svg viewBox="0 0 240 160" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="sg3" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#38bdf8" />
        </linearGradient>
        <linearGradient id="sg3b" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#34d399" />
        </linearGradient>
      </defs>
      {/* links */}
      {vendors.map((v) => (
        <path key={v.y} d={`M76 70 L162 ${v.y}`} stroke="rgba(255,255,255,0.16)" strokeWidth="1.4" strokeDasharray="3 4" fill="none" />
      ))}
      <path d="M56 50 L56 33" stroke="rgba(255,255,255,0.22)" strokeWidth="1.4" strokeDasharray="3 3" fill="none" />
      {/* manager */}
      <circle cx="56" cy="20" r="13" fill="rgba(167,139,250,0.18)" stroke="#a78bfa" strokeWidth="1.5" />
      <path d="M56 12 L63 15 V21 C63 25.5 60 28 56 29.5 C52 28 49 25.5 49 21 V15 Z" fill="none" stroke="#ddd6fe" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="56" cy="20" r="13" fill="rgba(52,211,153,0.2)" stroke="#34d399" strokeWidth="2" opacity="0">
        <animate {...winAnim(0.64, 0.95, D)} />
      </circle>
      <g opacity="0">
        <animate {...winAnim(0.64, 0.95, D)} />
        <SvgCheck x={56} y={21} s={1.15} color="#6ee7b7" w={2} />
      </g>
      {/* agent */}
      <circle cx="56" cy="70" r="26" fill="none" stroke="#a78bfa" strokeWidth="1.2">
        <animate attributeName="r" values="20;38" dur="2.6s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.5;0" dur="2.6s" repeatCount="indefinite" />
      </circle>
      <circle cx="56" cy="70" r="20" fill="url(#sg3)" />
      <rect x="46" y="62" width="20" height="16" rx="5.5" fill="rgba(255,255,255,0.96)" />
      <circle cx="52" cy="70" r="2" fill="#6d28d9" />
      <circle cx="60" cy="70" r="2" fill="#6d28d9" />
      <path d="M56 62 V57" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="56" cy="55.5" r="2.2" fill="#fff" />
      {/* vendors */}
      {vendors.map((v, i) => (
        <g key={v.y}>
          <circle cx="176" cy={v.y} r="14" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.24)" strokeWidth="1.4" />
          <text x="176" y={v.y + 3.4} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="rgba(255,255,255,0.85)">{v.label}</text>
          {v.fail ? (
            <g opacity="0">
              <animate {...winAnim(0.17, 0.3, D)} />
              <circle cx="176" cy={v.y} r="14" fill="rgba(251,113,133,0.2)" stroke="#fb7185" strokeWidth="2" />
              <SvgCross x={176} y={v.y} s={1.25} />
            </g>
          ) : (
            <g opacity="0">
              <animate {...winAnim(0.41, 0.95, D)} />
              <circle cx="176" cy={v.y} r="14" fill="rgba(52,211,153,0.22)" stroke="#34d399" strokeWidth="2" />
              <SvgCheck x={176} y={v.y + 0.5} s={1.2} color="#6ee7b7" w={2} />
            </g>
          )}
          {i < 2 && <TravelDot path={`M76 70 L162 ${v.y}`} t0={0.05} t1={0.16} dur={D} color="#c4b5fd" r={3} />}
        </g>
      ))}
      {/* fallback to P2, then reply */}
      <TravelDot path="M76 70 L162 112" t0={0.3} t1={0.4} dur={D} color="#c4b5fd" r={3} />
      <TravelDot path="M162 112 L76 70" t0={0.44} t1={0.54} dur={D} color="#34d399" r={3.2} />
      <TravelDot path="M56 50 L56 33" t0={0.56} t1={0.63} dur={D} color="#ddd6fe" r={2.8} />
      {/* tracking */}
      <rect x="24" y="144" width="192" height="4" rx="2" fill="rgba(255,255,255,0.12)" />
      <rect x="24" y="144" width="0" height="4" rx="2" fill="url(#sg3b)">
        <animate attributeName="width" values="0;0;192;192;0" keyTimes={kt(0, 0.66, 0.94, 0.985, 1)} dur={`${D}s`} repeatCount="indefinite" />
      </rect>
      <g opacity="0">
        <circle r="8" fill="#34d399" opacity="0.25" />
        <circle r="5" fill="#fff" stroke="#0b141a" strokeWidth="1.5" />
        <animateMotion path="M24 146 L216 146" dur={`${D}s`} repeatCount="indefinite" calcMode="linear" keyPoints="0;0;1;1" keyTimes={kt(0, 0.66, 0.94, 1)} />
        <animate {...winAnim(0.65, 0.96, D)} />
      </g>
    </svg>
  );
}

/* 4 - Control: central dashboard, live logs, revoke */
function StepArtControl() {
  const D = 8;
  const rows = [
    { y: 44, d: 0.3 },
    { y: 66, d: 0.9, revoke: true },
    { y: 88, d: 1.5 },
  ];
  const bars = [
    { x: 24, vals: '30;56;40;62;30', ys: '88;62;78;56;88', c: '#fbbf24' },
    { x: 40, vals: '50;34;60;44;50', ys: '68;84;58;74;68', c: '#34d399' },
    { x: 56, vals: '24;46;32;58;24', ys: '94;72;86;60;94', c: '#38bdf8' },
    { x: 72, vals: '44;62;36;52;44', ys: '74;56;82;66;74', c: '#a78bfa' },
  ];
  return (
    <svg viewBox="0 0 240 160" className="h-full w-full" aria-hidden="true">
      <rect x="10" y="10" width="220" height="140" rx="14" fill="#0c1526" stroke="rgba(255,255,255,0.12)" />
      {[24, 34, 44].map((cx) => <circle key={cx} cx={cx} cy="24" r="2.6" fill="rgba(255,255,255,0.28)" />)}
      <g transform="translate(176 17)">
        <rect width="42" height="14" rx="7" fill="rgba(52,211,153,0.16)" />
        <circle cx="10" cy="7" r="2.6" fill="#34d399"><animate attributeName="opacity" values="1;0.3;1" dur="1.4s" repeatCount="indefinite" /></circle>
        <text x="25" y="10" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#6ee7b7">LIVE</text>
      </g>
      {/* chart */}
      <rect x="16" y="38" width="76" height="92" rx="9" fill="rgba(255,255,255,0.04)" />
      {bars.map((b) => (
        <rect key={b.x} x={b.x} y="88" width="11" height="30" rx="3" fill={b.c}>
          <animate attributeName="height" values={b.vals} dur="4s" repeatCount="indefinite" />
          <animate attributeName="y" values={b.ys} dur="4s" repeatCount="indefinite" />
        </rect>
      ))}
      <rect x="22" y="119" width="62" height="1.5" rx="0.75" fill="rgba(255,255,255,0.2)" />
      {/* logs */}
      {rows.map((r) => {
        const a0 = r.d / D;
        const a1 = (r.d + 0.5) / D;
        return (
          <g key={r.y} opacity="0">
            <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes={kt(0, a0, a1, 0.93, 0.98, 1)} dur={`${D}s`} repeatCount="indefinite" />
            <animateTransform attributeName="transform" type="translate" values="28 0;28 0;0 0;0 0;0 0" keyTimes={kt(0, a0, a1, 0.98, 1)} dur={`${D}s`} repeatCount="indefinite" />
            <rect x="102" y={r.y - 6} width="118" height="19" rx="7" fill="rgba(255,255,255,0.05)" />
            <circle cx="112" cy={r.y + 3.5} r="3.6" fill="#34d399" />
            <rect x="122" y={r.y - 1} width="52" height="4.5" rx="2.25" fill="rgba(255,255,255,0.45)" />
            <rect x="122" y={r.y + 6.5} width="34" height="3" rx="1.5" fill="rgba(255,255,255,0.18)" />
            <rect x="190" y={r.y + 0.5} width="22" height="6" rx="3" fill="rgba(255,255,255,0.12)" />
            {r.revoke && (
              <g opacity="0">
                <animate {...winAnim(0.72, 0.95, D)} />
                <rect x="102" y={r.y - 6} width="118" height="19" rx="7" fill="rgba(251,113,133,0.2)" stroke="rgba(251,113,133,0.55)" />
                <circle cx="112" cy={r.y + 3.5} r="3.6" fill="#fb7185" />
                <rect x="190" y={r.y + 0.5} width="22" height="6" rx="3" fill="#fb7185" />
              </g>
            )}
          </g>
        );
      })}
      {/* revoke */}
      <g transform="translate(180 128)">
        <g>
          <animateTransform attributeName="transform" type="scale" values="1;1;0.92;1;1" keyTimes={kt(0, 0.655, 0.69, 0.73, 1)} dur={`${D}s`} repeatCount="indefinite" />
          <rect x="-36" y="-12" width="72" height="24" rx="12" fill="#e11d48" />
          <SvgCross x={-19} y={0} s={0.85} color="#fff" w={2} />
          <text x="5" y="3.6" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">Revoke</text>
        </g>
        <circle r="0" fill="none" stroke="#fda4af" strokeWidth="2" opacity="0">
          <animate attributeName="r" values="0;0;26;26" keyTimes={kt(0, 0.655, 0.8, 1)} dur={`${D}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;0;0.8;0;0" keyTimes={kt(0, 0.655, 0.66, 0.8, 1)} dur={`${D}s`} repeatCount="indefinite" />
        </circle>
      </g>
      {/* cursor */}
      <g opacity="0">
        <path d="M0 0 L0 15 L4.2 11.2 L7.2 18 L10 16.8 L7 10.2 L12.5 10.2 Z" fill="#fff" stroke="#0b1220" strokeWidth="1" strokeLinejoin="round" />
        <animateMotion path="M118 108 L184 130" dur={`${D}s`} repeatCount="indefinite" calcMode="linear" keyPoints="0;0;1;1" keyTimes={kt(0, 0.44, 0.64, 1)} />
        <animate {...winAnim(0.43, 0.9, D)} />
      </g>
    </svg>
  );
}

const START_STEPS = [
  { n: 1, title: 'Register', line: 'Company, vendors and manager roles', accent: 'from-emerald-300 to-teal-400', glow: 'rgba(52,211,153,0.24)', Art: StepArtRegister },
  { n: 2, title: 'Request', line: 'Manager sends the part need on WhatsApp', accent: 'from-sky-300 to-blue-400', glow: 'rgba(56,189,248,0.24)', Art: StepArtRequest },
  { n: 3, title: 'Automate', line: 'Priority vendors, manager approval, live tracking', accent: 'from-violet-300 to-indigo-400', glow: 'rgba(167,139,250,0.26)', Art: StepArtAutomate },
  { n: 4, title: 'Control', line: 'Logs on one live dashboard. Revoke anytime', accent: 'from-amber-300 to-orange-400', glow: 'rgba(251,191,36,0.22)', Art: StepArtControl },
];

/* ---- Shared backdrop: colour-shifting aurora, light sweep, gears, sparks ---- */
function gearPath(cx, cy, rOuter, rInner, teeth) {
  const step = (Math.PI * 2) / teeth;
  const q = step / 4;
  const pts = [];
  for (let i = 0; i < teeth; i += 1) {
    const a = i * step;
    pts.push([a - q * 1.25, rInner], [a - q * 0.7, rOuter], [a + q * 0.7, rOuter], [a + q * 1.25, rInner]);
  }
  return `M ${pts.map(([ang, r]) => `${(cx + Math.cos(ang) * r).toFixed(1)} ${(cy + Math.sin(ang) * r).toFixed(1)}`).join(' L ')} Z`;
}

function GearArt({ id }) {
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="0.5" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
      <path d={gearPath(100, 100, 92, 74, 14)} fill="none" stroke={`url(#${id})`} strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="100" cy="100" r="52" fill="none" stroke={`url(#${id})`} strokeWidth="1.5" strokeDasharray="4 8" />
      <circle cx="100" cy="100" r="22" fill="none" stroke={`url(#${id})`} strokeWidth="2.5" />
    </svg>
  );
}

const SPARKS = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 2 + (i % 3),
  dur: 12 + ((i * 7) % 9),
  delay: -(i * 2.3),
  tone: ['bg-emerald-300', 'bg-sky-300', 'bg-violet-300'][i % 3],
}));

function IntroBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="sx-blob sx-blob-a -left-56 -top-56 h-[46rem] w-[46rem]" style={{ background: 'radial-gradient(closest-side, var(--c1), transparent)' }} />
      <div className="sx-blob sx-blob-b -right-60 top-[12%] h-[50rem] w-[50rem]" style={{ background: 'radial-gradient(closest-side, var(--c2), transparent)' }} />
      <div className="sx-blob sx-blob-c bottom-[-22rem] left-[28%] h-[44rem] w-[44rem]" style={{ background: 'radial-gradient(closest-side, var(--c3), transparent)' }} />
      <div className="sx-blob sx-blob-d right-[22%] top-[-14rem] h-[30rem] w-[30rem]" style={{ background: 'radial-gradient(closest-side, var(--c4), transparent)' }} />
      <div className="sx-sweep" />
      <div className="sx-gear absolute -right-24 top-[8%] h-[26rem] w-[26rem] opacity-[0.13]"><GearArt id="gg1" /></div>
      <div className="sx-gear sx-gear-rev absolute -bottom-28 -left-24 h-[22rem] w-[22rem] opacity-[0.1]"><GearArt id="gg2" /></div>
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 75% 65% at 50% 38%, #000 25%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 75% 65% at 50% 38%, #000 25%, transparent 100%)',
        }}
      />
      {SPARKS.map((s, i) => (
        <span key={i} className={`sx-spark absolute bottom-[-12px] rounded-full ${s.tone}`} style={{ left: `${s.left}%`, width: s.size, height: s.size, animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s` }} />
      ))}
      <div className="sx-noise absolute inset-0" />
    </div>
  );
}

const CHIP_TONES = [
  'bg-emerald-400/20 text-emerald-300',
  'bg-sky-400/20 text-sky-300',
  'bg-violet-400/20 text-violet-300',
  'bg-amber-400/20 text-amber-300',
];

/* ---- Screen 1: hero ---- */
function HeroScreen({ stageRef, onNext }) {
  const words = [['Missing', 'a', 'part?'], ['Found', 'in', 'minutes.']];
  let wi = 0;
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 sm:px-8">
      <header className="sx-rise flex items-center justify-between py-6" style={{ animationDelay: '.05s' }}>
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-900 shadow-[0_8px_24px_-6px_rgba(255,255,255,0.4)]">
            <Activity className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight">Spare Part Agent</span>
        </div>
      </header>

      <main className="grid flex-1 items-center gap-16 pb-14 pt-2 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8">
        <div className="text-center lg:text-left">
          <div className="sx-rise mb-7 inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3.5 py-1.5 text-xs font-medium text-emerald-200 backdrop-blur" style={{ animationDelay: '.12s' }}>
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            Works on WhatsApp
          </div>

          <h1 className="text-[3.4rem] font-bold leading-[1.0] tracking-[-0.035em] sm:text-7xl lg:text-[5.4rem]" style={{ perspective: '600px' }}>
            {words.map((line, li) => (
              <span key={li} className={`block ${li === 1 ? 'drop-shadow-[0_0_30px_rgba(52,211,153,0.35)]' : ''}`}>
                {line.map((w) => {
                  const i = wi;
                  wi += 1;
                  return (
                    <span key={`${li}-${w}`} className="sx-word" style={{ animationDelay: `${0.22 + i * 0.09}s`, marginRight: '0.22em' }}>
                      {li === 1 ? <span className="sx-grad-text">{w}</span> : w}
                    </span>
                  );
                })}
              </span>
            ))}
          </h1>

          <p className="sx-rise mx-auto mt-7 max-w-sm text-xl font-medium leading-snug text-slate-300 lg:mx-0" style={{ animationDelay: '.7s' }}>
            One photo on WhatsApp. We find it, track it, deliver it.
          </p>

          <div className="sx-rise mt-10 flex justify-center lg:justify-start" style={{ animationDelay: '.85s' }}>
            <span className="sx-cta-ring sx-cta-glow inline-flex w-full rounded-full p-[2.5px] sm:w-auto">
              <button
                type="button"
                onClick={onNext}
                className="group relative z-10 inline-flex w-full items-center justify-center gap-3 rounded-full bg-white px-9 py-[18px] text-lg font-bold text-slate-900 transition-transform duration-300 hover:scale-[1.03] active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300/50 sm:w-auto"
              >
                Get started
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-white transition-transform duration-300 group-hover:translate-x-1">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </button>
            </span>
          </div>
        </div>

        <div className="sx-rise" style={{ animationDelay: '.5s' }}>
          <div ref={stageRef} className="sx-tilt">
            <PhoneMockup />
          </div>
        </div>
      </main>
    </div>
  );
}

/* ---- Screen 2: how to get started ---- */
function GetStartedScreen({ onBack, onTry, backendNote }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-5 sm:px-8">
      <header className="sx-rise flex items-center justify-between py-6" style={{ animationDelay: '.05s' }}>
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-900 shadow-[0_8px_24px_-6px_rgba(255,255,255,0.4)]">
            <Activity className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight">Spare Part Agent</span>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white/80 backdrop-blur transition-all hover:border-white/30 hover:bg-white/10 hover:text-white"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          Back
        </button>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center pb-14 pt-2">
        <h2 className="sx-rise text-center text-[2.7rem] font-bold leading-[1.04] tracking-[-0.03em] sm:text-6xl lg:text-7xl" style={{ animationDelay: '.1s' }}>
          Get started
          <span className="block"><span className="sx-grad-text">in 4 steps</span></span>
        </h2>

        <div className="mt-14 grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {START_STEPS.map((s, i) => {
            const Art = s.Art;
            return (
              <div key={s.n} className="sx-step group relative" style={{ animationDelay: `${0.25 + i * 0.14}s` }}>
                <div className="relative h-full overflow-hidden rounded-[28px] border border-white/10 bg-[#0a1322]/85 p-4 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)] backdrop-blur-xl transition-all duration-500 group-hover:-translate-y-2 group-hover:border-white/25">
                  <div className="pointer-events-none absolute inset-0 opacity-80 transition-opacity duration-500 group-hover:opacity-100" style={{ background: `radial-gradient(120% 65% at 50% 0%, ${s.glow}, transparent 65%)` }} />
                  <div className="relative h-[172px] overflow-hidden rounded-2xl bg-black/35 ring-1 ring-white/10">
                    <Art />
                  </div>
                  <div className="relative mt-5 flex items-start gap-3.5">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${s.accent} text-lg font-extrabold text-slate-900 shadow-lg`}>{s.n}</span>
                    <div className="min-w-0">
                      <h3 className="text-2xl font-bold tracking-tight text-white">{s.title}</h3>
                      <p className="mt-1.5 text-[15px] font-medium leading-snug text-slate-300">{s.line}</p>
                    </div>
                  </div>
                </div>
                {i < START_STEPS.length - 1 && (
                  <span className="sx-nudge absolute -right-8 top-[86px] z-10 hidden h-8 w-8 items-center justify-center text-white/70 lg:flex" style={{ animationDelay: `${i * 0.35}s` }}>
                    <ArrowRight className="h-5 w-5" />
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="sx-rise mt-14 flex flex-col items-center" style={{ animationDelay: '.9s' }}>
          <span className="sx-cta-ring sx-cta-glow inline-flex rounded-full p-[3px]">
            <button
              type="button"
              onClick={onTry}
              className="group relative z-10 inline-flex items-center gap-4 rounded-full bg-white px-10 py-5 text-2xl font-extrabold tracking-tight text-slate-900 transition-transform duration-300 hover:scale-[1.04] active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300/60 sm:px-14 sm:py-6 sm:text-3xl"
            >
              <Rocket className="h-7 w-7 text-emerald-600 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-12" />
              Try dashboard
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-white transition-transform duration-300 group-hover:translate-x-1">
                <ArrowRight className="h-5 w-5" />
              </span>
            </button>
          </span>
          {backendNote?.visible && (
            <div className="mt-7 w-full max-w-sm">
              <BackendNote tone="dark" onDismiss={backendNote.onDismiss} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

/* ---- Intro flow: hero -> how to get started -> dashboard ---- */
function SplashOnboarding({ onEnterDashboard, backendNote }) {
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState('in');
  const [leaving, setLeaving] = useState(false);
  const timer = useRef(null);
  const rootRef = useRef(null);
  const stageRef = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!rootRef.current) return;
    rootRef.current.querySelectorAll('svg').forEach((s) => {
      try { s.pauseAnimations(); } catch (e) { /* not supported */ }
    });
  }, [step]);

  const goStep = (n) => {
    if (phase === 'out' || leaving) return;
    setPhase('out');
    timer.current = setTimeout(() => {
      setStep(n);
      setPhase('in');
      window.scrollTo({ top: 0 });
    }, 360);
  };

  const enter = (tab) => {
    if (leaving) return;
    setLeaving(true);
    timer.current = setTimeout(() => onEnterDashboard(tab), 480);
  };

  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    const root = rootRef.current;
    if (root) {
      root.style.setProperty('--mx', `${e.clientX}px`);
      root.style.setProperty('--my', `${e.clientY}px`);
    }
    const el = stageRef.current;
    if (el) {
      el.style.setProperty('--ry', `${((e.clientX / window.innerWidth - 0.5) * 12).toFixed(2)}deg`);
      el.style.setProperty('--rx', `${(-(e.clientY / window.innerHeight - 0.5) * 8).toFixed(2)}deg`);
    }
  };

  return (
    <div
      ref={rootRef}
      onPointerMove={onMove}
      className={`sx-root sx-s${step} relative min-h-screen w-full overflow-hidden bg-[#050b14] font-sans text-white antialiased ${leaving ? 'sx-leave' : ''}`}
    >
      <style>{`
        .sx-root { transition: opacity .48s ease, transform .6s cubic-bezier(.22,1,.36,1), filter .48s ease; }
        .sx-root.sx-leave { opacity: 0; transform: scale(1.035); filter: blur(10px); pointer-events: none; }
        .sx-noise { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E"); opacity: .08; mix-blend-mode: overlay; }
        @keyframes sx-drift-a { from { transform: translate3d(0,0,0) scale(1); } to { transform: translate3d(90px,60px,0) scale(1.18); } }
        @keyframes sx-drift-b { from { transform: translate3d(0,0,0) scale(1.1); } to { transform: translate3d(-80px,-50px,0) scale(0.92); } }
        @keyframes sx-drift-c { from { transform: translate3d(0,0,0); } to { transform: translate3d(-60px,70px,0); } }
        .sx-blob-a { animation: sx-drift-a 18s ease-in-out infinite alternate; }
        .sx-blob-b { animation: sx-drift-b 22s ease-in-out infinite alternate; }
        .sx-blob-c { animation: sx-drift-c 26s ease-in-out infinite alternate; }
        @keyframes sx-rise { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: translateY(0); } }
        .sx-rise { animation: sx-rise .9s cubic-bezier(.22,1,.36,1) both; }
        @keyframes sx-word { from { opacity: 0; transform: translateY(.55em) rotateX(-40deg); filter: blur(10px); } to { opacity: 1; transform: none; filter: blur(0); } }
        .sx-word { display: inline-block; animation: sx-word .95s cubic-bezier(.22,1,.36,1) both; transform-origin: 50% 100%; }
        @keyframes sx-grad { from { background-position: 0% 50%; } to { background-position: 200% 50%; } }
        .sx-grad-text { background-image: linear-gradient(90deg,#6ee7b7,#7dd3fc,#818cf8,#6ee7b7); background-size: 200% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: sx-grad 7s linear infinite; }
        @keyframes sx-sheen { 0% { transform: translateX(-140%) skewX(-18deg); } 55%,100% { transform: translateX(420%) skewX(-18deg); } }
        .sx-sheen { animation: sx-sheen 3.4s ease-in-out infinite; left: 0; }
        .sx-cta { position: relative; overflow: hidden; }
        .sx-cta::after { content: ''; position: absolute; inset: 0; background: linear-gradient(110deg, transparent 35%, rgba(5,150,105,.22) 50%, transparent 65%); transform: translateX(-130%); animation: sx-cta-sweep 3.6s ease-in-out infinite; }
        @keyframes sx-cta-sweep { 0% { transform: translateX(-130%); } 45%,100% { transform: translateX(130%); } }
        @keyframes sx-cta-glow { 0%,100% { box-shadow: 0 14px 50px -12px rgba(110,231,183,.55), 0 0 0 0 rgba(110,231,183,.35); } 50% { box-shadow: 0 18px 60px -10px rgba(125,211,252,.6), 0 0 0 12px rgba(110,231,183,0); } }
        .sx-cta-glow { animation: sx-cta-glow 2.8s ease-in-out infinite; }
        .sx-tilt { transform: perspective(1400px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)); transition: transform .35s cubic-bezier(.22,1,.36,1); will-change: transform; }
        @keyframes sx-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
        .sx-float { animation: sx-float 7s ease-in-out infinite; }
        @keyframes sx-ring { 0% { transform: scale(.55); opacity: .6; } 100% { transform: scale(1.5); opacity: 0; } }
        .sx-ring { animation: sx-ring 4.8s cubic-bezier(.22,1,.36,1) infinite; }
        @keyframes sx-chip { from { opacity: 0; transform: translateY(14px) scale(.92); filter: blur(6px); } to { opacity: 1; transform: none; filter: blur(0); } }
        .sx-chip { animation: sx-chip .7s cubic-bezier(.22,1,.36,1) both; }
        @keyframes sx-chip-swap { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: none; } }
        .sx-chip-swap { animation: sx-chip-swap .45s cubic-bezier(.22,1,.36,1) both; }
        .sx-row { display: grid; grid-template-rows: 1fr; }
        .sx-row > div { min-height: 0; overflow: hidden; }
        @keyframes sx-row-in { from { grid-template-rows: 0fr; opacity: 0; } to { grid-template-rows: 1fr; opacity: 1; } }
        .sx-row-fresh { animation: sx-row-in .6s cubic-bezier(.22,1,.36,1) both; }
        @keyframes sx-bubble-in { from { transform: translateY(14px) scale(.94); } to { transform: none; } }
        .sx-bubble-fresh { animation: sx-bubble-in .55s cubic-bezier(.22,1,.36,1) both; }
        @keyframes sx-dot { 0%,60%,100% { transform: translateY(0); opacity: .5; } 30% { transform: translateY(-3px); opacity: 1; } }
        .sx-dot { animation: sx-dot 1.1s ease-in-out infinite; }
        @keyframes sx-caret { 50% { opacity: 0; } }
        .sx-caret { animation: sx-caret 1s steps(1) infinite; }
        @keyframes sx-ripple { from { transform: translate(-50%,-50%) scale(.2); opacity: .9; } to { transform: translate(-50%,-50%) scale(3.4); opacity: 0; } }
        .sx-ripple { animation: sx-ripple .65s ease-out both; }
        @keyframes sx-pulse { 0% { transform: scale(.6); opacity: .9; } 100% { transform: scale(1.8); opacity: 0; } }
        .sx-pulse { animation: sx-pulse 1.6s ease-out infinite; }
        .sx-sheen-host .sx-sheen { animation-duration: 2.8s; }
        @media (prefers-reduced-motion: reduce) {
          .sx-root *, .sx-root *::before, .sx-root *::after { animation: none !important; transition-duration: .01ms !important; }
          .sx-root .sx-word, .sx-root .sx-rise, .sx-root .sx-chip { opacity: 1 !important; filter: none !important; }
        }
        @property --c1 { syntax: '<color>'; inherits: true; initial-value: rgba(16,185,129,.34); }
        @property --c2 { syntax: '<color>'; inherits: true; initial-value: rgba(37,99,235,.38); }
        @property --c3 { syntax: '<color>'; inherits: true; initial-value: rgba(139,92,246,.26); }
        @property --c4 { syntax: '<color>'; inherits: true; initial-value: rgba(6,182,212,.2); }
        .sx-root { transition: opacity .48s ease, transform .6s cubic-bezier(.22,1,.36,1), filter .48s ease, --c1 1.6s ease, --c2 1.6s ease, --c3 1.6s ease, --c4 1.6s ease; }
        .sx-s0 { --c1: rgba(16,185,129,.34); --c2: rgba(37,99,235,.38); --c3: rgba(139,92,246,.26); --c4: rgba(6,182,212,.2); }
        .sx-s1 { --c1: rgba(139,92,246,.38); --c2: rgba(6,182,212,.32); --c3: rgba(16,185,129,.26); --c4: rgba(245,158,11,.18); }
        .sx-blob { position: absolute; border-radius: 9999px; will-change: transform; }
        .sx-blob-a { animation: sx-drift-a 18s ease-in-out infinite alternate; }
        .sx-blob-b { animation: sx-drift-b 22s ease-in-out infinite alternate; }
        .sx-blob-c { animation: sx-drift-c 26s ease-in-out infinite alternate; }
        .sx-blob-d { animation: sx-drift-a 20s ease-in-out infinite alternate-reverse; }
        @keyframes sx-spin { to { transform: rotate(360deg); } }
        .sx-sweep { position: absolute; left: 50%; top: 32%; width: 150vmax; height: 150vmax; margin: -75vmax 0 0 -75vmax; background: conic-gradient(from 0deg, transparent 0deg 240deg, rgba(52,211,153,.12) 285deg, rgba(56,189,248,.15) 318deg, rgba(167,139,250,.12) 344deg, transparent 360deg); -webkit-mask-image: radial-gradient(circle, #000 0, transparent 52%); mask-image: radial-gradient(circle, #000 0, transparent 52%); animation: sx-spin 30s linear infinite; }
        .sx-gear { animation: sx-spin 60s linear infinite; }
        .sx-gear-rev { animation-direction: reverse; animation-duration: 46s; }
        @keyframes sx-spark { 0% { transform: translateY(0); opacity: 0; } 12% { opacity: .85; } 88% { opacity: .85; } 100% { transform: translateY(-108vh); opacity: 0; } }
        .sx-spark { animation: sx-spark linear infinite; box-shadow: 0 0 10px currentColor; }
        .sx-spot { background: radial-gradient(460px circle at var(--mx, 50%) var(--my, 30%), rgba(110,231,183,.11), transparent 62%); }
        .sx-grad-text { background-image: linear-gradient(90deg, #6ee7b7, #7dd3fc, #a78bfa, #f9a8d4, #6ee7b7); background-size: 240% 100%; animation: sx-grad 6s linear infinite; }
        .sx-halo { background: conic-gradient(from 0deg, rgba(52,211,153,.6), rgba(56,189,248,.55), rgba(167,139,250,.55), rgba(244,114,182,.4), rgba(52,211,153,.6)); filter: blur(48px); opacity: .5; animation: sx-spin 14s linear infinite; }
        .sx-cta-ring { position: relative; overflow: hidden; }
        .sx-cta-ring::before { content: ''; position: absolute; inset: -160%; background: conic-gradient(from 0deg, #34d399, #38bdf8, #a78bfa, #f472b6, #fbbf24, #34d399); animation: sx-spin 3.4s linear infinite; }
        .sx-cta-glow { animation: sx-cta-glow 2.8s ease-in-out infinite; }
        @keyframes sx-screen-in { from { opacity: 0; transform: translateX(44px) scale(.985); filter: blur(10px); } to { opacity: 1; transform: none; filter: blur(0); } }
        @keyframes sx-screen-out { to { opacity: 0; transform: translateX(-44px) scale(.985); filter: blur(10px); } }
        .sx-screen-in { animation: sx-screen-in .75s cubic-bezier(.22,1,.36,1) both; }
        .sx-screen-out { animation: sx-screen-out .36s ease-in forwards; }
        .sx-step { animation: sx-rise .9s cubic-bezier(.22,1,.36,1) both; }
        @keyframes sx-nudge { 0%,100% { transform: translateX(-4px); opacity: .35; } 50% { transform: translateX(5px); opacity: 1; } }
        .sx-nudge { animation: sx-nudge 1.8s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .sx-root .sx-step, .sx-root .sx-screen-in { opacity: 1 !important; filter: none !important; transform: none !important; }
        }
      `}</style>

      <IntroBackdrop />
      <div className="sx-spot pointer-events-none fixed inset-0 z-0" aria-hidden="true" />

      <div key={step} className={`relative z-10 ${phase === 'out' ? 'sx-screen-out' : 'sx-screen-in'}`}>
        {step === 0 ? (
          <HeroScreen stageRef={stageRef} onNext={() => goStep(1)} />
        ) : (
          <GetStartedScreen onBack={() => goStep(0)} onTry={() => enter('operations')} backendNote={backendNote} />
        )}
      </div>
    </div>
  );
}

/* ---- Company details (static for now) ---- */
const COMPANY_PROFILE = {
  name: 'Sahyadri Precision Works Pvt. Ltd.',
  monogram: 'SP',
  tagline: 'Precision auto components',
  industry: 'Automotive components manufacturing',
  plant: 'Plant 1 · Chakan MIDC, Pune',
  address: 'Gat No. 412, Phase II, Chakan MIDC, Pune, Maharashtra 410501',
  email: 'operations@sahyadriprecision.in',
  website: 'sahyadriprecision.in',
  agentNumber: '+91 90110 44820',
  gstin: '27AABCS4821K1Z5',
  founded: '2009',
  employees: '340',
  timezone: 'Asia/Kolkata (IST)',
  lines: ['Line 1', 'Line 2', 'Line 3', 'Line 4'],
  shifts: [
    { name: 'Shift A', hours: '06:00 – 14:00', bar: 'bg-emerald-500', left: 25, width: 33.33 },
    { name: 'Shift B', hours: '14:00 – 22:00', bar: 'bg-sky-500', left: 58.33, width: 33.33 },
    { name: 'Shift C', hours: '22:00 – 06:00', bar: 'bg-violet-500', left: 91.67, width: 8.33, wrap: true },
  ],
  admin: { name: 'Anjali Deshmukh', role: 'Plant Head', email: 'anjali.deshmukh@sahyadriprecision.in' },
};

function CompanyTab({ vendors, managers, incidents, showToast }) {
  const c = COMPANY_PROFILE;
  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(c.agentNumber);
      showToast('Agent number copied', 'info');
    } catch {
      showToast('Copy not available in this browser', 'warning');
    }
  };
  const stats = [
    { label: 'Vendors', value: vendors.length, icon: Users, tone: 'text-emerald-600' },
    { label: 'Managers', value: managers.length, icon: ShieldCheck, tone: 'text-violet-600' },
    { label: 'Operations', value: incidents.length, icon: Layers, tone: 'text-blue-600' },
    { label: 'Lines', value: c.lines.length, icon: Factory, tone: 'text-amber-600' },
  ];
  const contact = [
    { icon: MapPin, label: 'Address', value: c.address },
    { icon: Mail, label: 'Email', value: c.email },
    { icon: Globe, label: 'Website', value: c.website },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-lg font-bold text-white">{c.monogram}</div>
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900">
              <span className="truncate">{c.name}</span>
              <BadgeCheck className="h-5 w-5 shrink-0 text-blue-600" />
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">{c.tagline} · {c.plant}</p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((st) => {
          const Icon = st.icon;
          return (
            <div key={st.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>{st.label}</span>
                <Icon className={`h-4 w-4 ${st.tone}`} />
              </div>
              <div className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">{st.value}</div>
            </div>
          );
        })}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">Contact</h3>
          <div className="space-y-4">
            {contact.map((r) => {
              const Icon = r.icon;
              return (
                <div key={r.label} className="flex gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><Icon className="h-4 w-4" /></span>
                  <div className="min-w-0">
                    <div className="text-[11px] uppercase tracking-wide text-slate-400">{r.label}</div>
                    <div className="break-words text-sm text-slate-800">{r.value}</div>
                  </div>
                </div>
              );
            })}
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white"><MessageCircle className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] uppercase tracking-wide text-slate-400">WhatsApp agent</div>
                <div className="text-sm font-semibold tabular-nums text-slate-900">{c.agentNumber}</div>
              </div>
              <button type="button" onClick={copyNumber} aria-label="Copy agent number" className="rounded-lg border border-slate-300 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-100">
                <Copy className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">Plant</h3>
          <div className="mb-5 flex flex-wrap gap-2">
            {c.lines.map((l) => (
              <span key={l} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> {l}
              </span>
            ))}
          </div>
          <div className="mb-2 text-[11px] uppercase tracking-wide text-slate-400">Shifts · 24 h</div>
          <div className="relative h-3 overflow-hidden rounded-full bg-slate-100">
            {c.shifts.map((s) => (
              <React.Fragment key={s.name}>
                <span className={`absolute inset-y-0 ${s.bar}`} style={{ left: `${s.left}%`, width: `${s.width}%` }} />
                {s.wrap && <span className={`absolute inset-y-0 ${s.bar}`} style={{ left: 0, width: '25%' }} />}
              </React.Fragment>
            ))}
          </div>
          <div className="mt-4 space-y-2">
            {c.shifts.map((s) => (
              <div key={s.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium text-slate-800"><span className={`h-2.5 w-2.5 rounded-full ${s.bar}`} />{s.name}</span>
                <span className="tabular-nums text-slate-500">{s.hours}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500">{c.timezone}</div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">Admin &amp; business</h3>
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
              {c.admin.name.split(' ').map((p) => p[0]).join('')}
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-900">{c.admin.name}</div>
              <div className="text-xs text-slate-500">{c.admin.role} · Admin</div>
              <div className="truncate text-xs text-slate-400">{c.admin.email}</div>
            </div>
          </div>
          <dl className="mt-5 space-y-3 text-sm">
            {[
              ['Industry', c.industry],
              ['GSTIN', c.gstin],
              ['Founded', c.founded],
              ['Employees', c.employees],
            ].map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-4">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right font-medium text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}

export default function App() {
  const seedRef = useRef(createSeedState());
  const cacheRef = useRef(loadDashboardCache());
  const [activeTab, setActiveTab] = useState('operations');
  const [showSplash, setShowSplash] = useState(true);
  const [incidents, setIncidents] = useState(cacheRef.current?.incidents ?? seedRef.current.incidents);
  const [vendors, setVendors] = useState(cacheRef.current?.vendors ?? seedRef.current.vendors);
  const [managers, setManagers] = useState(cacheRef.current?.managers ?? seedRef.current.managers);
  const [logs, setLogs] = useState(cacheRef.current?.logs ?? seedRef.current.logs);
  const [selectedIncidentId, setSelectedIncidentId] = useState(
    (cacheRef.current?.incidents ?? seedRef.current.incidents)[0]?.id ?? null
  );
  const [backendNoteDismissed, setBackendNoteDismissed] = useState(false);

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
  const showBackendNote = LIVE_API_ENABLED && sseState === 'error' && !backendNoteDismissed;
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
      saveDashboardCache({
        incidents: dash.incidents || [],
        logs: dash.logs || [],
        vendors: vRes.vendors || [],
        managers: mRes?.managers || [],
      });
    } catch (err) {
      setSseState('error');
      showToast(`Sync failed: ${err.message}`, 'error');
    } finally {
      setIsSyncing(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (sseState === 'connected') setBackendNoteDismissed(false);
  }, [sseState]);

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
        return { vendor: (o.vendor_name || `V${o.vendor_id}`).slice(0, 14), replyMin, etaMin: o.eta_minutes ?? 0 };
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
        @keyframes dashEnter {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .dash-enter {
          animation: dashEnter 0.55s cubic-bezier(0.22, 1, 0.36, 1) backwards;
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
          backendNote={{ visible: showBackendNote, onDismiss: () => setBackendNoteDismissed(true) }}
        />
      ) : (
      <div className="dash-enter">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-5 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-xs">
                <Activity className="w-4 h-4" />
              </div>
              <div className="leading-tight hidden xl:block max-w-[15rem]">
                <div className="text-[13px] font-semibold text-slate-900 tracking-tight">Intelligent Spare Part Discovery and Delivery Tracking System</div>
                <div className="text-[11px] text-slate-500">Groq Agent Operations</div>
              </div>
            </div>

            <nav className="flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist">
              {[
                { key: 'operations', label: 'Operations', icon: Layers, count: analytics.activeCount },
                { key: 'vendors', label: 'Vendors', icon: Users, count: vendors.length },
                { key: 'managers', label: 'Managers', icon: ShieldCheck, count: managers.length },
                { key: 'company', label: 'Company', icon: Building2 },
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
                    {t.count !== undefined && (
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 tabular-nums">
                        {t.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border shrink-0 ${
                sseState === 'connected'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : sseState === 'error'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${sseState === 'connected' ? 'animate-pulse' : ''}`} />
              <span>{sseState === 'connected' ? 'Live' : sseState === 'error' ? 'Offline' : 'Preview'}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowSplash(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              <span>Intro</span>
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

      {showBackendNote && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <BackendNote onDismiss={() => setBackendNoteDismissed(true)} />
        </div>
      )}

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

        {/* COMPANY TAB */}
        {activeTab === 'company' && (
          <CompanyTab vendors={vendors} managers={managers} incidents={incidents} showToast={showToast} />
        )}
      </main>

      </div>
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