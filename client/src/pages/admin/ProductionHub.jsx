import { useState, useEffect, useCallback, useMemo, useRef, memo } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-hot-toast";
import {
  LayoutDashboard,
  Search,
  X,
  RefreshCw,
  Eye,
  Trash2,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  FileText,
  Loader2,
  CheckCircle2,
  Circle,
  PlayCircle,
  Youtube,
  Plus,
  Link,
  AlertTriangle,
  Pencil,
  Instagram,
  Facebook,
  Globe,
  Square,
  CheckSquare,
  Download,
  Filter,
  Image,
  ScrollText,
  Mic,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Music,
  BarChart3,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import AdminLayout from "../../layout/AdminLayout";
import api, { httpClient } from "../../services/api";
import { AnalyzeButton, usePlannerCategories } from "../../components/ScheduleCategoryAnalysis";
import CategoriesModal, { ManageCategoriesButton } from "../../components/PlannerCategoriesModal";
import { downloadVoiceOverFile } from "../../utils/voiceOverDownload";
import { countWords } from "../../utils/aiPromptUtils";
import { getAssigneeDisplayName, getAssigneePillClass, getAssigneeStyleKey, resolveAssigneeIds, assigneeCapsuleLabel } from "../../utils/videoTaskAssignees";
import { useContentManagers } from "../../hooks/useContentManagers";

// Shared UI Components
function FilterChip({ active, onClick, children, count, variant = "default" }) {
  const variants = {
    default: active
      ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25 scale-[1.02] border-transparent"
      : "bg-white/60 dark:bg-gray-800/50 backdrop-blur-md text-gray-700 dark:text-gray-200 border-gray-200/80 dark:border-gray-700/80 hover:bg-white dark:hover:bg-gray-800 hover:border-blue-400/50 dark:hover:border-blue-500/50 hover:shadow-md hover:-translate-y-0.5",
    success: active
      ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25 scale-[1.02] border-transparent"
      : "bg-white/60 dark:bg-gray-800/50 backdrop-blur-md text-gray-700 dark:text-gray-200 border-gray-200/80 dark:border-gray-700/80 hover:bg-white dark:hover:bg-gray-800 hover:border-emerald-400/50 dark:hover:border-emerald-500/50 hover:shadow-md hover:-translate-y-0.5",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full border text-[10px] sm:text-xs font-semibold tracking-wide transition-all duration-300 whitespace-nowrap ${variants[variant]}`}
    >
      {children}
      {count !== undefined && count > 0 && (
        <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold transition-colors ${
          active ? "bg-white/25 text-white" : "bg-gray-200/70 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
        }`}>
          {count}
        </span>
      )}
    </button>
  );
}

function FilterSegment({ options, value, onChange, variant = "default" }) {
  const activeVariants = {
    default: "bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm",
    success: "bg-white dark:bg-gray-700 text-emerald-600 dark:text-emerald-400 shadow-sm",
  };

  return (
    <div className={`inline-flex rounded-xl p-1 bg-gray-100/80 dark:bg-gray-800/80 backdrop-blur-md border border-gray-200/50 dark:border-gray-700/50`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`relative flex items-center justify-center px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[10px] sm:text-xs font-semibold rounded-lg transition-all duration-300 ${
            value === option.value
              ? activeVariants[variant]
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-gray-200/50 dark:hover:bg-gray-700/50"
          }`}
        >
          {option.label}
          {option.count !== undefined && option.count > 0 && (
            <span className={`ml-1 text-[9px] px-1 py-0.2 small rounded-md ${
              value === option.value 
                ? (variant === 'success' ? "bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300" : "bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300")
                : "bg-gray-200 dark:bg-gray-600 text-gray-500 dark:text-gray-400"
            }`}>
              {option.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function SearchInput({ value, onChange, placeholder, onClear, className = "" }) {
  return (
    <div className={`relative flex-1 min-w-[140px] max-w-[220px] group ${className}`}>
      <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
        <Search size={14} className="text-gray-400 group-focus-within:text-blue-500 transition-colors duration-300" />
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-7 pr-7 py-1.5 rounded-xl border border-gray-200/60 dark:border-gray-700/60 bg-white/60 dark:bg-gray-800/60 backdrop-blur-md text-[11px] sm:text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400/50 dark:focus:border-blue-500/50 hover:bg-white dark:hover:bg-gray-800 transition-all duration-300 shadow-sm"
      />
      {value && (
        <button
          type="button"
          onClick={onClear}
          className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors duration-200"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

function FilterBar({ children, className = "" }) {
  return (
    <div className={`relative overflow-visible rounded-xl sm:rounded-2xl lg:rounded-3xl bg-white/40 dark:bg-gray-900/40 backdrop-blur-xl border border-white/50 dark:border-gray-700/50 shadow-xl shadow-gray-200/30 dark:shadow-black/30 p-1.5 sm:p-2 flex flex-col gap-1.5 ${className}`}>
      <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-white/10 dark:from-gray-800/40 dark:to-gray-900/10 pointer-events-none rounded-xl sm:rounded-2xl lg:rounded-3xl" />
      <div className="relative z-10 flex flex-col gap-2 w-full">
        {children}
      </div>
    </div>
  );
}

function FilterRow({ children, className = "" }) {
  return (
    <div className={`flex items-center gap-1 sm:gap-2 flex-wrap w-full ${className}`}>
      {children}
    </div>
  );
}

function FilterLabel({ icon: Icon, children }) {
  return (
    <div className="flex items-center gap-1.5 px-1 sm:px-1.5 text-[11px] sm:text-xs font-bold tracking-tight text-gray-700 dark:text-gray-300 flex-shrink-0">
      {Icon && <Icon size={12} className="text-blue-500 dark:text-blue-400 drop-shadow-sm sm:w-3.5 sm:h-3.5 w-3 h-3" />}
      <span className="bg-clip-text text-transparent bg-gradient-to-r from-gray-700 to-gray-500 dark:from-gray-100 dark:to-gray-400 whitespace-nowrap">{children}</span>
    </div>
  );
}

function StatsBadge({ count, label, variant = "default" }) {
  const variants = {
    default: "bg-blue-50/80 text-blue-700 border-blue-200/60 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-700/40",
    success: "bg-emerald-50/80 text-emerald-700 border-emerald-200/60 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700/40",
  };

  return (
    <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border shadow-sm backdrop-blur-md transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 ${variants[variant]}`}>
      {variant === "success" && <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
      </span>}
      <span className="text-sm">{count}</span>
      <span className="opacity-80 font-medium">{label}</span>
    </div>
  );
}

function ThumbnailModal({ url, onClose }) {
  if (!url) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-black/70 backdrop-blur-md" 
        onClick={onClose} 
      />
      <div className="relative max-w-5xl w-full bg-white dark:bg-gray-900 rounded-2xl shadow-2xl overflow-hidden border border-gray-200 dark:border-gray-700 animate-in zoom-in-95 duration-200">
        <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center bg-gradient-to-b from-black/50 to-transparent pointer-events-none z-10">
          <span className="text-white text-xs font-bold uppercase tracking-widest drop-shadow-md">Thumbnail Preview</span>
          <button 
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all pointer-events-auto backdrop-blur-sm"
          >
            <X size={20} />
          </button>
        </div>
        <img src={url} alt="Thumbnail Preview" className="w-full h-auto max-h-[85vh] object-contain bg-gray-100 dark:bg-gray-800" />
      </div>
    </div>
  );
}

function getThumbnailUrl(videoId, type = 'hd') {
  if (!videoId) return "";
  if (type === 'hd') return `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

const STATUS_META = {
  todo: { label: "To Do", color: "text-gray-400 dark:text-gray-500", pill: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300" },
  in_progress: { label: "In Progress", color: "text-blue-500", pill: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" },
  completed: { label: "Done", color: "text-emerald-500", pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" },
};
const STATUS_ORDER = ["todo", "in_progress", "completed"];
const NEXT_STATUS = { todo: "in_progress", in_progress: "completed" };
const PREV_STATUS = { in_progress: "todo", completed: "in_progress" };

const PLATFORM_META = {
  youtube: { icon: Youtube, label: "YouTube", color: "text-red-500", bg: "bg-red-50 dark:bg-red-950/20" },
  instagram: { icon: Instagram, label: "Instagram", color: "text-pink-500", bg: "bg-pink-50 dark:bg-pink-950/20" },
  facebook: { icon: Facebook, label: "Facebook", color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-950/20" },
  website: { icon: Globe, label: "Website", color: "text-gray-500", bg: "bg-gray-50 dark:bg-gray-800" },
};

const FORMAT_OPTIONS = [
  { value: "short", label: "Shorts" },
  { value: "long", label: "Long" },
];

const CONTENT_TYPE_OPTIONS = [
  { value: "social", label: "Social" },
  { value: "news", label: "News" },
];

const CONTENT_TYPE_PILL = {
  social: "bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300",
  news: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
};

const taskMatchesAssigneeFilter = (task, filterKey) => {
  if (!filterKey) return true;
  const assignees = Array.isArray(task.assignedTo)
    ? task.assignedTo.filter(Boolean)
    : task.assignedTo
      ? [task.assignedTo]
      : [];
  if (filterKey === "Unassigned") return assignees.length === 0;
  return assignees.some((a) => String(a).toLowerCase() === filterKey.toLowerCase());
};

const FORMAT_PILL = {
  short: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
  long: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300",
};

const ASSIGNED_PILL = {
  pooja: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300",
  mahalakshmi: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
};

function assignedPillClass(key) {
  const style = getAssigneeStyleKey(key);
  return ASSIGNED_PILL[style] || getAssigneePillClass(key);
}

const VIEWS_PILL =
  "bg-emerald-50 text-emerald-800 border border-emerald-200/80 dark:bg-emerald-900/30 dark:text-emerald-200 dark:border-emerald-800/50";

const TASK_TITLE_MAX_LEN = 60;

function truncateTaskTitle(title, maxLen = TASK_TITLE_MAX_LEN) {
  const text = String(title || "");
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen)}...`;
}

/** Fixed widths for TaskRow pill groups — keeps columns aligned across rows. */
const TASK_ROW_PILL_SIZES = {
  contentType: "justify-center shrink-0 w-[3.75rem] sm:w-[4.25rem]",
  format: "justify-center shrink-0 w-[3.25rem] sm:w-[3.5rem]",
  assignee: "justify-center shrink-0 w-[9.375rem] sm:w-[10.5rem] truncate",
  wordCount: "justify-center shrink-0 w-[2.75rem] sm:w-[3rem]",
};

/** Fixed width for DateGroup assignee metric pills (count, L, S). */
const DATE_GROUP_METRIC_PILL_WIDTH = "justify-center shrink-0 w-[1.75rem] tabular-nums";

/** DateGroup header grid — fixed columns so pills/buttons align across all date rows. */
const DATE_GROUP_HEADER_GRID =
  "md:grid md:grid-cols-[14rem_auto_minmax(12rem,auto)_9rem_minmax(0,1fr)_auto] md:items-center md:gap-x-2";
const DATE_GROUP_DATE_COL = "flex items-center gap-2 min-w-0 md:col-start-1";
const DATE_GROUP_IN_PROGRESS_COL =
  "flex items-center shrink-0 md:col-start-2";
const DATE_GROUP_ACTIONS_COL =
  "flex items-center gap-2 shrink-0 md:col-start-3";
const DATE_GROUP_SUMMARY_COL =
  "hidden md:flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white/60 dark:bg-gray-800/60 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700/50 shadow-sm shrink-0 md:col-start-4 md:w-[9rem]";
const DATE_GROUP_ASSIGNEES_COL =
  "flex flex-nowrap items-center gap-2 overflow-x-auto min-w-0 md:col-start-5 pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const DATE_GROUP_DELETE_VO_COL =
  "flex items-center justify-end shrink-0 md:col-start-6";

/** Prefer numeric `views`; otherwise parse `viewsText` (commas, optional K/M/L suffix). */
function parseViewsCount(task) {
  if (task?.views != null && Number.isFinite(Number(task.views))) {
    return Math.round(Number(task.views));
  }
  const s = String(task?.viewsText || "")
    .replace(/,/g, "")
    .trim();
  if (!s) return null;
  const suffixed = s.match(/(\d+(?:\.\d+)?)\s*([kKmMlL])\b/i);
  if (suffixed) {
    let n = parseFloat(suffixed[1]);
    const u = suffixed[2].toLowerCase();
    if (u === "k") n *= 1000;
    else if (u === "m") n *= 1_000_000;
    else if (u === "l") n *= 100_000;
    return Number.isFinite(n) ? Math.round(n) : null;
  }
  const digits = s.replace(/[^\d]/g, "");
  if (!digits) return null;
  const n = parseInt(digits, 10);
  return Number.isFinite(n) ? n : null;
}

/** Thousands as K, lakhs (1e5) as L — for compact row pills. */
function formatViewsKL(n) {
  const x = Math.round(Number(n));
  if (!Number.isFinite(x) || x <= 0) return null;
  const oneDec = (v) => {
    const r = Math.round(v * 10) / 10;
    const str = r.toFixed(1);
    return str.endsWith(".0") ? String(Math.round(r)) : str;
  };
  if (x < 1000) return String(x);
  if (x < 100_000) return `${oneDec(x / 1000)}K`;
  return `${oneDec(x / 100_000)}L`;
}

const ZERO_BOARD_STATS = {
  overdue: 0,
  today: 0,
  thisWeek: 0,
  backlog: 0,
  scheduled: 0,
  completed: 0,
  active: 0,
};

function exportToCsv(tasks) {
  const headers = ["Title", "Platform", "Format", "Channel Type", "Channel", "Status", "Scheduled Date", "Views", "Notes", "Script", "Voice Over", "URL"];
  const rows = tasks.map((t) => {
    const viewsNum = parseViewsCount(t);
    return [
    `"${(t.title || "").replace(/"/g, '""')}"`,
    t.platform || "youtube",
    t.contentFormat || "",
    t.channelType || "",
    `"${(t.channelName || "").replace(/"/g, '""')}"`,
    (STATUS_META[t.status]?.label) || t.status,
    t.scheduledDate ? toDateKey(t.scheduledDate) : "",
    viewsNum != null ? String(viewsNum) : (t.viewsText || t.views || ""),
    `"${(t.notes || "").replace(/"/g, '""')}"`,
    `"${(t.script || "").replace(/"/g, '""')}"`,
    `"${(t.voiceOverOriginalName || "").replace(/"/g, '""')}"`,
    getTaskUrl(t) || "",
  ];
  });
  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  // Prepend UTF-8 BOM (\uFEFF) so Excel and mobile sheet viewers parse the CSV as UTF-8
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `production-hub-${toDateKey(new Date())}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function toDateKey(d) {
  if (!d || d === "null" || d === "undefined") return "";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "";
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function formatDateLabel(key) {
  if (!key || key === "no-date") return "No date";
  const d = new Date(key + "T00:00:00");
  const today = new Date();
  const todayKey = toDateKey(today);
  const tmrw = new Date(today);
  tmrw.setDate(tmrw.getDate() + 1);
  const tmrwKey = toDateKey(tmrw);
  const yest = new Date(today);
  yest.setDate(yest.getDate() - 1);
  const yestKey = toDateKey(yest);
  const label = d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" });
  if (key === todayKey) return `Today — ${label}`;
  if (key === tmrwKey) return `Tomorrow — ${label}`;
  if (key === yestKey) return `Yesterday — ${label}`;
  return label;
}

function getDateCategory(key) {
  if (!key || key === "no-date") return "backlog";
  const today = toDateKey(new Date());
  if (key < today) return "overdue";
  if (key === today) return "today";
  return "upcoming";
}

function detectPlatform(url) {
  if (!url) return "website";
  const u = url.toLowerCase();
  if (u.includes("youtube.com") || u.includes("youtu.be")) return "youtube";
  if (u.includes("instagram.com")) return "instagram";
  if (u.includes("facebook.com") || u.includes("fb.com") || u.includes("fb.watch")) return "facebook";
  return "website";
}

function extractYoutubeId(url) {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function getTaskUrl(task) {
  if (task.url) return task.url;
  if (task.videoId && (task.platform === "youtube" || !task.platform)) {
    return `https://www.youtube.com/watch?v=${task.videoId}`;
  }
  return null;
}

function getTaskThumbnail(task) {
  if (task.thumbnail) return task.thumbnail;
  const ytId = task.videoId || extractYoutubeId(task.url);
  if (ytId) return `https://i.ytimg.com/vi/${ytId}/default.jpg`;
  return null;
}

/* ─── Status Checkbox ─── */
function StatusCheckbox({ status, onClick }) {
  if (status === "completed") {
    return (
      <button onClick={onClick} className="flex-shrink-0 text-emerald-500 hover:text-emerald-600 transition-colors" title="Mark incomplete">
        <CheckSquare size={24} />
      </button>
    );
  }
  if (status === "in_progress") {
    return (
      <button onClick={onClick} className="flex-shrink-0 relative" title="Mark done">
        <Square size={24} className="text-blue-400" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-3 h-3 rounded-sm bg-blue-400" />
        </div>
      </button>
    );
  }
  return (
    <button onClick={onClick} className="flex-shrink-0 text-gray-300 dark:text-gray-600 hover:text-gray-400 dark:hover:text-gray-500 transition-colors" title="Start task">
      <Square size={24} />
    </button>
  );
}

/* ─── Platform Icon ─── */
function PlatformIcon({ platform, size = 8 }) {
  const meta = PLATFORM_META[platform] || PLATFORM_META.website;
  const Icon = meta.icon;
  return <Icon size={size} className={`${meta.color} flex-shrink-0`} />;
}

function hasTaskNotes(task) {
  return Boolean(String(task?.notes ?? "").trim());
}

function hasTaskScript(task) {
  return (
    Boolean(String(task?.script ?? "").trim()) ||
    Boolean(String(task?.ttMediaScript ?? "").trim()) ||
    Boolean(String(task?.ttBharatScript ?? "").trim())
  );
}

/** Combined word count across Tamil Thuli, TT Media, and TT Bharat scripts. */
function taskScriptWordCount(task) {
  return (
    countWords(task?.script) +
    countWords(task?.ttMediaScript) +
    countWords(task?.ttBharatScript)
  );
}

function hasTaskVoiceOver(task) {
  return Boolean(String(task?.voiceOverStoredName ?? "").trim());
}

function formatTaskAssignees(task) {
  const assignedTo = task?.assignedTo;
  if (!assignedTo || (Array.isArray(assignedTo) && assignedTo.length === 0)) return "Unassigned";
  const arr = Array.isArray(assignedTo) ? assignedTo.filter(Boolean) : [assignedTo].filter(Boolean);
  return arr.map(getAssigneeDisplayName).join(", ");
}

function DeleteDateVoiceOversModal({ dateKey, tasks, onClose, onConfirm, loading }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, loading]);

  if (!tasks?.length) return null;
  const dateLabel = formatDateLabel(dateKey);

  return (
    <div className="fixed inset-0 z-[210] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => {
          if (!loading) onClose();
        }}
        aria-label="Close"
      />
      <div
        role="alertdialog"
        aria-labelledby="date-vo-delete-title"
        aria-describedby="date-vo-delete-desc"
        className="relative z-10 w-full sm:max-w-lg overflow-hidden rounded-t-3xl sm:rounded-2xl border-t sm:border border-red-200/80 dark:border-red-900/50 bg-white dark:bg-gray-900 shadow-2xl animate-in slide-in-from-bottom sm:zoom-in duration-300 max-h-[90vh] flex flex-col"
      >
        <div className="w-12 h-1 bg-gray-300 dark:bg-gray-700 rounded-full mx-auto my-3 sm:hidden shrink-0" />

        <div className="flex items-start gap-3 px-5 py-4 shrink-0">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400">
            <Trash2 size={20} aria-hidden />
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 id="date-vo-delete-title" className="text-sm font-bold text-gray-900 dark:text-white leading-snug">
              Delete voice-overs for {dateLabel}?
            </h2>
            <p id="date-vo-delete-desc" className="text-xs text-gray-600 dark:text-gray-400 mt-2 leading-relaxed">
              This removes {tasks.length} audio file{tasks.length === 1 ? "" : "s"} from tasks on this date. You can upload new files later.
            </p>
          </div>
        </div>

        <div className="px-5 pb-2 min-h-0 flex-1 overflow-y-auto custom-scrollbar">
          <p className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-2">
            Files to remove ({tasks.length})
          </p>
          <ul className="space-y-2">
            {tasks.map((task) => {
              const fileName = String(task.voiceOverOriginalName || "").trim() || "Uploaded file";
              return (
                <li
                  key={task._id}
                  className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-100 dark:border-gray-800"
                >
                  <p className="text-xs font-semibold text-gray-900 dark:text-white truncate" title={task.title || ""}>
                    {task.title || "Untitled task"}
                  </p>
                  <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center sm:gap-3 gap-0.5 text-[11px] text-gray-600 dark:text-gray-400">
                    <span className="truncate min-w-0" title={fileName}>
                      <Mic size={10} className="inline mr-1 text-emerald-500 shrink-0" aria-hidden />
                      {fileName}
                    </span>
                    <span className="shrink-0 text-gray-500 dark:text-gray-500">
                      {formatTaskAssignees(task)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex justify-end gap-2 px-5 py-3.5 bg-gray-50/80 dark:bg-gray-900/50 border-t border-gray-100 dark:border-gray-800 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-850 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="inline-flex items-center justify-center gap-1.5 min-w-[7.5rem] px-4 py-2 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-60 shadow-sm shadow-red-500/20 active:scale-95"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
            <span>{loading ? "Removing…" : `Delete ${tasks.length}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Notes / script / voice-over detail modal ─── */
function TaskDetailModal({ task, onClose, onDownloadVoiceOver, voiceOverDownloadingIds, playingTaskId, audioPlaying, audioLoading, onPlayToggle }) {
  if (!task) return null;
  const notesBody = String(task.notes ?? "").trim();
  const scriptBody = String(task.script ?? "").trim();
  const ttMediaBody = String(task.ttMediaScript ?? "").trim();
  const ttBharatBody = String(task.ttBharatScript ?? "").trim();
  const hasVoice = hasTaskVoiceOver(task);
  const voiceDownloading = voiceOverDownloadingIds?.has(String(task._id)) ?? false;
  const isPlayingThisTask = playingTaskId === String(task._id);
  const titleBits = [];
  if (notesBody) titleBits.push("Notes");
  if (scriptBody) titleBits.push("Tamil Thuli");
  if (ttMediaBody) titleBits.push("TT Media");
  if (ttBharatBody) titleBits.push("TT Bharat");
  if (hasVoice) titleBits.push("Voice-over");
  const modalTitle = titleBits.length ? titleBits.join(" · ") : "Details";

  return (
    <div className="fixed inset-0 z-[96] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-labelledby="task-detail-modal-title"
        className="relative w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800">
          <div className="min-w-0">
            <h3 id="task-detail-modal-title" className="text-sm font-bold text-gray-900 dark:text-white leading-snug line-clamp-2">
              {modalTitle}
            </h3>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">{task.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex-shrink-0"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
        <div className="px-4 py-3 overflow-y-auto custom-scrollbar flex-1 min-h-0 space-y-4">
          {notesBody && (
            <section>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">Notes</h4>
              <pre className="whitespace-pre-wrap text-[13px] text-gray-800 dark:text-gray-100 leading-relaxed font-sans break-words">
                {notesBody}
              </pre>
            </section>
          )}
          {scriptBody && (
            <section>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">Tamil Thuli Script</h4>
              <pre className="whitespace-pre-wrap text-[13px] text-gray-800 dark:text-gray-100 leading-relaxed font-sans break-words">
                {scriptBody}
              </pre>
            </section>
          )}
          {ttMediaBody && (
            <section>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">TT Media Script</h4>
              <pre className="whitespace-pre-wrap text-[13px] text-gray-800 dark:text-gray-100 leading-relaxed font-sans break-words">
                {ttMediaBody}
              </pre>
            </section>
          )}
          {ttBharatBody && (
            <section>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">TT Bharat Script</h4>
              <pre className="whitespace-pre-wrap text-[13px] text-gray-800 dark:text-gray-100 leading-relaxed font-sans break-words">
                {ttBharatBody}
              </pre>
            </section>
          )}
          {hasVoice && (
            <section>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">Voice-over</h4>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] text-gray-700 dark:text-gray-200 truncate max-w-[200px]" title={task.voiceOverOriginalName || ""}>
                  {task.voiceOverOriginalName || "Uploaded file"}
                </span>
                
                <button
                  type="button"
                  disabled={audioLoading && isPlayingThisTask}
                  onClick={() => onPlayToggle?.(task)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    isPlayingThisTask && audioPlaying
                      ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20"
                      : "bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700"
                  }`}
                >
                  {audioLoading && isPlayingThisTask ? (
                    <Loader2 size={12} className="animate-spin shrink-0" aria-hidden />
                  ) : isPlayingThisTask && audioPlaying ? (
                    <Pause size={12} className="shrink-0" />
                  ) : (
                    <PlayCircle size={12} className="shrink-0" />
                  )}
                  <span>{isPlayingThisTask && audioPlaying ? "Playing" : "Listen"}</span>
                </button>

                <button
                  type="button"
                  disabled={voiceDownloading}
                  aria-busy={voiceDownloading}
                  onClick={() => onDownloadVoiceOver?.(task)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-70 disabled:cursor-wait disabled:pointer-events-none shadow-sm"
                >
                  {voiceDownloading ? (
                    <Loader2 size={12} className="animate-spin shrink-0" aria-hidden />
                  ) : (
                    <Download size={12} className="shrink-0" aria-hidden />
                  )}
                  Download file
                </button>
              </div>
            </section>
          )}
        </div>
        <div className="px-4 py-2.5 border-t border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-800/50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-200/80 dark:hover:bg-gray-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Inline Row for a single task ─── */
const TaskRow = memo(function TaskRow({ 
  task, onMove, onDelete, onEdit, onOpenDetail, onDownloadVoiceOver, voiceOverDownloadingIds,
  playingTaskId, audioPlaying, audioLoading, onPlayToggle
}) {
  const handleDragStart = (e) => {
    e.dataTransfer.setData("taskId", task._id);
    e.dataTransfer.effectAllowed = "move";
  };

  const meta = STATUS_META[task.status] || STATUS_META.todo;
  const platform = task.platform || "youtube";
  const taskUrl = getTaskUrl(task);
  const thumb = getTaskThumbnail(task);
  const platMeta = PLATFORM_META[platform] || PLATFORM_META.website;
  const isPlayingThisTask = playingTaskId === String(task._id);

  const handleStatusClick = () => {
    const next = NEXT_STATUS[task.status];
    if (next) onMove(task._id, next);
    else onMove(task._id, PREV_STATUS[task.status]);
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className="group flex flex-col sm:flex-row sm:items-center gap-2 px-2.5 py-2 sm:py-1 bg-white dark:bg-gray-800/80 rounded-lg border border-gray-100 dark:border-gray-700/50 hover:border-blue-400/60 dark:hover:border-blue-700/60 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 transition-all duration-300 hover:shadow-sm cursor-grab active:cursor-grabbing"
    >
      {/* Group 1: Main Info (Checkbox, Edit/Delete Actions, Thumbnail, Title/Channel/Views) */}
      <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto sm:flex-1 sm:contents">
        {/* Checkbox */}
        <div className="scale-100 flex-shrink-0">
          <StatusCheckbox status={task.status} onClick={handleStatusClick} />
        </div>

        {/* Actions (Edit Icon, Delete Icon) - Left on desktop, Right-aligned on mobile */}
        <div className="flex-shrink-0 flex items-center gap-0.5 opacity-60 sm:opacity-40 group-hover:opacity-100 transition-opacity ml-auto sm:ml-0 order-last sm:order-none">
          <button
            onClick={(e) => { e.stopPropagation(); onEdit(task); }}
            className="p-1 rounded-lg text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/40 transition-colors"
            title="Edit"
          >
            <Pencil className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); if (confirm("Delete this task?")) onDelete(task._id); }}
            className="p-1 rounded-lg text-gray-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            title="Delete"
          >
            <Trash2 className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
          </button>
        </div>

        {/* Video ID Big Pill on desktop */}
        {task.customVideoId && (
          <span className="hidden sm:inline-flex flex-shrink-0 items-center justify-center px-3 py-1 rounded-full text-xs font-black bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-700/60 shadow-sm min-h-[28px]">
            ID: {task.customVideoId}
          </span>
        )}

        {/* Thumbnail / Platform icon (video Image) */}
        {thumb ? (
          <a
            href={taskUrl || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-shrink-0 w-10 h-6 sm:w-12 sm:h-7.5 rounded-md overflow-hidden bg-gray-100 dark:bg-gray-700 relative group/thumb shadow-sm"
          >
            <img src={thumb} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover/thumb:scale-110" loading="lazy" />
            <div className="absolute inset-0 bg-black/0 group-hover/thumb:bg-black/20 transition-colors flex items-center justify-center">
              <ExternalLink size={12} className="text-white opacity-0 group-hover/thumb:opacity-100 transition-opacity" />
            </div>
            {task.duration && (
              <span className="absolute bottom-0 right-0 px-1 py-0.5 bg-black/75 text-[9px] font-semibold text-white rounded-tl">
                {task.duration}
              </span>
            )}
          </a>
        ) : (
          <a
            href={taskUrl || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex-shrink-0 w-9 h-5.5 sm:w-10 sm:h-6.5 rounded flex items-center justify-center ${platMeta.bg}`}
          >
            <PlatformIcon platform={platform} size={14} />
          </a>
        )}

        {/* Title + channel */}
        <div className="flex-1 min-w-0">
          <p
            className={`text-[11px] sm:text-[11px] font-semibold leading-tight ${task.status === "completed" ? "line-through text-gray-400 dark:text-gray-500" : "text-gray-900 dark:text-white"}`}
            title={task.title || ""}
          >
            {truncateTaskTitle(task.title)}
          </p>
          <div className="flex items-center gap-1 mt-0.5 opacity-80 scale-90 sm:scale-95 origin-left">
            <PlatformIcon platform={platform} size={7} />
            {task.channelName && (
              <span className="text-[7.5px] text-gray-500 dark:text-gray-400 truncate max-w-[8rem]">
                {task.channelName}
              </span>
            )}
            {/* Views count pill inline on desktop */}
            {(() => {
              const viewsN = parseViewsCount(task);
              const viewsShort = viewsN != null ? formatViewsKL(viewsN) : null;
              if (!viewsShort) return null;
              return (
                <>
                  <span className="hidden sm:inline-block w-0.5 h-0.5 rounded-full bg-gray-300 dark:bg-gray-600 flex-shrink-0" />
                  <span
                    className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-tight shadow-sm min-h-[26px] ${VIEWS_PILL}`}
                    title={`${viewsN.toLocaleString("en-IN")} views`}
                  >
                    <Eye size={11} className="flex-shrink-0 opacity-90" />
                    {viewsShort}
                  </span>
                </>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Group 2: Pills (Notes, Assignees, Format, Script, Word count, VO, Status, Undo) */}
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto pl-8 sm:pl-0 sm:contents">
        {/* Custom Video ID Pill on mobile */}
        {task.customVideoId && (
          <span className="inline-flex sm:hidden flex-shrink-0 items-center justify-center px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-700/60 shadow-sm min-h-[22px]">
            ID: {task.customVideoId}
          </span>
        )}

        {/* Views count pill on mobile */}
        {(() => {
          const viewsN = parseViewsCount(task);
          const viewsShort = viewsN != null ? formatViewsKL(viewsN) : null;
          if (!viewsShort) return null;
          return (
            <span
              className={`inline-flex sm:hidden items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold tracking-tight shadow-sm min-h-[22px] ${VIEWS_PILL}`}
              title={`${viewsN.toLocaleString("en-IN")} views`}
            >
              <Eye size={10} className="flex-shrink-0 opacity-90" />
              {viewsShort}
            </span>
          );
        })()}

        {/* Notes — opens detail modal */}
        {hasTaskNotes(task) && (
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetail?.(task);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-bold uppercase tracking-wide bg-sky-50 text-sky-800 border border-sky-200/90 dark:bg-sky-900/35 dark:text-sky-100 dark:border-sky-700/60 shadow-sm hover:bg-sky-100 dark:hover:bg-sky-900/55 hover:border-sky-300 dark:hover:border-sky-500 transition-colors cursor-pointer min-h-[22px] sm:min-h-[26px]"
            title="Notes — tap to read"
            aria-label="Open notes"
          >
            <FileText size={12} className="flex-shrink-0 opacity-90 sm:w-3.5 sm:h-3.5" aria-hidden />
            <span>Notes</span>
          </button>
        )}

        {/* Assigned Users */}
        {task.assignedTo && task.assignedTo.length > 0 && (
          <div className="flex items-center gap-1 flex-shrink-0">
            {task.assignedTo.map((name) => (
              <span
                key={name}
                title={getAssigneeDisplayName(name)}
                className={`inline-flex items-center px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] md:text-[11px] font-bold uppercase tracking-wide border border-transparent shadow-sm min-h-[22px] sm:min-h-[26px] ${TASK_ROW_PILL_SIZES.assignee} ${assignedPillClass(name)}`}
              >
                {getAssigneeDisplayName(name)}
              </span>
            ))}
          </div>
        )}

        {task.contentType && (CONTENT_TYPE_OPTIONS.some((o) => o.value === task.contentType)) && (
          <span
            className={`inline-flex items-center text-[9px] sm:text-[10px] md:text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full shadow-sm border border-transparent min-h-[22px] sm:min-h-[26px] ${TASK_ROW_PILL_SIZES.contentType} ${CONTENT_TYPE_PILL[task.contentType] || "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"}`}
          >
            {CONTENT_TYPE_OPTIONS.find((o) => o.value === task.contentType)?.label || task.contentType}
          </span>
        )}

        {/* Content format pills */}
        {task.contentFormat && (
          <div className="flex items-center gap-1 flex-shrink-0">
            {(Array.isArray(task.contentFormat) ? task.contentFormat : [task.contentFormat]).map(fmt => (
              <span
                key={fmt}
                className={`inline-flex items-center text-[9px] sm:text-[10px] md:text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full shadow-sm border border-transparent min-h-[22px] sm:min-h-[26px] ${TASK_ROW_PILL_SIZES.format} ${FORMAT_PILL[fmt] || "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"}`}
              >
                {FORMAT_OPTIONS.find((f) => f.value === fmt)?.label || fmt}
              </span>
            ))}
          </div>
        )}

        {/* Script — opens same detail modal */}
        {hasTaskScript(task) && (
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetail?.(task);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-bold uppercase tracking-wide bg-violet-50 text-violet-800 border border-violet-200/90 dark:bg-violet-900/35 dark:text-violet-100 dark:border-violet-700/60 shadow-sm hover:bg-violet-100 dark:hover:bg-violet-900/55 hover:border-violet-300 dark:hover:border-violet-500 transition-colors cursor-pointer min-h-[22px] sm:min-h-[26px]"
            title="Script — tap to read"
            aria-label="Open script"
          >
            <ScrollText size={12} className="flex-shrink-0 opacity-90 sm:w-3.5 sm:h-3.5" aria-hidden />
            <span>Script</span>
          </button>
        )}

        {hasTaskScript(task) && (() => {
          const scriptWordCount = taskScriptWordCount(task);
          if (!scriptWordCount) return null;
          return (
            <span
              className={`inline-flex items-center px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-bold tabular-nums tracking-tight bg-violet-50/70 text-violet-700 border border-violet-200/70 dark:bg-violet-900/25 dark:text-violet-200 dark:border-violet-700/50 shadow-sm min-h-[22px] sm:min-h-[26px] ${TASK_ROW_PILL_SIZES.wordCount}`}
              title={`${scriptWordCount.toLocaleString()} words`}
            >
              {scriptWordCount}w
            </span>
          );
        })()}

        {/* Voice-over (VO) */}
        {hasTaskVoiceOver(task) && (
          <button
            type="button"
            disabled={audioLoading && isPlayingThisTask}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onPlayToggle?.(task);
            }}
            className={`inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-bold uppercase tracking-wide transition-all min-h-[22px] sm:min-h-[26px] ${
              isPlayingThisTask && audioPlaying
                ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-transparent shadow-md shadow-indigo-500/20 active:scale-95 cursor-pointer"
                : "bg-emerald-50 text-emerald-800 border border-emerald-200/90 dark:bg-emerald-900/35 dark:text-emerald-100 dark:border-emerald-700/60 shadow-sm hover:bg-emerald-100 dark:hover:bg-emerald-900/55 hover:border-emerald-300 dark:hover:border-emerald-500 active:scale-95 cursor-pointer"
            }`}
            title={isPlayingThisTask && audioPlaying ? "Voice-over — playing (click to pause)" : "Voice-over — listen inline"}
            aria-label={isPlayingThisTask && audioPlaying ? "Pause voice-over" : "Listen to voice-over"}
          >
            {audioLoading && isPlayingThisTask ? (
              <Loader2 size={12} className="flex-shrink-0 opacity-90 animate-spin sm:w-3.5 sm:h-3.5" aria-hidden />
            ) : isPlayingThisTask && audioPlaying ? (
              <Pause size={12} className="flex-shrink-0 sm:w-3.5 sm:h-3.5" />
            ) : (
              <Play size={12} className="flex-shrink-0 sm:w-3.5 sm:h-3.5" />
            )}
            <span>VO</span>
          </button>
        )}

        {/* Status text */}
        <span className={`inline-flex items-center gap-1 text-[9px] sm:text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full flex-shrink-0 shadow-sm border border-transparent min-h-[22px] sm:min-h-[26px] ${meta.pill}`}>
          {meta.label}
        </span>

        {/* Move Actions (Undo) */}
        <div className="flex-shrink-0 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          {PREV_STATUS[task.status] && (
            <button
              onClick={() => onMove(task._id, PREV_STATUS[task.status])}
              className="px-2 py-1 rounded-lg text-[12px] font-semibold text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              title={`Back to ${STATUS_META[PREV_STATUS[task.status]].label}`}
            >
              Undo
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

/* ─── Preview Modal helpers ─── */
const PREVIEW_PILL =
  "inline-flex items-center px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-wide border border-transparent shadow-sm min-h-[22px] whitespace-nowrap";

function PreviewClampedText({ text, maxLines = 2 }) {
  const [expanded, setExpanded] = useState(false);
  const trimmed = String(text || "").trim();
  if (!trimmed) return <span className="text-gray-400 text-[11px]">—</span>;
  const isLong = trimmed.length > 72 || trimmed.split("\n").length > maxLines;
  return (
    <button
      type="button"
      onClick={() => isLong && setExpanded((v) => !v)}
      title={trimmed}
      className={`block w-full text-left text-[11px] leading-snug text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words ${
        expanded ? "" : "line-clamp-2"
      } ${isLong ? "cursor-pointer hover:text-gray-900 dark:hover:text-gray-100" : "cursor-default"}`}
    >
      {trimmed}
    </button>
  );
}

function PreviewUrlCell({ task }) {
  const url = getTaskUrl(task);
  if (!url) return <span className="text-gray-400 text-[11px]">—</span>;
  const label = url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 28);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={url}
      className="inline-flex items-center gap-1 text-[11px] font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 hover:underline max-w-[140px] truncate"
    >
      <ExternalLink size={11} className="shrink-0 opacity-70" aria-hidden />
      <span className="truncate">{label}{url.length > label.length + 12 ? "…" : ""}</span>
    </a>
  );
}

/* ─── Preview Modal ─── */
function PreviewModal({ open, onClose, tasks, dateKey, onPreviewThumbnail }) {
  const [copied, setCopied] = useState(false);

  const assignmentSummary = useMemo(() => {
    const summary = {};
    const unassigned = { short: 0, long: 0, count: 0 };
    let hasUnassigned = false;

    tasks.forEach(t => {
      const assignees = Array.isArray(t.assignedTo) ? t.assignedTo : [t.assignedTo].filter(Boolean);
      const formats = Array.isArray(t.contentFormat) ? t.contentFormat : [t.contentFormat].filter(Boolean);
      
      if (assignees.length === 0) {
        hasUnassigned = true;
        unassigned.count = (unassigned.count || 0) + 1;
        formats.forEach(f => {
          const fl = f.toLowerCase();
          if (fl.includes('short')) unassigned.short++;
          else if (fl.includes('long')) unassigned.long++;
        });
      } else {
        assignees.forEach(name => {
          if (!summary[name]) summary[name] = { short: 0, long: 0, count: 0 };
          summary[name].count++;
          formats.forEach(f => {
            const fl = f.toLowerCase();
            if (fl.includes('short')) summary[name].short++;
            else if (fl.includes('long')) summary[name].long++;
          });
        });
      }
    });

    if (hasUnassigned && unassigned.count > 0) {
      summary["Unassigned"] = unassigned;
    }
    return summary;
  }, [tasks]);

  const dailySummary = useMemo(() => {
    let long = 0;
    let short = 0;
    tasks.forEach(t => {
      const formats = Array.isArray(t.contentFormat) ? t.contentFormat : [t.contentFormat].filter(Boolean);
      formats.forEach(f => {
        const fl = f.toLowerCase();
        if (fl.includes('short')) short++;
        else if (fl.includes('long')) long++;
      });
    });
    return { long, short, total: long + short };
  }, [tasks]);

  if (!open) return null;

  // Sort tasks by Assigned to field
  const sortedTasks = [...tasks].sort((a, b) => {
    const getAssignedToString = (task) => {
      if (!task.assignedTo || task.assignedTo.length === 0) return "";
      if (Array.isArray(task.assignedTo)) {
        return task.assignedTo.map(getAssigneeDisplayName).sort().join(", ");
      }
      return getAssigneeDisplayName(task.assignedTo);
    };
    
    const aAssigned = getAssignedToString(a);
    const bAssigned = getAssignedToString(b);
    
    // Empty assignments go to the end
    if (!aAssigned && !bAssigned) {
      const idA = a.customVideoId != null ? Number(a.customVideoId) : Infinity;
      const idB = b.customVideoId != null ? Number(b.customVideoId) : Infinity;
      if (idA !== idB) return idA - idB;
      return 0;
    }
    if (!aAssigned) return 1;
    if (!bAssigned) return -1;
    
    const cmp = aAssigned.localeCompare(bAssigned);
    if (cmp !== 0) return cmp;

    const idA = a.customVideoId != null ? Number(a.customVideoId) : Infinity;
    const idB = b.customVideoId != null ? Number(b.customVideoId) : Infinity;
    return idA - idB;
  });

  const formatAssignedTo = (assignedTo) => {
    if (!assignedTo || assignedTo.length === 0) return "";
    return Array.isArray(assignedTo)
      ? assignedTo.map(getAssigneeDisplayName).join(", ")
      : getAssigneeDisplayName(assignedTo);
  };

  const formatContentFormat = (contentFormat) => {
    if (!contentFormat || contentFormat.length === 0) return "";
    const formatMap = { short: "Shorts", long: "Long" };
    return Array.isArray(contentFormat)
      ? contentFormat.map(f => formatMap[f] || f).join(", ")
      : formatMap[contentFormat] || contentFormat;
  };

  const generatePlainTextTable = () => {
    const tsvCell = (v) =>
      String(v ?? "")
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .replace(/\t/g, " ")
        .replace(/\n/g, " ");
    const headers = ["Channel Type", "Content Type", "Assigned to", "Content Format", "Title", "Notes", "URL"];
    const rows = sortedTasks.map(task => [
      task.channelType || '',
      task.contentType || '',
      formatAssignedTo(task.assignedTo),
      formatContentFormat(task.contentFormat),
      task.title || '',
      tsvCell(task.notes),
      getTaskUrl(task) || ''
    ]);
    
    // Create tab-separated values for easy pasting into Google Sheets
    const tsvContent = [headers.join('\t'), ...rows.map(row => row.join('\t'))].join('\n');
    return tsvContent;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatePlainTextTable());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = generatePlainTextTable();
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-6xl max-h-[90vh] buffer-card shadow-xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-4 py-3 border-b buffer-border shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <h3 className="text-base font-bold buffer-text truncate">
                Preview — {formatDateLabel(dateKey)}
              </h3>

              {dailySummary.total > 0 && (
                <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-buffer-50 dark:bg-gray-800/60 buffer-text border buffer-border shadow-sm tabular-nums">
                  <span className="text-[10px] font-bold uppercase tracking-wide buffer-text-muted">{dailySummary.total} daily</span>
                  <div className="w-px h-3 bg-gray-200 dark:bg-gray-700" />
                  <div className="flex items-center gap-2">
                    {dailySummary.long > 0 && <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">{dailySummary.long}L</span>}
                    {dailySummary.short > 0 && <span className="text-[10px] font-semibold text-orange-600 dark:text-orange-400">{dailySummary.short}S</span>}
                  </div>
                </div>
              )}
            </div>

            {/* Assignment Summary Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {Object.entries(assignmentSummary).map(([name, counts]) => {
                const isUn = name === "Unassigned";
                const styleKey = getAssigneeStyleKey(name);
                const dotColor = isUn ? "bg-amber-400" : (styleKey === "pooja" ? "bg-pink-400" : (styleKey === "mahalakshmi" ? "bg-purple-400" : "bg-primary-400"));
                const textColor = isUn ? "text-amber-600 dark:text-amber-400" : (assignedPillClass(name)?.split(" ").pop() || "text-gray-700 dark:text-gray-300");
                const totalSum = (counts.long || 0) + (counts.short || 0);

                return (
                  <div key={name} className="flex items-center gap-1 bg-buffer-50 dark:bg-gray-800/40 pl-1.5 pr-1 py-0.5 rounded-lg border buffer-border shadow-sm">
                    <div className="flex items-center gap-1 mr-0.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                      <span className={`text-[9px] font-bold uppercase tracking-wide whitespace-nowrap ${textColor}`}>
                        {isUn ? name : assigneeCapsuleLabel(name)}
                      </span>
                    </div>

                    <div className="flex items-center gap-0.5 tabular-nums">
                      {totalSum > 0 && (
                        <span className={`${PREVIEW_PILL} px-1.5 bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-100 dark:border-gray-700 min-h-[20px] text-[9px]`}>
                          {totalSum}
                        </span>
                      )}
                      {counts.long > 0 && (
                        <span className={`${PREVIEW_PILL} px-1.5 ${FORMAT_PILL.long} min-h-[20px] text-[9px]`}>
                          {counts.long}L
                        </span>
                      )}
                      {counts.short > 0 && (
                        <span className={`${PREVIEW_PILL} px-1.5 ${FORMAT_PILL.short} min-h-[20px] text-[9px]`}>
                          {counts.short}S
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                copied
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/25 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/50"
                  : "buffer-button-primary"
              }`}
            >
              {copied ? (
                <>
                  <CheckCircle2 size={14} />
                  Copied!
                </>
              ) : (
                <>
                  <Download size={14} />
                  Copy
                </>
              )}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/60 transition-colors"
              aria-label="Close preview"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto overflow-y-auto max-h-[calc(90vh-76px)] custom-scrollbar flex-1">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-buffer-50 dark:bg-gray-800/95 backdrop-blur-sm">
              <tr>
                <th className="px-2.5 py-2 min-w-[76px] text-[10px] font-semibold buffer-text-muted uppercase tracking-wide border-b buffer-border">
                  Video ID
                </th>
                <th className="px-2.5 py-2 min-w-[108px] text-[10px] font-semibold buffer-text-muted uppercase tracking-wide border-b buffer-border">
                  Taxonomy
                </th>
                <th className="px-2.5 py-2 min-w-[96px] text-[10px] font-semibold buffer-text-muted uppercase tracking-wide border-b buffer-border">
                  Assigned to
                </th>
                <th className="px-2.5 py-2 min-w-[84px] text-[10px] font-semibold buffer-text-muted uppercase tracking-wide border-b buffer-border">
                  Format
                </th>
                <th className="px-2.5 py-2 min-w-[148px] text-[10px] font-semibold buffer-text-muted uppercase tracking-wide border-b buffer-border">
                  Title
                </th>
                <th className="px-2.5 py-2 min-w-[100px] max-w-[140px] text-[10px] font-semibold buffer-text-muted uppercase tracking-wide border-b buffer-border">
                  Notes
                </th>
                <th className="px-2.5 py-2 min-w-[120px] text-[10px] font-semibold buffer-text-muted uppercase tracking-wide border-b buffer-border">
                  URL
                </th>
                <th className="px-2.5 py-2 min-w-[68px] text-[10px] font-semibold buffer-text-muted uppercase tracking-wide border-b buffer-border">
                  Thumbnail
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {sortedTasks.map((task, index) => (
                <tr
                  key={task._id}
                  className={`h-9 transition-colors ${
                    index % 2 === 0
                      ? "bg-white dark:bg-gray-900"
                      : "bg-buffer-50/60 dark:bg-gray-800/25"
                  } hover:bg-primary-50/40 dark:hover:bg-primary-950/15`}
                >
                  <td className="px-2.5 py-1.5 align-middle">
                    {task.customVideoId ? (
                      <span className={`${PREVIEW_PILL} bg-primary-50 text-primary-800 dark:bg-primary-950/30 dark:text-primary-300 border-primary-200/70 dark:border-primary-800/50 tabular-nums`}>
                        ID: {task.customVideoId}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-[11px]">—</span>
                    )}
                  </td>
                  <td className="px-2.5 py-1.5 align-middle">
                    {task.channelType ? (
                      <span className={`${PREVIEW_PILL} bg-violet-50 text-violet-800 dark:bg-violet-950/25 dark:text-violet-300 border-violet-200/70 dark:border-violet-800/50 max-w-[140px] truncate`} title={task.channelType}>
                        {task.channelType}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-[11px]">—</span>
                    )}
                  </td>
                  <td className="px-2.5 py-1.5 align-middle">
                    {formatAssignedTo(task.assignedTo) ? (
                      <div className="flex flex-wrap gap-1">
                        {(Array.isArray(task.assignedTo) ? task.assignedTo : [task.assignedTo]).map(assignee => (
                          <span
                            key={assignee}
                            className={`${PREVIEW_PILL} ${assignedPillClass(assignee)}`}
                          >
                            {assigneeCapsuleLabel(assignee)}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-gray-400 text-[11px]">—</span>
                    )}
                  </td>
                  <td className="px-2.5 py-1.5 align-middle">
                    {formatContentFormat(task.contentFormat) ? (
                      <div className="flex flex-wrap gap-1">
                        {(Array.isArray(task.contentFormat) ? task.contentFormat : [task.contentFormat]).map(format => (
                          <span
                            key={format}
                            className={`${PREVIEW_PILL} ${FORMAT_PILL[format] || "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"}`}
                          >
                            {format === 'short' ? 'Shorts' : format === 'long' ? 'Long' : format}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-gray-400 text-[11px]">—</span>
                    )}
                  </td>
                  <td className="px-2.5 py-1.5 align-middle max-w-[220px]">
                    {task.title ? (
                      <span className="block text-[11px] font-medium buffer-text truncate" title={task.title}>
                        {truncateTaskTitle(task.title)}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-[11px]">—</span>
                    )}
                  </td>
                  <td className="px-2.5 py-1.5 align-middle max-w-[140px]">
                    <PreviewClampedText text={task.notes} />
                  </td>
                  <td className="px-2.5 py-1.5 align-middle max-w-[148px]">
                    <PreviewUrlCell task={task} />
                  </td>
                  <td className="px-2.5 py-1.5 align-middle">
                    {task.videoId || extractYoutubeId(task.url) ? (
                      <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400/80 shadow-sm border border-amber-100/50 dark:border-amber-800/30 min-h-[22px]">
                        <button
                          type="button"
                          onClick={() => onPreviewThumbnail(getThumbnailUrl(task.videoId || extractYoutubeId(task.url), 'hd'))}
                          className="text-[9px] font-bold uppercase hover:text-amber-700 dark:hover:text-amber-200 transition-colors"
                          title="High Definition"
                        >
                          HD
                        </button>
                        <div className="w-px h-3 bg-amber-200/60 dark:bg-amber-700/60" />
                        <button
                          type="button"
                          onClick={() => onPreviewThumbnail(getThumbnailUrl(task.videoId || extractYoutubeId(task.url), 'sd'))}
                          className="text-[9px] font-bold uppercase hover:text-amber-700 dark:hover:text-amber-200 transition-colors"
                          title="Standard Definition"
                        >
                          SD
                        </button>
                      </div>
                    ) : task.thumbnail ? (
                      <button
                        type="button"
                        onClick={() => onPreviewThumbnail(task.thumbnail)}
                        className={`${PREVIEW_PILL} bg-amber-50 text-amber-700 dark:bg-amber-950/25 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/50 hover:bg-amber-100 dark:hover:bg-amber-950/40`}
                      >
                        View
                      </button>
                    ) : (
                      <span className="text-gray-400 text-[11px]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
/* ─── Content Allocation (Resource × Channel) ─── */
function resolvePublishChannelIds(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => {
      if (v && typeof v === "object" && v._id) return String(v._id);
      return String(v || "").trim();
    })
    .filter(Boolean);
}

const EXCLUDED_ALLOCATION_CHANNEL_KEYS = new Set([
  "makkalkaruthu",
  "vazhalaamazhagaaga",
]);

function normalizeAllocationChannelKey(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function isExcludedAllocationChannel(name) {
  return EXCLUDED_ALLOCATION_CHANNEL_KEYS.has(normalizeAllocationChannelKey(name));
}

/** Mutual-exclusive bucket: Full (long) > Social > News. */
function categorizeAllocationBucket(task) {
  const formats = Array.isArray(task?.contentFormat)
    ? task.contentFormat
    : task?.contentFormat
      ? [task.contentFormat]
      : [];
  const isLong = formats.some((f) => String(f).toLowerCase().includes("long"));
  if (isLong) return "full";
  if (task?.contentType === "social") return "social";
  if (task?.contentType === "news") return "news";
  return null;
}

function emptyAllocationCounts() {
  return { social: 0, news: 0, full: 0, total: 0 };
}

function buildResourceAllocation(tasks, channelById) {
  const byResource = new Map();

  for (const task of tasks || []) {
    const bucket = categorizeAllocationBucket(task);
    if (!bucket) continue;

    const channelNames = getAllocationChannelNames(task, channelById);
    if (channelNames.length === 0) continue;

    const assignees = Array.isArray(task.assignedTo)
      ? task.assignedTo.filter(Boolean)
      : task.assignedTo
        ? [task.assignedTo]
        : [];
    const resourceEntries =
      assignees.length === 0
        ? [{ key: "Unassigned", name: "Unassigned" }]
        : assignees.map((a) => ({
            key: String(a),
            name: getAssigneeDisplayName(a) || String(a),
          }));

    for (const resource of resourceEntries) {
      if (!byResource.has(resource.key)) {
        byResource.set(resource.key, {
          key: resource.key,
          name: resource.name,
          channels: new Map(),
        });
      }
      const res = byResource.get(resource.key);
      for (const channelName of channelNames) {
        if (!res.channels.has(channelName)) {
          res.channels.set(channelName, emptyAllocationCounts());
        }
        const counts = res.channels.get(channelName);
        counts[bucket] += 1;
        counts.total += 1;
      }
    }
  }

  const resources = Array.from(byResource.values())
    .map((r) => ({
      key: r.key,
      name: r.name,
      channels: Array.from(r.channels.entries())
        .map(([name, counts]) => ({ name, ...counts }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .filter((r) => r.channels.length > 0)
    .sort((a, b) => {
      if (a.key === "Unassigned") return 1;
      if (b.key === "Unassigned") return -1;
      return a.name.localeCompare(b.name);
    });

  const totals = emptyAllocationCounts();
  for (const r of resources) {
    for (const c of r.channels) {
      totals.social += c.social;
      totals.news += c.news;
      totals.full += c.full;
      totals.total += c.total;
    }
  }

  return { resources, totals };
}

/** Unique videos per channel (each task counted once per publish channel). */
function buildChannelAllocation(tasks, channelById) {
  const byChannel = new Map();

  for (const task of tasks || []) {
    const bucket = categorizeAllocationBucket(task);
    if (!bucket) continue;

    const channelNames = getAllocationChannelNames(task, channelById);
    if (channelNames.length === 0) continue;

    for (const channelName of channelNames) {
      if (!byChannel.has(channelName)) {
        byChannel.set(channelName, emptyAllocationCounts());
      }
      const counts = byChannel.get(channelName);
      counts[bucket] += 1;
      counts.total += 1;
    }
  }

  const channels = Array.from(byChannel.entries())
    .map(([name, counts]) => ({ name, ...counts }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const totals = emptyAllocationCounts();
  for (const c of channels) {
    totals.social += c.social;
    totals.news += c.news;
    totals.full += c.full;
    totals.total += c.total;
  }

  return { channels, totals };
}

function getAllocationChannelNames(task, channelById) {
  const names = [];
  const seen = new Set();
  for (const id of resolvePublishChannelIds(task?.publishChannels)) {
    const ch = channelById?.get?.(String(id));
    const name = String(ch?.name || ch?.label || "").trim() || "Unknown";
    if (isExcludedAllocationChannel(name)) continue;
    if (seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return names.sort((a, b) => a.localeCompare(b));
}

function sharingPatternLabel(channelCount) {
  if (channelCount <= 1) return "Single channel";
  return `Shared across ${channelCount} channels`;
}

/** Groups unique tasks by their publish-channel combination (how tasks are shared). */
function buildTaskChannelShare(tasks, channelById) {
  const byCombo = new Map();

  for (const task of tasks || []) {
    const names = getAllocationChannelNames(task, channelById);
    if (names.length === 0) continue;

    const key = names.join("\0");
    if (!byCombo.has(key)) {
      byCombo.set(key, {
        channels: names,
        channelCount: names.length,
        tasks: 0,
        social: 0,
        news: 0,
        full: 0,
      });
    }
    const row = byCombo.get(key);
    row.tasks += 1;
    const bucket = categorizeAllocationBucket(task);
    if (bucket) row[bucket] += 1;
  }

  const rows = Array.from(byCombo.values()).sort((a, b) => {
    if (b.channelCount !== a.channelCount) return b.channelCount - a.channelCount;
    if (b.tasks !== a.tasks) return b.tasks - a.tasks;
    return a.channels.join(", ").localeCompare(b.channels.join(", "));
  });

  const totals = { tasks: 0, social: 0, news: 0, full: 0 };
  for (const r of rows) {
    totals.tasks += r.tasks;
    totals.social += r.social;
    totals.news += r.news;
    totals.full += r.full;
  }

  return { rows, totals };
}

/** One row per task: ID, resource, content type, shared channels — sorted by share count desc. */
function buildTaskShareDetail(tasks, channelById) {
  const rows = [];

  for (const task of tasks || []) {
    const channels = getAllocationChannelNames(task, channelById);
    const assignees = Array.isArray(task.assignedTo)
      ? task.assignedTo.filter(Boolean)
      : task.assignedTo
        ? [task.assignedTo]
        : [];
    const resource =
      assignees.length === 0
        ? "Unassigned"
        : assignees.map((a) => getAssigneeDisplayName(a) || String(a)).join(", ");
    const contentType =
      task.contentType === "social" || task.contentType === "news"
        ? CONTENT_TYPE_OPTIONS.find((o) => o.value === task.contentType)?.label || task.contentType
        : "—";
    const idRaw = task.customVideoId;
    const idNum = idRaw != null && idRaw !== "" ? Number(idRaw) : NaN;

    rows.push({
      key: String(task._id || `${resource}-${channels.join("|")}-${idRaw}`),
      id: idRaw != null && idRaw !== "" ? String(idRaw) : "—",
      idNum: Number.isFinite(idNum) ? idNum : Infinity,
      resource,
      contentType,
      contentTypeKey: task.contentType === "social" || task.contentType === "news" ? task.contentType : "",
      channels,
      channelCount: channels.length,
    });
  }

  return rows.sort((a, b) => {
    if (b.channelCount !== a.channelCount) return b.channelCount - a.channelCount;
    if (a.idNum !== b.idNum) return a.idNum - b.idNum;
    return a.resource.localeCompare(b.resource);
  });
}

function ResourceAllocationModal({ open, onClose, tasks, dateKey }) {
  const [channelsLoading, setChannelsLoading] = useState(false);
  const [channelById, setChannelById] = useState(() => new Map());
  const [taskShareSort, setTaskShareSort] = useState({ key: "channelCount", dir: "desc" });

  useEffect(() => {
    if (!open) return;
    setTaskShareSort({ key: "channelCount", dir: "desc" });
    let cancelled = false;
    (async () => {
      setChannelsLoading(true);
      try {
        const res = await api.get("/channels");
        if (cancelled) return;
        const map = new Map();
        (Array.isArray(res.data) ? res.data : []).forEach((c) => {
          if (!c?._id) return;
          map.set(String(c._id), { name: c.name || "Untitled", label: c.name || "Untitled" });
        });
        setChannelById(map);
      } catch {
        if (!cancelled) {
          setChannelById(new Map());
          toast.error("Failed to load channels for allocation");
        }
      } finally {
        if (!cancelled) setChannelsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const allocation = useMemo(
    () => buildResourceAllocation(tasks, channelById),
    [tasks, channelById],
  );

  const channelAllocation = useMemo(
    () => buildChannelAllocation(tasks, channelById),
    [tasks, channelById],
  );

  const channelShare = useMemo(
    () => buildTaskChannelShare(tasks, channelById),
    [tasks, channelById],
  );

  const taskShareDetail = useMemo(
    () => buildTaskShareDetail(tasks, channelById),
    [tasks, channelById],
  );

  const sortedTaskShareDetail = useMemo(() => {
    const { key, dir } = taskShareSort;
    const mult = dir === "asc" ? 1 : -1;
    const rows = [...taskShareDetail];
    rows.sort((a, b) => {
      let cmp = 0;
      if (key === "id") {
        cmp = (a.idNum === Infinity && b.idNum === Infinity)
          ? 0
          : (a.idNum === Infinity ? 1 : b.idNum === Infinity ? -1 : a.idNum - b.idNum);
      } else if (key === "resource") {
        cmp = a.resource.localeCompare(b.resource, undefined, { sensitivity: "base" });
      } else if (key === "contentType") {
        cmp = a.contentType.localeCompare(b.contentType, undefined, { sensitivity: "base" });
      } else if (key === "channels") {
        cmp = a.channels.join(", ").localeCompare(b.channels.join(", "), undefined, { sensitivity: "base" });
      } else {
        cmp = a.channelCount - b.channelCount;
      }
      if (cmp !== 0) return cmp * mult;
      if (a.idNum !== b.idNum) return a.idNum - b.idNum;
      return a.resource.localeCompare(b.resource);
    });
    return rows;
  }, [taskShareDetail, taskShareSort]);

  const toggleTaskShareSort = (key) => {
    setTaskShareSort((prev) => {
      if (prev.key === key) {
        return { key, dir: prev.dir === "asc" ? "desc" : "asc" };
      }
      const defaultDesc = key === "channelCount" || key === "id";
      return { key, dir: defaultDesc ? "desc" : "asc" };
    });
  };

  if (!open) return null;

  const hasAllocation = allocation.resources.length > 0;
  const hasChannelTotals = channelAllocation.channels.length > 0;
  const hasShare = channelShare.rows.length > 0;
  const hasTaskShareDetail = taskShareDetail.length > 0;
  const CHANNEL_ROW_TONES = [
    "bg-sky-50 dark:bg-sky-950/35",
    "bg-violet-50 dark:bg-violet-950/35",
    "bg-emerald-50 dark:bg-emerald-950/35",
    "bg-amber-50 dark:bg-amber-950/35",
    "bg-rose-50 dark:bg-rose-950/35",
    "bg-teal-50 dark:bg-teal-950/35",
  ];
  const SHARE_ROW_TONES = [
    "bg-indigo-50 dark:bg-indigo-950/35",
    "bg-cyan-50 dark:bg-cyan-950/35",
    "bg-fuchsia-50 dark:bg-fuchsia-950/35",
    "bg-lime-50 dark:bg-lime-950/35",
    "bg-orange-50 dark:bg-orange-950/35",
  ];

  const thBase =
    "px-3 py-2.5 text-[11px] font-black uppercase tracking-wider text-center border-b border-white/20";
  const tdBase = "px-3 py-2 text-sm tabular-nums text-center border-b border-black/5 dark:border-white/10";
  const tdLeft = "px-3 py-2 text-sm text-left border-b border-black/5 dark:border-white/10";

  const SortableTh = ({ sortKey, className, children, align = "left" }) => {
    const active = taskShareSort.key === sortKey;
    return (
      <th className={`${thBase} ${align === "left" ? "text-left" : ""} ${className}`}>
        <button
          type="button"
          onClick={() => toggleTaskShareSort(sortKey)}
          className={`inline-flex items-center gap-1 w-full ${align === "left" ? "justify-start" : "justify-center"} hover:opacity-90 transition-opacity`}
          title={`Sort by ${typeof children === "string" ? children : sortKey}`}
        >
          <span>{children}</span>
          {active ? (
            taskShareSort.dir === "asc" ? (
              <ArrowUp size={12} className="shrink-0 opacity-95" aria-hidden />
            ) : (
              <ArrowDown size={12} className="shrink-0 opacity-95" aria-hidden />
            )
          ) : (
            <span className="inline-flex flex-col leading-none opacity-40 shrink-0" aria-hidden>
              <ArrowUp size={9} className="-mb-0.5" />
              <ArrowDown size={9} />
            </span>
          )}
        </button>
      </th>
    );
  };
  const RESOURCE_ROW_TONES = [
    {
      row: "bg-sky-50 dark:bg-sky-950/35",
      resource: "bg-sky-100 dark:bg-sky-900/50 text-sky-900 dark:text-sky-100",
    },
    {
      row: "bg-violet-50 dark:bg-violet-950/35",
      resource: "bg-violet-100 dark:bg-violet-900/50 text-violet-900 dark:text-violet-100",
    },
    {
      row: "bg-emerald-50 dark:bg-emerald-950/35",
      resource: "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-900 dark:text-emerald-100",
    },
    {
      row: "bg-amber-50 dark:bg-amber-950/35",
      resource: "bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-100",
    },
    {
      row: "bg-rose-50 dark:bg-rose-950/35",
      resource: "bg-rose-100 dark:bg-rose-900/50 text-rose-900 dark:text-rose-100",
    },
    {
      row: "bg-teal-50 dark:bg-teal-950/35",
      resource: "bg-teal-100 dark:bg-teal-900/50 text-teal-900 dark:text-teal-100",
    },
  ];

  return createPortal(
    <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-4xl max-h-[90vh] buffer-card shadow-xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b buffer-border shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-bold buffer-text truncate">
              Content Allocation – Resource Wise
            </h3>
            <p className="text-[11px] buffer-text-muted mt-0.5">
              {formatDateLabel(dateKey)} · Social / News / Full · Channel sharing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-auto p-4 space-y-6">
          {channelsLoading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 size={28} className="animate-spin text-indigo-500" />
              <p className="text-sm text-gray-500 dark:text-gray-400">Loading allocation…</p>
            </div>
          ) : !hasAllocation && !hasChannelTotals && !hasShare && !hasTaskShareDetail ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <BarChart3 size={32} className="text-gray-300 dark:text-gray-600 mb-3" />
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                No allocation data for this date
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm">
                Assign resources and publish channels (TT News / TT Media) on tasks to see counts here.
              </p>
            </div>
          ) : (
            <>
              {hasChannelTotals && (
                <section className="space-y-2">
                  <div>
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Channel Totals
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                      Videos assigned to each channel (each task counted once per channel).
                    </p>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                    <table className="w-full border-collapse min-w-[420px]">
                      <thead>
                        <tr>
                          <th className={`${thBase} text-left bg-slate-700 text-white`}>Channel</th>
                          <th className={`${thBase} bg-sky-600 text-white`}>Social</th>
                          <th className={`${thBase} bg-violet-600 text-white`}>News</th>
                          <th className={`${thBase} bg-emerald-600 text-white`}>Full</th>
                          <th className={`${thBase} bg-rose-600 text-white`}>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {channelAllocation.channels.map((ch, idx) => (
                          <tr
                            key={ch.name}
                            className={`${CHANNEL_ROW_TONES[idx % CHANNEL_ROW_TONES.length]} hover:brightness-[0.98] dark:hover:brightness-110`}
                          >
                            <td className={`${tdLeft} font-bold text-gray-800 dark:text-gray-100`}>
                              {ch.name}
                            </td>
                            <td className={`${tdBase} text-sky-700 dark:text-sky-300 font-semibold`}>
                              {ch.social}
                            </td>
                            <td className={`${tdBase} text-violet-700 dark:text-violet-300 font-semibold`}>
                              {ch.news}
                            </td>
                            <td className={`${tdBase} text-emerald-700 dark:text-emerald-300 font-semibold`}>
                              {ch.full}
                            </td>
                            <td className={`${tdBase} text-rose-700 dark:text-rose-300 font-black`}>
                              {ch.total}
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-amber-100 dark:bg-amber-900/40">
                          <td className="px-3 py-2.5 text-sm font-black uppercase tracking-wider text-amber-900 dark:text-amber-200 text-left">
                            Total
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-sky-800 dark:text-sky-200">
                            {channelAllocation.totals.social}
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-violet-800 dark:text-violet-200">
                            {channelAllocation.totals.news}
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-emerald-800 dark:text-emerald-200">
                            {channelAllocation.totals.full}
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-rose-800 dark:text-rose-200">
                            {channelAllocation.totals.total}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {hasAllocation && (
                <section className="space-y-2">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Resource × Channel
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                    <table className="w-full border-collapse min-w-[520px]">
                      <thead>
                        <tr>
                          <th className={`${thBase} text-left bg-slate-700 text-white`}>Resource</th>
                          <th className={`${thBase} text-left bg-slate-600 text-white`}>Channel</th>
                          <th className={`${thBase} bg-sky-600 text-white`}>Social</th>
                          <th className={`${thBase} bg-violet-600 text-white`}>News</th>
                          <th className={`${thBase} bg-emerald-600 text-white`}>Full</th>
                          <th className={`${thBase} bg-rose-600 text-white`}>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allocation.resources.map((resource, resourceIdx) => {
                          const tone = RESOURCE_ROW_TONES[resourceIdx % RESOURCE_ROW_TONES.length];
                          return resource.channels.map((ch, idx) => (
                            <tr
                              key={`${resource.key}-${ch.name}`}
                              className={`${tone.row} hover:brightness-[0.98] dark:hover:brightness-110`}
                            >
                              {idx === 0 && (
                                <td
                                  rowSpan={resource.channels.length}
                                  className={`${tdLeft} align-middle font-bold ${tone.resource} border-r border-black/5 dark:border-white/10 whitespace-nowrap`}
                                >
                                  {resource.name}
                                </td>
                              )}
                              <td className={`${tdLeft} text-gray-700 dark:text-gray-200 font-medium`}>
                                {ch.name}
                              </td>
                              <td className={`${tdBase} text-sky-700 dark:text-sky-300 font-semibold`}>
                                {ch.social}
                              </td>
                              <td className={`${tdBase} text-violet-700 dark:text-violet-300 font-semibold`}>
                                {ch.news}
                              </td>
                              <td className={`${tdBase} text-emerald-700 dark:text-emerald-300 font-semibold`}>
                                {ch.full}
                              </td>
                              <td className={`${tdBase} text-rose-700 dark:text-rose-300 font-black`}>
                                {ch.total}
                              </td>
                            </tr>
                          ));
                        })}
                        <tr className="bg-amber-100 dark:bg-amber-900/40">
                          <td
                            colSpan={2}
                            className="px-3 py-2.5 text-sm font-black uppercase tracking-wider text-amber-900 dark:text-amber-200 text-left"
                          >
                            Total
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-sky-800 dark:text-sky-200">
                            {allocation.totals.social}
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-violet-800 dark:text-violet-200">
                            {allocation.totals.news}
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-emerald-800 dark:text-emerald-200">
                            {allocation.totals.full}
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-rose-800 dark:text-rose-200">
                            {allocation.totals.total}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {hasShare && (
                <section className="space-y-2">
                  <div>
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Task Channel Sharing
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                      Each task counted once by its publish-channel set (shared vs single channel).
                    </p>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                    <table className="w-full border-collapse min-w-[560px]">
                      <thead>
                        <tr>
                          <th className={`${thBase} text-left bg-slate-700 text-white`}>Sharing</th>
                          <th className={`${thBase} text-left bg-slate-600 text-white`}>Channels</th>
                          <th className={`${thBase} bg-slate-500 text-white`}>Tasks</th>
                          <th className={`${thBase} bg-sky-600 text-white`}>Social</th>
                          <th className={`${thBase} bg-violet-600 text-white`}>News</th>
                          <th className={`${thBase} bg-emerald-600 text-white`}>Full</th>
                        </tr>
                      </thead>
                      <tbody>
                        {channelShare.rows.map((row, idx) => (
                          <tr
                            key={row.channels.join("|")}
                            className={`${SHARE_ROW_TONES[idx % SHARE_ROW_TONES.length]} hover:brightness-[0.98] dark:hover:brightness-110`}
                          >
                            <td className={`${tdLeft} font-bold text-gray-800 dark:text-gray-100 whitespace-nowrap`}>
                              {sharingPatternLabel(row.channelCount)}
                            </td>
                            <td className={`${tdLeft} text-gray-700 dark:text-gray-200`}>
                              <div className="flex flex-wrap gap-1">
                                {row.channels.map((name) => (
                                  <span
                                    key={name}
                                    className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-white/70 dark:bg-gray-900/40 border border-black/5 dark:border-white/10"
                                  >
                                    {name}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className={`${tdBase} text-slate-800 dark:text-slate-200 font-black`}>
                              {row.tasks}
                            </td>
                            <td className={`${tdBase} text-sky-700 dark:text-sky-300 font-semibold`}>
                              {row.social}
                            </td>
                            <td className={`${tdBase} text-violet-700 dark:text-violet-300 font-semibold`}>
                              {row.news}
                            </td>
                            <td className={`${tdBase} text-emerald-700 dark:text-emerald-300 font-semibold`}>
                              {row.full}
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-amber-100 dark:bg-amber-900/40">
                          <td
                            colSpan={2}
                            className="px-3 py-2.5 text-sm font-black uppercase tracking-wider text-amber-900 dark:text-amber-200 text-left"
                          >
                            Total
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-slate-800 dark:text-slate-100">
                            {channelShare.totals.tasks}
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-sky-800 dark:text-sky-200">
                            {channelShare.totals.social}
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-violet-800 dark:text-violet-200">
                            {channelShare.totals.news}
                          </td>
                          <td className="px-3 py-2.5 text-sm font-black tabular-nums text-center text-emerald-800 dark:text-emerald-200">
                            {channelShare.totals.full}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {hasTaskShareDetail && (
                <section className="space-y-2">
                  <div>
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Task Share Detail
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                      Every task listed (shared or single channel). Click a column header to sort.
                    </p>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
                    <table className="w-full border-collapse min-w-[640px]">
                      <thead>
                        <tr>
                          <SortableTh sortKey="id" className="bg-slate-700 text-white">ID</SortableTh>
                          <SortableTh sortKey="resource" className="bg-slate-600 text-white">Resource</SortableTh>
                          <SortableTh sortKey="contentType" className="bg-slate-500 text-white">Content Type</SortableTh>
                          <SortableTh sortKey="channels" className="bg-indigo-600 text-white">Shared Channels</SortableTh>
                          <SortableTh sortKey="channelCount" className="bg-rose-600 text-white" align="center">
                            Shared Channels Count
                          </SortableTh>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedTaskShareDetail.map((row, idx) => (
                          <tr
                            key={row.key}
                            className={`${SHARE_ROW_TONES[idx % SHARE_ROW_TONES.length]} hover:brightness-[0.98] dark:hover:brightness-110`}
                          >
                            <td className={`${tdLeft} font-black tabular-nums text-slate-800 dark:text-slate-100 whitespace-nowrap`}>
                              {row.id}
                            </td>
                            <td className={`${tdLeft} font-bold text-gray-800 dark:text-gray-100 whitespace-nowrap`}>
                              {row.resource}
                            </td>
                            <td className={tdLeft}>
                              {row.contentTypeKey ? (
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${CONTENT_TYPE_PILL[row.contentTypeKey] || "bg-gray-100 text-gray-600"}`}
                                >
                                  {row.contentType}
                                </span>
                              ) : (
                                <span className="text-gray-400">{row.contentType}</span>
                              )}
                            </td>
                            <td className={`${tdLeft} text-gray-700 dark:text-gray-200`}>
                              {row.channels.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {row.channels.map((name) => (
                                    <span
                                      key={name}
                                      className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-white/70 dark:bg-gray-900/40 border border-black/5 dark:border-white/10"
                                    >
                                      {name}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-gray-400 text-[11px]">—</span>
                              )}
                            </td>
                            <td className={`${tdBase} text-rose-700 dark:text-rose-300 font-black`}>
                              {row.channelCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ─── Date Group ─── */
const DateGroup = memo(function DateGroup({ 
  dateKey, tasks, onMove, onDelete, onEdit, onPreview, onDropTask, onOpenDetail, onDownloadVoiceOver, voiceOverDownloadingIds, defaultOpen, variant,
  isSelected, onSelect,
  playingTaskId, audioPlaying, audioLoading, onPlayToggle,
  onDeleteDateVoiceOvers, deletingDateVoiceOversKey,
  showDeleteDateVoiceOvers = true,
  categories = [],
  onCategoriesUpdated,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [isOver, setIsOver] = useState(false);
  const [assigneeFilter, setAssigneeFilter] = useState(null);
  const [allocationOpen, setAllocationOpen] = useState(false);

  const displayedTasks = useMemo(
    () => (assigneeFilter ? tasks.filter((t) => taskMatchesAssigneeFilter(t, assigneeFilter)) : tasks),
    [tasks, assigneeFilter],
  );

  const handleAssigneeFilterClick = (e, name) => {
    e.stopPropagation();
    const next = assigneeFilter === name ? null : name;
    setAssigneeFilter(next);
    if (next && !open) setOpen(true);
  };

  const handleClearAssigneeFilter = (e) => {
    e.stopPropagation();
    setAssigneeFilter(null);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setIsOver(true);
  };

  const handleDragLeave = () => setIsOver(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsOver(false);
    const taskId = e.dataTransfer.getData("taskId");
    if (taskId) onDropTask(taskId, dateKey);
  };

  const cat = getDateCategory(dateKey);
  const inProgress = tasks.filter((t) => t.status === "in_progress").length;
  const total = tasks.length;

  const assignmentSummary = useMemo(() => {
    const summary = {};
    const unassigned = { short: 0, long: 0, count: 0 };
    let hasUnassigned = false;

    tasks.forEach(t => {
      const assignees = Array.isArray(t.assignedTo) ? t.assignedTo : [t.assignedTo].filter(Boolean);
      const formats = Array.isArray(t.contentFormat) ? t.contentFormat : [t.contentFormat].filter(Boolean);
      
      if (assignees.length === 0) {
        hasUnassigned = true;
        unassigned.count = (unassigned.count || 0) + 1;
        formats.forEach(f => {
          const fl = f.toLowerCase();
          if (fl.includes('short')) unassigned.short++;
          else if (fl.includes('long')) unassigned.long++;
        });
      } else {
        assignees.forEach(name => {
          if (!summary[name]) summary[name] = { short: 0, long: 0, count: 0 };
          summary[name].count++;
          formats.forEach(f => {
            const fl = f.toLowerCase();
            if (fl.includes('short')) summary[name].short++;
            else if (fl.includes('long')) summary[name].long++;
          });
        });
      }
    });

    if (hasUnassigned && unassigned.count > 0) {
      summary["Unassigned"] = unassigned;
    }
    return summary;
  }, [tasks]);

  const dailySummary = useMemo(() => {
    let long = 0;
    let short = 0;
    tasks.forEach(t => {
      const formats = Array.isArray(t.contentFormat) ? t.contentFormat : [t.contentFormat].filter(Boolean);
      formats.forEach(f => {
        const fl = f.toLowerCase();
        if (fl.includes('short')) short++;
        else if (fl.includes('long')) long++;
      });
    });
    return { long, short, total: long + short };
  }, [tasks]);

  const contentTypeCounts = useMemo(() => {
    let social = 0;
    let news = 0;
    tasks.forEach((t) => {
      if (t.contentType === "social") social += 1;
      else if (t.contentType === "news") news += 1;
    });
    return { social, news };
  }, [tasks]);

  const tasksWithVoiceOver = useMemo(
    () => tasks.filter(hasTaskVoiceOver),
    [tasks],
  );
  const isDeletingDateVoiceOvers = deletingDateVoiceOversKey === (dateKey ?? "no-date");

  const isHistory = variant === "completed";

  const borderColor =
    !isHistory && cat === "overdue" ? "border-l-red-500" :
    cat === "today" ? "border-l-blue-500" :
    cat === "backlog" ? "border-l-gray-400 border-l-[3px] border-dashed" :
    isHistory ? "border-l-emerald-500/50" :
    "border-l-gray-300 dark:border-l-gray-600";

  const headerBg =
    !isHistory && cat === "overdue" ? "bg-red-50/60 dark:bg-red-950/10" :
    cat === "today" ? "bg-blue-50/60 dark:bg-blue-950/10" :
    cat === "backlog" ? "bg-gray-100/40 dark:bg-gray-800/10" :
    isHistory ? "bg-emerald-50/30 dark:bg-emerald-950/5" :
    "bg-gray-50/60 dark:bg-gray-800/30";

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`rounded-2xl border border-gray-100 dark:border-gray-700 border-l-[4px] ${borderColor} overflow-hidden shadow-md shadow-gray-200/20 dark:shadow-black/20 bg-white/40 dark:bg-gray-900/40 backdrop-blur-sm transition-all duration-300 ${isOver ? "ring-2 ring-blue-500 ring-inset scale-[1.01] brightness-105" : ""}`}
    >
      <div className="flex items-center">
        {variant === "completed" && (
          <div className="pl-3 flex items-center">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={(e) => {
                e.stopPropagation();
                onSelect(dateKey, e.target.checked);
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
          </div>
        )}
        <div
          onClick={() => setOpen(!open)}
          className={`w-full flex flex-col gap-1 ${DATE_GROUP_HEADER_GRID} gap-y-1 px-3 py-1.5 sm:py-1.5 ${headerBg} backdrop-blur-md transition-colors hover:brightness-95 cursor-pointer select-none`}
        >
          <div className={DATE_GROUP_DATE_COL}>
            <span className="flex-shrink-0 text-gray-500 dark:text-gray-400 transition-transform duration-300" style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>
              <ChevronRight size={14} />
            </span>

            <span className={`text-sm font-black whitespace-nowrap truncate ${(!isHistory && cat === "overdue") ? "text-red-600 dark:text-red-400" : cat === "today" ? "text-blue-600 dark:text-blue-400" : isHistory ? "text-emerald-700 dark:text-emerald-400" : cat === "backlog" ? "text-gray-500 dark:text-gray-400 italic" : "text-gray-800 dark:text-gray-200"}`}>
              {formatDateLabel(dateKey)}
            </span>
          </div>

          {inProgress > 0 && (
            <div
              className={`${DATE_GROUP_IN_PROGRESS_COL} max-md:hidden`}
              onClick={(e) => e.stopPropagation()}
            >
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50 shrink-0">
                <PlayCircle size={10} /> {inProgress}
              </span>
            </div>
          )}

          <div
            className={DATE_GROUP_ACTIONS_COL}
            onClick={(e) => e.stopPropagation()}
          >
            {inProgress > 0 && (
              <span className="md:hidden inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50 shrink-0">
                <PlayCircle size={10} /> {inProgress}
              </span>
            )}
            <AnalyzeButton
              tasks={tasks}
              categories={categories}
              onCategoriesUpdated={onCategoriesUpdated}
              dateLabel={`${formatDateLabel(dateKey)} · ${total} ${total === 1 ? "task" : "tasks"}`}
              iconSize={10}
              title="Analyze taxonomy distribution vs target taxonomies"
              className="inline-flex items-center gap-1.5 text-[10px] font-bold px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 hover:bg-indigo-200 dark:hover:bg-indigo-900/60 transition-colors shadow-sm shrink-0"
            />
            <button
              onClick={(e) => { e.stopPropagation(); onPreview(dateKey, tasks); }}
              className="inline-flex items-center gap-1.5 text-[10px] font-bold px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 hover:bg-indigo-200 dark:hover:bg-indigo-900/60 transition-colors shadow-sm shrink-0"
              title="Preview tasks"
            >
              <Eye size={10} /> <span className="hidden sm:inline">Preview</span>
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setAllocationOpen(true); }}
              className="inline-flex items-center gap-1.5 text-[10px] font-bold px-3 py-1 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300 hover:bg-teal-200 dark:hover:bg-teal-900/60 transition-colors shadow-sm shrink-0"
              title="Content allocation by resource and channel"
            >
              <BarChart3 size={10} /> <span className="hidden sm:inline">Allocation</span>
            </button>
            <span
              className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-3 py-1 rounded-full shadow-sm shrink-0 ${CONTENT_TYPE_PILL.social}`}
              title={`${contentTypeCounts.social} Social`}
            >
              <span className="hidden sm:inline">Social</span>
              <span className="sm:hidden">S</span>
              {contentTypeCounts.social}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-3 py-1 rounded-full shadow-sm shrink-0 ${CONTENT_TYPE_PILL.news}`}
              title={`${contentTypeCounts.news} News`}
            >
              <span className="hidden sm:inline">News</span>
              <span className="sm:hidden">N</span>
              {contentTypeCounts.news}
            </span>
          </div>

          <div className={DATE_GROUP_SUMMARY_COL}>
            {dailySummary.total > 0 && (
              <>
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 whitespace-nowrap">{dailySummary.total} Tasks</span>
                <div className="w-px h-3 bg-gray-200 dark:bg-gray-700 mx-1 shrink-0" />
                <div className="flex items-center gap-1.5">
                  {dailySummary.long > 0 && <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">{dailySummary.long}L</span>}
                  {dailySummary.short > 0 && <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400">{dailySummary.short}S</span>}
                </div>
              </>
            )}
          </div>

          {Object.keys(assignmentSummary).length > 0 && (
            <div
              className={DATE_GROUP_ASSIGNEES_COL}
              onClick={(e) => e.stopPropagation()}
            >
              {assigneeFilter && (
                <button
                  type="button"
                  onClick={handleClearAssigneeFilter}
                  className="inline-flex items-center shrink-0 px-2 py-0.5 rounded-xl text-[9px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-700 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-all shadow-sm"
                  title="Show all assignees"
                >
                  All
                </button>
              )}
              {Object.entries(assignmentSummary).map(([name, counts]) => {
                const isUn = name === "Unassigned";
                const isActive = assigneeFilter === name;
                const styleKey = getAssigneeStyleKey(name);
                const dotColor = isUn ? "bg-amber-400" : (styleKey === "pooja" ? "bg-pink-400" : (styleKey === "mahalakshmi" ? "bg-purple-400" : "bg-blue-400"));
                const textColor = isUn ? "text-amber-600 dark:text-amber-400" : (assignedPillClass(name)?.split(" ").pop() || "text-gray-700 dark:text-gray-300");
                const totalSum = (counts.long || 0) + (counts.short || 0);

                return (
                  <button
                    key={name}
                    type="button"
                    onClick={(e) => handleAssigneeFilterClick(e, name)}
                    title={`Filter by ${isUn ? name : getAssigneeDisplayName(name)}`}
                    className={`flex items-center gap-1 shrink-0 pl-2 pr-1.5 py-0.5 rounded-xl border shadow-sm backdrop-blur-md group/assignment transition-all cursor-pointer ${
                      isActive
                        ? "ring-2 ring-blue-500/50 border-blue-300 dark:border-blue-600 bg-blue-50/90 dark:bg-blue-900/30 shadow-md scale-[1.02]"
                        : "bg-white/60 dark:bg-gray-800/60 border-white/50 dark:border-gray-700/50 hover:bg-white dark:hover:bg-gray-800 hover:shadow-md hover:-translate-y-px"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mr-0.5">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor} shadow-[0_0_8px_rgba(0,0,0,0.1)] group-hover/assignment:scale-110 transition-transform`} />
                      <span className={`text-[10px] font-black uppercase tracking-wider whitespace-nowrap ${textColor}`}>
                        {isUn ? name : assigneeCapsuleLabel(name)}
                      </span>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {totalSum > 0 && (
                        <span className={`inline-flex items-center py-0.5 rounded-lg text-[9px] font-black shadow-sm border border-transparent mr-0.5 ${DATE_GROUP_METRIC_PILL_WIDTH} ${
                          isActive
                            ? "bg-white/80 dark:bg-gray-900/60 text-blue-600 dark:text-blue-300"
                            : "bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
                        }`} title="Total (L+S)">
                          {totalSum}
                        </span>
                      )}
                      {counts.long > 0 && (
                        <span className={`inline-flex items-center py-0.5 rounded-lg text-[9px] font-bold ${DATE_GROUP_METRIC_PILL_WIDTH} ${FORMAT_PILL.long} shadow-sm border border-transparent`} title="Long Format">
                          {counts.long}L
                        </span>
                      )}
                      {counts.short > 0 && (
                        <span className={`inline-flex items-center py-0.5 rounded-lg text-[9px] font-bold ${DATE_GROUP_METRIC_PILL_WIDTH} ${FORMAT_PILL.short} shadow-sm border border-transparent`} title="Shorts">
                          {counts.short}S
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {showDeleteDateVoiceOvers && tasksWithVoiceOver.length > 0 && (
            <div
              className={DATE_GROUP_DELETE_VO_COL}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteDateVoiceOvers(dateKey, tasksWithVoiceOver);
                }}
                disabled={isDeletingDateVoiceOvers}
                className="inline-flex items-center gap-1.5 text-[10px] font-bold px-3 py-1 rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-900/60 transition-colors shadow-sm disabled:opacity-50 shrink-0"
                title={`Delete ${tasksWithVoiceOver.length} voice-over${tasksWithVoiceOver.length === 1 ? "" : "s"}`}
              >
                {isDeletingDateVoiceOvers ? (
                  <Loader2 size={10} className="animate-spin" />
                ) : (
                  <Trash2 size={10} />
                )}
                <span className="hidden sm:inline">Delete VO</span>
                <span className="sm:hidden">{tasksWithVoiceOver.length}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {open && (
        <div className="p-3 space-y-2 bg-gray-50/50 dark:bg-gray-800/20">
          {displayedTasks.map((t) => (
            <TaskRow 
              key={t._id} 
              task={t} 
              onMove={onMove} 
              onDelete={onDelete} 
              onEdit={onEdit} 
              onOpenDetail={onOpenDetail} 
              onDownloadVoiceOver={onDownloadVoiceOver} 
              voiceOverDownloadingIds={voiceOverDownloadingIds}
              playingTaskId={playingTaskId}
              audioPlaying={audioPlaying}
              audioLoading={audioLoading}
              onPlayToggle={onPlayToggle}
            />
          ))}
          {displayedTasks.length === 0 && (
            <div className="py-4 text-center border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl text-[10px] text-gray-400">
              {assigneeFilter
                ? `No tasks assigned to ${assigneeFilter === "Unassigned" ? "Unassigned" : getAssigneeDisplayName(assigneeFilter)}`
                : "No tasks for this date"}
            </div>
          )}
        </div>
      )}

      <ResourceAllocationModal
        open={allocationOpen}
        onClose={() => setAllocationOpen(false)}
        tasks={tasks}
        dateKey={dateKey}
      />
    </div>

  );
});

/* ─── Add / Edit Content Modal ─── */
const PLATFORM_OPTIONS = [
  { value: "youtube", label: "YouTube", icon: Youtube, placeholder: "https://youtube.com/watch?v=..." },
  { value: "instagram", label: "Instagram", icon: Instagram, placeholder: "https://instagram.com/reel/..." },
  { value: "facebook", label: "Facebook", icon: Facebook, placeholder: "https://facebook.com/watch/..." },
  { value: "website", label: "Website", icon: Globe, placeholder: "https://example.com/article" },
];

function ContentModal({ open, onClose, onSaved, editTask }) {
  const { options: assignedOptions } = useContentManagers();
  const isEdit = !!editTask;
  const [urlInput, setUrlInput] = useState("");
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("youtube");
  const [contentFormat, setContentFormat] = useState(["short"]);
  const [contentType, setContentType] = useState("");
  const [assignedTo, setAssignedTo] = useState([]);
  const [publishChannelIds, setPublishChannelIds] = useState([]);
  const [publishChannelOptions, setPublishChannelOptions] = useState([]);
  const [publishChannelsLoading, setPublishChannelsLoading] = useState(false);
  const [scheduledDate, setScheduledDate] = useState(null);
  const [notes, setNotes] = useState("");
  const [script, setScript] = useState("");
  const [ttMediaScript, setTtMediaScript] = useState("");
  const [ttBharatScript, setTtBharatScript] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!open || !editTask || assignedOptions.length === 0) return;
    setAssignedTo(resolveAssigneeIds(editTask.assignedTo));
  }, [open, editTask, assignedOptions.length]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setPublishChannelsLoading(true);
      try {
        const res = await api.get("/channels");
        if (cancelled) return;
        const languageRank = (lang) => {
          const l = String(lang || "").trim().toLowerCase();
          if (l === "tamil") return 0;
          if (l === "hindi") return 1;
          if (!l) return 99;
          return 10;
        };
        const options = (Array.isArray(res.data) ? res.data : [])
          .filter((c) => c && c.publish)
          .map((c) => ({
            value: String(c._id),
            label: c.name || "Untitled",
            publishChannelId: c.publishChannelId || null,
            language: c.language || null,
          }))
          .sort((a, b) => {
            const lr = languageRank(a.language) - languageRank(b.language);
            if (lr !== 0) return lr;
            const langCmp = String(a.language || "").localeCompare(String(b.language || ""), undefined, {
              sensitivity: "base",
            });
            if (langCmp !== 0) return langCmp;
            return a.label.localeCompare(b.label, undefined, { sensitivity: "base" });
          });
        setPublishChannelOptions(options);
      } catch {
        if (!cancelled) {
          setPublishChannelOptions([]);
          toast.error("Failed to load publish channels");
        }
      } finally {
        if (!cancelled) setPublishChannelsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (open && !initialized) {
    setError(null);
    const defaultDate = new Date(Date.now() + 86_400_000).toISOString().split("T")[0];
    if (editTask) {
      setUrlInput(editTask.url || (editTask.videoId ? `https://www.youtube.com/watch?v=${editTask.videoId}` : ""));
      setTitle(editTask.title || "");
      setPlatform(editTask.platform || "youtube");
      setContentFormat(
        Array.isArray(editTask.contentFormat) && editTask.contentFormat.length > 0
          ? editTask.contentFormat
          : editTask.contentFormat
            ? [editTask.contentFormat]
            : ["short"],
      );
      setContentType(editTask.contentType === "social" || editTask.contentType === "news" ? editTask.contentType : "");
      setAssignedTo(resolveAssigneeIds(editTask.assignedTo));
      setPublishChannelIds(resolvePublishChannelIds(editTask.publishChannels));
      setScheduledDate(editTask.scheduledDate ? toDateKey(editTask.scheduledDate) : defaultDate);
      setNotes(editTask.notes || "");
      setScript(editTask.script || "");
      setTtMediaScript(editTask.ttMediaScript || "");
      setTtBharatScript(editTask.ttBharatScript || "");
    } else {
      setUrlInput("");
      setTitle("");
      setPlatform("youtube");
      setContentFormat(["short"]);
      setContentType("");
      setAssignedTo([]);
      setPublishChannelIds([]);
      setScheduledDate(defaultDate);
      setNotes("");
      setScript("");
      setTtMediaScript("");
      setTtBharatScript("");
    }
    setInitialized(true);
  }

  if (!open && initialized) {
    setInitialized(false);
  }

  if (!open) return null;

  const autoPlatform = urlInput.trim() ? detectPlatform(urlInput) : null;
  const activePlatform = autoPlatform || platform;
  const ytId = activePlatform === "youtube" ? extractYoutubeId(urlInput) : null;
  const isValidUrl = urlInput.trim().length > 0;
  const canSave = isValidUrl && title.trim() && Boolean(scheduledDate);

  const handleSave = async () => {
    if (!canSave) return;
    if (contentType !== "social" && contentType !== "news") {
      setError("Select Social or News to save.");
      return;
    }
    const formats = Array.isArray(contentFormat)
      ? contentFormat.filter((f) => f === "short" || f === "long")
      : contentFormat === "short" || contentFormat === "long"
        ? [contentFormat]
        : [];
    if (formats.length === 0) {
      setError("Select Shorts or Long to save.");
      return;
    }
    if (!Array.isArray(publishChannelIds) || publishChannelIds.length === 0) {
      setError("Select at least one Publish channel to save.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        platform: activePlatform,
        contentFormat: formats,
        contentType: contentType === "social" || contentType === "news" ? contentType : "",
        assignedTo: (Array.isArray(assignedTo) ? assignedTo : (assignedTo ? [assignedTo] : [])).slice(0, 1),
        publishChannels: Array.isArray(publishChannelIds) ? publishChannelIds : [],
        url: urlInput.trim(),
        videoId: ytId || "",
        thumbnail: ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : "",
        // API still requires channelType; UI field removed — default / preserve on edit.
        channelType: (isEdit && editTask?.channelType) || "Other",
        scheduledDate: scheduledDate || null,
        notes,
        script,
        ttMediaScript,
        ttBharatScript,
      };
      if (isEdit) {
        await api.put(`/video-tasks/${editTask._id}`, payload);
        toast.success("Updated");
      } else {
        payload.channelName = "";
        payload.channelHandle = "";
        payload.views = 0;
        payload.viewsText = "";
        payload.duration = "";
        await api.post("/video-tasks", payload);
        toast.success("Added to board");
      }
      onClose();
      void onSaved?.();
    } catch (err) {
      const msg = err.message || err.response?.data?.message || (isEdit ? "Failed to update" : "Failed to add");
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const activePlat = PLATFORM_OPTIONS.find((p) => p.value === activePlatform) || PLATFORM_OPTIONS[3];
  const ActiveIcon = activePlat.icon;

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-4xl rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">{isEdit ? "Edit Content" : "Add Content"}</h3>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">YouTube, Instagram, Facebook, or any website URL</p>
        </div>
        <div className="px-5 py-4 space-y-3 max-h-[65vh] overflow-y-auto">
          {/* URL + Title — same row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 md:gap-3">
            <div className="min-w-0 flex flex-col">
              <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">URL</label>
              <div className="relative">
                <ActiveIcon size={14} className={`absolute left-2.5 top-1/2 -translate-y-1/2 ${PLATFORM_META[activePlatform]?.color || "text-gray-400"}`} />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://…"
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              {ytId && (
                <div className="mt-2 flex items-center gap-2">
                  <img src={`https://i.ytimg.com/vi/${ytId}/default.jpg`} alt="" className="w-16 h-10 rounded object-cover bg-gray-100 dark:bg-gray-700" />
                  <span className="text-[10px] text-gray-500 dark:text-gray-400">Video ID: {ytId}</span>
                </div>
              )}
            </div>

            <div className="min-w-0 flex flex-col">
              <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter title"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
          </div>
          {/* Content Type + Content Format — same row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 md:gap-3">
            <div className="min-w-0 flex flex-col">
              <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">
                Content Type <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-1.5 w-full">
                {CONTENT_TYPE_OPTIONS.map((opt) => {
                  const isSelected = contentType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setContentType(opt.value);
                        setError("");
                      }}
                      className={`flex-1 px-2 py-2 rounded-lg text-xs font-semibold border transition-all text-center ${
                        isSelected
                          ? `${CONTENT_TYPE_PILL[opt.value]} border-current shadow-sm`
                          : "border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-w-0 flex flex-col">
              <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">
                Content Format <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-1.5 w-full">
                {FORMAT_OPTIONS.map((f) => {
                  const isSelected = Array.isArray(contentFormat) ? contentFormat.includes(f.value) : contentFormat === f.value;
                  return (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => {
                        let next;
                        if (Array.isArray(contentFormat)) {
                          next = isSelected
                            ? contentFormat.filter((format) => format !== f.value)
                            : [...contentFormat, f.value];
                        } else {
                          next = isSelected ? [] : [f.value];
                        }
                        setContentFormat(next);
                        if (next.length > 0) setError("");
                      }}
                      className={`flex-1 px-2 py-2 rounded-lg text-xs font-semibold border transition-all text-center ${
                        isSelected
                          ? `${FORMAT_PILL[f.value]} border-current shadow-sm`
                          : "border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600"
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Assignee + Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 md:gap-3">
            <div className="min-w-0 flex flex-col">
              <label
                htmlFor="content-modal-assigned-to"
                className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1"
              >
                Assigned to
              </label>
              <select
                id="content-modal-assigned-to"
                value={Array.isArray(assignedTo) && assignedTo.length > 0 ? assignedTo[0] : ""}
                onChange={(e) => {
                  const v = e.target.value;
                  setAssignedTo(v ? [v] : []);
                }}
                className="w-full h-[38px] px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              >
                <option value="">Unassigned</option>
                {assignedOptions.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0 flex flex-col">
              <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">Scheduled Date</label>
              <input
                type="date"
                value={scheduledDate || ""}
                onChange={(e) => setScheduledDate(e.target.value || null)}
                required
                className="w-full h-[38px] px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">
              Publish channels <span className="text-red-500">*</span>
              <span className="ml-1 font-normal text-gray-400 dark:text-gray-500">(multi-select · Publish On only)</span>
            </label>
            {publishChannelsLoading ? (
              <p className="text-[11px] text-gray-500 dark:text-gray-400 py-2">Loading channels…</p>
            ) : publishChannelOptions.length === 0 ? (
              <p className="text-[11px] text-gray-500 dark:text-gray-400 py-2">
                No publish-enabled channels yet. Enable Publish on a channel under Channels.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {publishChannelOptions.map((ch) => {
                  const isSelected = publishChannelIds.includes(ch.value);
                  return (
                    <button
                      key={ch.value}
                      type="button"
                      title={[ch.language, ch.publishChannelId || ch.label].filter(Boolean).join(" · ")}
                      onClick={() => {
                        setPublishChannelIds((prev) => {
                          const next = isSelected
                            ? prev.filter((id) => id !== ch.value)
                            : [...prev, ch.value];
                          if (next.length > 0) setError("");
                          return next;
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold border transition-all ${
                        isSelected
                          ? "bg-primary-50 dark:bg-primary-950/30 text-primary-700 dark:text-primary-300 border-primary-300 dark:border-primary-700 shadow-sm"
                          : "border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600"
                      }`}
                    >
                      <span className="truncate max-w-[9rem]">{ch.label}</span>
                      {ch.language && (
                        <span className="text-[9px] font-bold uppercase opacity-70">{ch.language}</span>
                      )}
                      {ch.publishChannelId && (
                        <span className="text-[9px] font-mono font-normal opacity-70 tabular-nums">
                          {ch.publishChannelId}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Add any notes…"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 resize-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">Tamil Thuli Script (optional)</label>
            <textarea
              value={script}
              onChange={(e) => setScript(e.target.value)}
              rows={4}
              placeholder="Paste or write the Tamil Thuli script…"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 resize-y min-h-[5rem]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">TT Media Script (optional)</label>
            <textarea
              value={ttMediaScript}
              onChange={(e) => setTtMediaScript(e.target.value)}
              rows={4}
              placeholder="Paste or write the TT Media script…"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 resize-y min-h-[5rem]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">TT Bharat Script (optional)</label>
            <textarea
              value={ttBharatScript}
              onChange={(e) => setTtBharatScript(e.target.value)}
              rows={4}
              placeholder="Paste or write the TT Bharat script…"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 resize-y min-h-[5rem]"
            />
          </div>
        </div>
        <div className="flex flex-col gap-3 px-5 py-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
          {error && (
            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30">
              <AlertTriangle size={14} className="text-red-500 mt-0.5 flex-shrink-0" />
              <p className="text-[11px] font-medium text-red-700 dark:text-red-400 leading-tight">{error}</p>
            </div>
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !canSave}
              className="ml-auto px-4 py-1.5 rounded-lg bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-semibold hover:bg-gray-800 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors inline-flex items-center gap-1.5"
            >
              {saving ? <Loader2 size={12} className="animate-spin" /> : (isEdit ? <Pencil size={12} /> : <Plus size={12} />)}
              {isEdit ? "Update Content" : "Schedule Task"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Board ─── */
export default function ProductionHub() {
  useContentManagers();
  const {
    categories: plannerCategories,
    totalVideos: plannerTotalVideos,
    refresh: refreshPlannerCategories,
    applySaved: applyPlannerConfig,
  } = usePlannerCategories();
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [datedTasks, setDatedTasks] = useState([]);
  const [completedTasks, setCompletedTasks] = useState([]);
  const [boardStats, setBoardStats] = useState(null);
  const [completedLoaded, setCompletedLoaded] = useState(false);
  const [tabBusy, setTabBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [previewThumbUrl, setPreviewThumbUrl] = useState(null);
  const [detailModalTask, setDetailModalTask] = useState(null);
  const scrollRef = useCallback((node) => {
    if (node !== null) {
      node.addEventListener("dragover", (e) => {
        const threshold = 60;
        const rect = node.getBoundingClientRect();
        const y = e.clientY - rect.top;
        
        if (y < threshold) {
          node.scrollTop -= 15;
        } else if (y > rect.height - threshold) {
          node.scrollTop += 15;
        }
      });
    }
  }, []);
  const [activeType, setActiveType] = useState("all");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [viewMode, setViewMode] = useState("schedule");
  const [previewModal, setPreviewModal] = useState({ open: false, tasks: [], dateKey: null });
  const [selectedDateKeys, setSelectedDateKeys] = useState([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [voiceOverDownloadingIds, setVoiceOverDownloadingIds] = useState(() => new Set());
  const [voBulkDeleteModal, setVoBulkDeleteModal] = useState(null);
  const [voBulkDeleting, setVoBulkDeleting] = useState(false);
  const [deletingDateVoiceOversKey, setDeletingDateVoiceOversKey] = useState(null);
  const typeDropdownRef = useRef(null);

  // Custom Audio Player State
  const audioRef = useRef(null);
  const [playingTaskId, setPlayingTaskId] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioVolume, setAudioVolume] = useState(0.8);
  const [audioMuted, setAudioMuted] = useState(false);

  const handleStopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setPlayingTaskId(null);
    setAudioPlaying(false);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
  }, [audioUrl]);

  const handleTogglePlay = useCallback(async (task) => {
    const taskKey = String(task._id);
    
    if (playingTaskId === taskKey) {
      if (audioRef.current) {
        if (audioPlaying) {
          audioRef.current.pause();
        } else {
          audioRef.current.play().catch(() => {});
        }
      }
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }
    
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }

    setPlayingTaskId(taskKey);
    setAudioLoading(true);
    setAudioProgress(0);
    setAudioCurrentTime(0);
    setAudioDuration(0);

    try {
      const res = await httpClient.get(`/video-tasks/${task._id}/voice-over`, {
        responseType: "blob",
        timeout: 120_000,
      });
      const blob = res.data;
      const u = URL.createObjectURL(blob);
      setAudioUrl(u);
    } catch (e) {
      toast.error("Failed to load audio stream");
      setPlayingTaskId(null);
      setAudioLoading(false);
    }
  }, [playingTaskId, audioUrl, audioPlaying]);

  const handleSeek = useCallback((percentage) => {
    if (audioRef.current && audioDuration) {
      const newTime = (percentage / 100) * audioDuration;
      audioRef.current.currentTime = newTime;
      setAudioProgress(percentage);
      setAudioCurrentTime(newTime);
    }
  }, [audioDuration]);

  const handleVolumeChange = useCallback((v) => {
    setAudioVolume(v);
    if (audioRef.current) {
      audioRef.current.volume = v;
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    setAudioMuted((m) => {
      const nextMuted = !m;
      if (audioRef.current) {
        audioRef.current.muted = nextMuted;
      }
      return nextMuted;
    });
  }, []);

  // Cleanup audioUrl on unmount
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  // Sync state changes with native HTML5 audio element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handlePlay = () => setAudioPlaying(true);
    const handlePause = () => setAudioPlaying(false);
    const handleTimeUpdate = () => {
      if (audio.duration) {
        setAudioCurrentTime(audio.currentTime);
        setAudioProgress((audio.currentTime / audio.duration) * 100);
      }
    };
    const handleLoadedMetadata = () => {
      setAudioDuration(audio.duration);
      setAudioLoading(false);
      audio.play().catch(() => {});
    };
    const handleEnded = () => {
      setAudioPlaying(false);
      setAudioProgress(100);
    };

    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("ended", handleEnded);
    };
  }, [audioUrl]);

  const activePlayingTask = useMemo(() => {
    if (!playingTaskId) return null;
    const allTasks = [...datedTasks, ...completedTasks];
    return allTasks.find((t) => String(t._id) === playingTaskId);
  }, [datedTasks, completedTasks, playingTaskId]);

  const formatTime = (sec) => {
    if (Number.isNaN(sec) || sec === Infinity) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const stats = boardStats ?? ZERO_BOARD_STATS;

  const loadInitialBoard = useCallback(async () => {
    setLoading(true);
    try {
      // Schedule only on first paint — completed loads when that tab opens.
      const [statsRes, datedRes] = await Promise.all([
        api.get("/video-tasks/stats"),
        api.get("/video-tasks?bucket=schedule"),
      ]);
      setBoardStats(statsRes.data);
      setDatedTasks(datedRes.data);
      setCompletedTasks([]);
      setCompletedLoaded(false);
    } catch {
      toast.error("Failed to load board");
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshFullBoard = useCallback(async () => {
    setLoading(true);
    try {
      const promises = [
        api.get("/video-tasks/stats"),
        api.get("/video-tasks?bucket=schedule"),
      ];
      let completedIndex = -1;

      if (viewMode === "completed") {
        promises.push(api.get("/video-tasks?bucket=completed"));
        completedIndex = promises.length - 1;
      }

      const results = await Promise.all(promises);
      setBoardStats(results[0].data);
      setDatedTasks(results[1].data);

      if (viewMode !== "completed") {
        // Drop stale completed payload so next tab open re-fetches.
        setCompletedLoaded(false);
        setCompletedTasks([]);
      } else if (completedIndex !== -1) {
        setCompletedTasks(results[completedIndex].data);
        setCompletedLoaded(true);
      }
    } catch {
      toast.error("Failed to refresh board");
    } finally {
      setLoading(false);
    }
  }, [viewMode]);

  useEffect(() => {
    void loadInitialBoard();
  }, [loadInitialBoard]);

  useEffect(() => {
    let cancelled = false;
    async function loadTabData() {
      if (viewMode === "completed" && !completedLoaded) {
        setTabBusy(true);
        try {
          const { data } = await api.get("/video-tasks?bucket=completed");
          if (!cancelled) {
            setCompletedTasks(data);
            setCompletedLoaded(true);
          }
        } catch {
          if (!cancelled) toast.error("Failed to load completed tasks");
        } finally {
          if (!cancelled) setTabBusy(false);
        }
      }
    }
    void loadTabData();
    return () => {
      cancelled = true;
    };
  }, [viewMode, completedLoaded]);

  const syncBoardAfterMutation = useCallback(async () => {
    try {
      const promises = [
        api.get("/video-tasks/stats"),
        api.get("/video-tasks?bucket=schedule"),
      ];
      let completedIndex = -1;

      if (completedLoaded) {
        promises.push(api.get("/video-tasks?bucket=completed"));
        completedIndex = promises.length - 1;
      }

      const results = await Promise.all(promises);

      setBoardStats(results[0].data);
      setDatedTasks(results[1].data);

      if (completedIndex !== -1) {
        setCompletedTasks(results[completedIndex].data);
        setCompletedLoaded(true);
      }
    } catch {
      toast.error("Failed to refresh board");
    }
  }, [completedLoaded]);

  const handleMove = useCallback(async (id, newStatus) => {
    try {
      await api.put(`/video-tasks/${id}`, { status: newStatus });
      await syncBoardAfterMutation();
    } catch {
      toast.error("Failed to update");
      await syncBoardAfterMutation();
    }
  }, [syncBoardAfterMutation]);

  const handleDelete = useCallback(async (id) => {
    try {
      await api.delete(`/video-tasks/${id}`);
      toast.success("Task deleted");
      await syncBoardAfterMutation();
    } catch {
      toast.error("Failed to delete");
      await syncBoardAfterMutation();
    }
  }, [syncBoardAfterMutation]);

  const handleEdit = useCallback((task) => {
    setEditTask(task);
    setShowModal(true);
  }, []);

  const handleModalClose = useCallback(() => {
    setShowModal(false);
    setEditTask(null);
  }, []);

  const handleSelectDate = useCallback((key, checked) => {
    const k = key === null ? "no-date" : key;
    setSelectedDateKeys(prev => 
      checked ? [...prev, k] : prev.filter(item => item !== k)
    );
  }, []);

  const handleBulkDelete = useCallback(async () => {
    if (selectedDateKeys.length === 0) return;
    
    const tasksToDelete = completedTasks.filter(t => {
      const k = t.scheduledDate ? toDateKey(t.scheduledDate) : "no-date";
      return selectedDateKeys.includes(k) && t.status === "completed";
    });

    if (tasksToDelete.length === 0) return;
    
    if (!confirm(`Are you sure you want to delete all ${tasksToDelete.length} tasks in the selected date groups?`)) {
      return;
    }

    setIsDeleting(true);
    try {
      const ids = tasksToDelete.map(t => t._id);
      await api.delete("/video-tasks/bulk", { data: { ids } });
      toast.success(`Deleted ${tasksToDelete.length} tasks`);
      setSelectedDateKeys([]);
      await syncBoardAfterMutation();
    } catch {
      toast.error("Failed to delete tasks");
    } finally {
      setIsDeleting(false);
    }
  }, [selectedDateKeys, completedTasks, syncBoardAfterMutation]);

  useEffect(() => {
    // Clear selection when changing view
    setSelectedDateKeys([]);
  }, [viewMode]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(event.target)) {
        setShowTypeDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);


  const handleDropTask = useCallback(async (taskId, newDate) => {
    if (!newDate || newDate === "no-date") {
      toast.error("Tasks must have a scheduled date");
      return;
    }

    try {
      await api.put(`/video-tasks/${taskId}`, { scheduledDate: newDate });
      toast.success(`Moved to ${formatDateLabel(newDate).split('—')[0].trim()}`);
      await syncBoardAfterMutation();
    } catch {
      toast.error("Failed to move task");
      await syncBoardAfterMutation();
    }
  }, [syncBoardAfterMutation]);

  const handlePreview = useCallback((dateKey, tasks) => {
    setPreviewModal({ open: true, tasks, dateKey });
  }, []);

  const handlePreviewClose = useCallback(() => {
    setPreviewModal({ open: false, tasks: [], dateKey: null });
  }, []);

  const handlePreviewThumbnail = useCallback((url) => {
    setPreviewThumbUrl(url);
  }, []);

  const handleDownloadVoiceOver = useCallback(async (task) => {
    const rawId = task?._id;
    if (rawId == null || rawId === "") return;
    const idKey = String(rawId);
    setVoiceOverDownloadingIds((prev) => new Set(prev).add(idKey));
    try {
      await downloadVoiceOverFile(task);
      toast.success("Download started");
    } catch (e) {
      toast.error(e.message || "Download failed");
    } finally {
      setVoiceOverDownloadingIds((prev) => {
        const next = new Set(prev);
        next.delete(idKey);
        return next;
      });
    }
  }, []);

  const handleOpenDeleteDateVoiceOvers = useCallback((dateKey, tasksWithVo) => {
    if (!tasksWithVo?.length) return;
    setVoBulkDeleteModal({ dateKey, tasks: tasksWithVo });
  }, []);

  const handleCloseDeleteDateVoiceOvers = useCallback(() => {
    if (voBulkDeleting) return;
    setVoBulkDeleteModal(null);
  }, [voBulkDeleting]);

  const handleConfirmDeleteDateVoiceOvers = useCallback(async () => {
    if (!voBulkDeleteModal?.tasks?.length) return;
    const { dateKey, tasks } = voBulkDeleteModal;
    const dateKeyNorm = dateKey ?? "no-date";
    setVoBulkDeleting(true);
    setDeletingDateVoiceOversKey(dateKeyNorm);
    try {
      const results = await Promise.allSettled(
        tasks.map((t) => api.delete(`/video-tasks/${t._id}/voice-over`)),
      );
      const failed = results.filter((r) => r.status === "rejected").length;
      const succeeded = results.length - failed;
      if (failed === 0) {
        toast.success(`Removed ${succeeded} voice-over${succeeded === 1 ? "" : "s"}`);
      } else if (succeeded > 0) {
        toast.error(`Removed ${succeeded}; ${failed} failed`);
      } else {
        toast.error("Failed to remove voice-overs");
      }
      setVoBulkDeleteModal(null);
      await syncBoardAfterMutation();
    } catch {
      toast.error("Failed to remove voice-overs");
    } finally {
      setVoBulkDeleting(false);
      setDeletingDateVoiceOversKey(null);
    }
  }, [voBulkDeleteModal, syncBoardAfterMutation]);

  const filterList = useCallback((list) => {
    let l = [...list];
    if (activeType !== "all") l = l.filter((t) => t.channelType === activeType);
    if (search.trim()) {
      const q = search.toLowerCase();
      l = l.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.channelName?.toLowerCase().includes(q) ||
          t.notes?.toLowerCase().includes(q) ||
          t.script?.toLowerCase().includes(q) ||
          t.voiceOverOriginalName?.toLowerCase().includes(q),
      );
    }
    return l;
  }, [activeType, search]);

  const filteredDated = useMemo(() => filterList(datedTasks), [filterList, datedTasks]);
  const filteredCompleted = useMemo(() => filterList(completedTasks), [filterList, completedTasks]);

  const filtered = useMemo(() => {
    if (viewMode === "completed") return filteredCompleted;
    return filteredDated;
  }, [viewMode, filteredCompleted, filteredDated]);

  const scheduleDateGroups = useMemo(() => {
    const active = filteredDated.filter(
      (t) => t.status !== "completed" && t.scheduledDate && toDateKey(t.scheduledDate),
    );
    const map = {};
    active.forEach((t) => {
      const key = toDateKey(t.scheduledDate);
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    Object.values(map).forEach((arr) =>
      arr.sort((a, b) => {
        const aAss = (a.assignedTo && a.assignedTo.length > 0) ? a.assignedTo[0].toLowerCase() : "zzzz";
        const bAss = (b.assignedTo && b.assignedTo.length > 0) ? b.assignedTo[0].toLowerCase() : "zzzz";
        if (aAss !== bAss) return aAss.localeCompare(bAss);
        
        const idA = a.customVideoId != null ? Number(a.customVideoId) : Infinity;
        const idB = b.customVideoId != null ? Number(b.customVideoId) : Infinity;
        if (idA !== idB) return idA - idB;

        return STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
      })
    );
    return Object.keys(map)
      .sort((a, b) => a.localeCompare(b))
      .map((key) => ({ key, tasks: map[key] }));
  }, [filteredDated]);

  const completedDateGroups = useMemo(() => {
    const list = filteredCompleted.filter((t) => t.status === "completed");
    const map = {};
    list.forEach((t) => {
      const key = t.scheduledDate ? toDateKey(t.scheduledDate) : "no-date";
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    Object.values(map).forEach((arr) =>
      arr.sort((a, b) => {
        const aAss = (a.assignedTo && a.assignedTo.length > 0) ? a.assignedTo[0].toLowerCase() : "zzzz";
        const bAss = (b.assignedTo && b.assignedTo.length > 0) ? b.assignedTo[0].toLowerCase() : "zzzz";
        if (aAss !== bAss) return aAss.localeCompare(bAss);

        const idA = a.customVideoId != null ? Number(a.customVideoId) : Infinity;
        const idB = b.customVideoId != null ? Number(b.customVideoId) : Infinity;
        if (idA !== idB) return idA - idB;

        return new Date(b.completedAt || b.updatedAt) - new Date(a.completedAt || a.updatedAt);
      })
    );
    return Object.keys(map)
      .sort((a, b) => {
        if (a === "no-date") return 1;
        if (b === "no-date") return -1;
        return b.localeCompare(a); // DESC sorting for history
      })
      .map((key) => ({ key, tasks: map[key] }));
  }, [filteredCompleted]);

  const allTasks = useMemo(
    () => [...datedTasks, ...completedTasks],
    [datedTasks, completedTasks],
  );

  const uniqueTypes = useMemo(() => {
    const set = new Set(allTasks.map((t) => t.channelType).filter(Boolean));
    return [...set].sort();
  }, [allTasks]);

  const hasAnyTasks = stats.active > 0 || stats.completed > 0;

  return (
    <AdminLayout title="Production Hub" titleInfo="Track & manage scheduled content" icon={LayoutDashboard} contentFit noPadding>
      <div className="flex flex-col h-full min-h-0 overflow-y-auto sm:overflow-hidden w-full gap-1.5 sm:gap-2 px-3 sm:px-4 pt-2 pb-4 custom-scrollbar">

        {/* Single-row toolbar: filters + search + actions */}
        <div className="flex-shrink-0 z-30">
          <div className="flex flex-wrap xl:flex-nowrap items-center gap-x-2 gap-y-1.5 w-full">
            <div className="flex items-center gap-1.5 shrink-0">
              <FilterLabel icon={Filter}>View:</FilterLabel>
              <FilterSegment
                options={[
                  { value: "schedule", label: "Schedule", count: stats.scheduled },
                  { value: "completed", label: "Completed" },
                ]}
                value={viewMode}
                onChange={setViewMode}
                variant="success"
              />
            </div>

            <span className="hidden xl:block w-px h-4 bg-gray-200 dark:bg-gray-700 shrink-0" />

            <div className="flex items-center gap-1.5 relative shrink-0" ref={typeDropdownRef}>
              <FilterLabel icon={LayoutDashboard}>Type:</FilterLabel>
              <button
                onClick={() => setShowTypeDropdown(!showTypeDropdown)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold transition-all ${
                  activeType !== "all"
                    ? "bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 shadow-sm"
                    : "bg-white/60 dark:bg-gray-800/60 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-white dark:hover:bg-gray-800"
                }`}
              >
                <span className="truncate max-w-[90px] sm:max-w-[120px]">
                  {activeType === "all" ? "All Taxonomies" : activeType}
                </span>
                <ChevronDown size={14} className={`text-gray-400 transition-transform duration-200 ${showTypeDropdown ? "rotate-180" : ""}`} />
              </button>

              {showTypeDropdown && (
                <div className="absolute top-full left-0 mt-2 w-56 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200/50 dark:border-gray-700/50 shadow-2xl z-[100] py-2 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                  <button
                    onClick={() => { setActiveType("all"); setShowTypeDropdown(false); }}
                    className={`w-full flex items-center justify-between px-4 py-2 text-[11px] font-bold transition-colors ${
                      activeType === "all"
                        ? "bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400"
                        : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50"
                    }`}
                  >
                    All Taxonomies
                    <span className="text-[10px] opacity-60 bg-gray-200 dark:bg-gray-700 px-2 py-0.5 rounded-full font-black uppercase">{allTasks.length}</span>
                  </button>
                  <div className="h-px bg-gray-100 dark:bg-gray-700 my-1.5" />
                  <div className="max-h-64 overflow-y-auto custom-scrollbar">
                    {uniqueTypes.map((ct) => {
                      const count = allTasks.filter(t => t.channelType === ct).length;
                      return (
                        <button
                          key={ct}
                          onClick={() => { setActiveType(ct); setShowTypeDropdown(false); }}
                          className={`w-full flex items-center justify-between px-4 py-2 text-[11px] font-bold transition-colors ${
                            activeType === ct
                              ? "bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400"
                              : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50"
                          }`}
                        >
                          <span className="truncate">{ct}</span>
                          <span className="text-[10px] opacity-60 bg-gray-200 dark:bg-gray-700 px-2 py-0.5 rounded-full font-black uppercase">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {!loading && hasAnyTasks && (
              <>
                <span className="hidden xl:block w-px h-4 bg-gray-200 dark:bg-gray-700 shrink-0" />
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search board..."
                  onClear={() => setSearch("")}
                  className="min-w-[120px] max-w-[180px] xl:max-w-[220px]"
                />
                <button
                  onClick={refreshFullBoard}
                  disabled={loading}
                  className="p-1.5 rounded-xl bg-white/80 dark:bg-gray-800/80 border border-gray-200/60 dark:border-gray-700/60 text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 transition-all shadow-sm active:scale-95 shrink-0"
                  title="Refresh board"
                >
                  <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                </button>
              </>
            )}

            <div className="flex items-center gap-1.5 ml-auto shrink-0">
              <ManageCategoriesButton
                categories={plannerCategories}
                onClick={() => setCategoriesModalOpen(true)}
              />
              <button
                onClick={() => { setEditTask(null); setShowModal(true); }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-tight text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 transition-all shadow-lg shadow-blue-500/25 active:scale-95 border border-white/10"
              >
                <Plus size={14} className="drop-shadow-sm" />
                <span className="hidden sm:inline">Add Content</span>
              </button>

              <button
                onClick={() => exportToCsv(filtered)}
                className="p-1.5 rounded-xl text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 bg-white/80 dark:bg-gray-800/80 border border-gray-200/60 dark:border-gray-700/60 transition-all hover:border-blue-300 dark:hover:border-blue-700 shadow-sm active:scale-95"
                title="Export to CSV"
              >
                <Download size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-3 border-blue-200 dark:border-blue-800 border-t-blue-600 dark:border-t-blue-400 rounded-full animate-spin" />
              <p className="text-sm text-gray-500 dark:text-gray-400">Loading board…</p>
            </div>
          </div>
        ) : !hasAnyTasks ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
            <div className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
              <LayoutDashboard size={28} className="text-gray-400 dark:text-gray-500" />
            </div>
            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">No tasks yet</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-xs">
              Schedule content from Trending Hub or add manually
            </p>
            <button
              onClick={() => { setEditTask(null); setShowModal(true); }}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
            >
              <Plus size={14} /> Add Your First Content
            </button>
          </div>
        ) : viewMode === "schedule" ? (
          <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1 pb-20 sm:pb-2 custom-scrollbar">
            {scheduleDateGroups.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <CheckCircle2 size={32} className="text-emerald-400 mb-3" />
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">No scheduled tasks!</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Add content or schedule from Trending Hub.</p>
              </div>
            ) : (
              scheduleDateGroups.map((g) => (
                <DateGroup
                  key={g.key}
                  dateKey={g.key}
                  tasks={g.tasks}
                  onMove={handleMove}
                  onDelete={handleDelete}
                  onEdit={handleEdit}
                  onPreview={handlePreview}
                  onDropTask={handleDropTask}
                  onOpenDetail={setDetailModalTask}
                  onDownloadVoiceOver={handleDownloadVoiceOver}
                  voiceOverDownloadingIds={voiceOverDownloadingIds}
                  defaultOpen={getDateCategory(g.key) === "overdue" || getDateCategory(g.key) === "today"}
                  playingTaskId={playingTaskId}
                  audioPlaying={audioPlaying}
                  audioLoading={audioLoading}
                  onPlayToggle={handleTogglePlay}
                  onDeleteDateVoiceOvers={handleOpenDeleteDateVoiceOvers}
                  deletingDateVoiceOversKey={deletingDateVoiceOversKey}
                  showDeleteDateVoiceOvers={false}
                  categories={plannerCategories}
                  onCategoriesUpdated={refreshPlannerCategories}
                />
              ))
            )}
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1 pb-20 sm:pb-1.5 custom-scrollbar">
            {tabBusy && !completedLoaded ? (
              <div className="flex flex-col items-center justify-center py-24 gap-3">
                <Loader2 size={28} className="animate-spin text-emerald-500" />
                <p className="text-sm text-gray-500 dark:text-gray-400">Loading completed…</p>
              </div>
            ) : (
            <>
            {selectedDateKeys.length > 0 && (
              <div className="sticky top-0 z-20 mb-3 p-3 bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 rounded-xl flex items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/40 flex items-center justify-center text-red-600 dark:text-red-400">
                    <Trash2 size={16} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-red-700 dark:text-red-300">{selectedDateKeys.length} Date Groups Selected</p>
                    <p className="text-[10px] text-red-600/70 dark:text-red-400/70">All tasks within these dates will be deleted permanently</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedDateKeys([])}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-gray-500 hover:bg-white dark:hover:bg-gray-800 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleBulkDelete}
                    disabled={isDeleting}
                    className="px-4 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-all shadow-md shadow-red-500/20 disabled:opacity-50 flex items-center gap-2"
                  >
                    {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    Delete Permanently
                  </button>
                </div>
              </div>
            )}
            {completedDateGroups.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Circle size={32} className="text-gray-300 dark:text-gray-600 mb-3" />
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">No completed tasks yet</p>
              </div>
            ) : (
              completedDateGroups.map((g) => (
                <DateGroup
                  key={g.key}
                  dateKey={g.key === "no-date" ? null : g.key}
                  tasks={g.tasks}
                  onMove={handleMove}
                  onDelete={handleDelete}
                  onEdit={handleEdit}
                  onPreview={handlePreview}
                  onDropTask={handleDropTask}
                  onOpenDetail={setDetailModalTask}
                  onDownloadVoiceOver={handleDownloadVoiceOver}
                  voiceOverDownloadingIds={voiceOverDownloadingIds}
                  defaultOpen={false}
                  variant="completed"
                  isSelected={selectedDateKeys.includes(g.key === null ? "no-date" : g.key)}
                  onSelect={handleSelectDate}
                  playingTaskId={playingTaskId}
                  audioPlaying={audioPlaying}
                  audioLoading={audioLoading}
                  onPlayToggle={handleTogglePlay}
                  onDeleteDateVoiceOvers={handleOpenDeleteDateVoiceOvers}
                  deletingDateVoiceOversKey={deletingDateVoiceOversKey}
                  categories={plannerCategories}
                  onCategoriesUpdated={refreshPlannerCategories}
                />
              ))
            )}
            </>
            )}
          </div>
        )
      }
      </div>

      <ContentModal
        open={showModal}
        onClose={handleModalClose}
        onSaved={syncBoardAfterMutation}
        editTask={editTask}
      />
      
      <PreviewModal
        open={previewModal.open}
        onClose={handlePreviewClose}
        tasks={previewModal.tasks}
        dateKey={previewModal.dateKey}
        onPreviewThumbnail={handlePreviewThumbnail}
      />
      {previewThumbUrl && <ThumbnailModal url={previewThumbUrl} onClose={() => setPreviewThumbUrl(null)} />}
      {detailModalTask && (
        <TaskDetailModal
          task={detailModalTask}
          onClose={() => setDetailModalTask(null)}
          onDownloadVoiceOver={handleDownloadVoiceOver}
          voiceOverDownloadingIds={voiceOverDownloadingIds}
          playingTaskId={playingTaskId}
          audioPlaying={audioPlaying}
          audioLoading={audioLoading}
          onPlayToggle={handleTogglePlay}
        />
      )}
      {voBulkDeleteModal && (
        <DeleteDateVoiceOversModal
          dateKey={voBulkDeleteModal.dateKey}
          tasks={voBulkDeleteModal.tasks}
          onClose={handleCloseDeleteDateVoiceOvers}
          onConfirm={handleConfirmDeleteDateVoiceOvers}
          loading={voBulkDeleting}
        />
      )}
      <CategoriesModal
        open={categoriesModalOpen}
        categories={plannerCategories}
        cachedVideos={[]}
        totalVideos={plannerTotalVideos}
        onClose={() => setCategoriesModalOpen(false)}
        onSaved={(payload) => {
          applyPlannerConfig(payload);
        }}
      />

      <audio ref={audioRef} src={audioUrl || ""} className="hidden" />

      {/* Premium floating custom audio player widget */}
      {activePlayingTask && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-[80] bg-white/95 dark:bg-gray-950/95 backdrop-blur-md border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl p-4 flex flex-col gap-3 animate-in slide-in-from-bottom duration-300">
          
          {/* Header Info */}
          <div className="flex items-center justify-between gap-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30">
                <Music size={18} className={audioPlaying ? "animate-pulse" : ""} />
              </div>
              <div className="min-w-0 text-left">
                <p className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">Now Playing</p>
                <p className="text-sm font-bold text-gray-900 dark:text-white truncate" title={activePlayingTask.title}>
                  {activePlayingTask.title}
                </p>
              </div>
            </div>
            <button
              onClick={handleStopAudio}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              title="Close player"
            >
              <X size={16} />
            </button>
          </div>

          {/* Progress bar and Scrubber */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-gray-500 dark:text-gray-400">
              <span>{formatTime(audioCurrentTime)}</span>
              <span>{formatTime(audioDuration)}</span>
            </div>
            <div className="relative group/progress flex items-center h-2">
              <input
                type="range"
                min="0"
                max="100"
                value={audioProgress}
                onChange={(e) => handleSeek(Number(e.target.value))}
                className="w-full h-1 bg-gray-200 dark:bg-gray-800 rounded-lg appearance-none cursor-pointer accent-blue-600 dark:accent-blue-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Player controls bar */}
          <div className="flex items-center justify-between">
            {/* Play/Pause controls */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleTogglePlay(activePlayingTask)}
                disabled={audioLoading}
                className="w-10 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700 text-white flex items-center justify-center shadow-lg shadow-blue-500/20 active:scale-95 transition-all disabled:opacity-50"
              >
                {audioLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : audioPlaying ? (
                  <Pause size={16} />
                ) : (
                  <Play size={16} className="ml-0.5" />
                )}
              </button>
              
              <button
                onClick={() => handleDownloadVoiceOver(activePlayingTask)}
                className="p-2 rounded-xl border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-805 transition-colors active:scale-95"
                title="Download Audio"
              >
                <Download size={16} />
              </button>
            </div>

            {/* Volume controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleMute}
                className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
              >
                {audioMuted || audioVolume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={audioMuted ? 0 : audioVolume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                className="w-16 h-1 bg-gray-200 dark:bg-gray-800 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
