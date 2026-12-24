import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  Mic,
  RefreshCw,
  Loader2,
  Download,
  Upload,
  Trash2,
  ExternalLink,
  FileAudio,
  ChevronDown,
  ChevronRight,
  Youtube,
  Instagram,
  Facebook,
  Globe,
  Eye,
  X,
  FileText,
  Search,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Music,
  AlertTriangle,
  Copy,
  Check,
  ScrollText,
  CalendarDays,
} from "lucide-react";
import AdminLayout from "../../layout/AdminLayout";
import PageTabBar from "../../components/PageTabBar";
import { AnalyzeButton, usePlannerCategories } from "../../components/ScheduleCategoryAnalysis";
import api, { httpClient } from "../../services/api";
import publicApi from "../../services/publicApi";
import { countWords } from "../../utils/aiPromptUtils";
import { downloadVoiceOverFile, uploadVoiceOverFile, validateVoiceOverFileSize } from "../../utils/voiceOverDownload";
import { VOICE_OVER_ACCEPT, isVoiceOverFileAllowed, voiceOverFileTypeHint } from "../../constants/voiceOverFileTypes";

const PUBLIC_CHANNEL_ALIASES = {
  tamilthuli: { key: "TamilThuli", displayName: "Tamil Thuli" },
  ttmedia: { key: "TTMedia", displayName: "TT Media" },
  ttbharat: { key: "TTBharat", displayName: "TT Bharat" },
};

function normalizePublicChannelKey(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function resolvePublicChannelAlias(raw) {
  const key = normalizePublicChannelKey(raw);
  return PUBLIC_CHANNEL_ALIASES[key] || null;
}

function buildVoiceOverEndpoints(publicAccess, channelKey) {
  const q = publicAccess && channelKey
    ? `?channel=${encodeURIComponent(channelKey)}`
    : "";
  if (publicAccess) {
    return {
      client: publicApi,
      tasksUrl: `/public/voice-over/tasks${q}`,
      metaUrl: `/public/voice-over/meta${q}`,
      voiceOverPath: (id) => `/public/voice-over/tasks/${id}/voice-over${q}`,
    };
  }
  return {
    client: httpClient,
    tasksUrl: "/video-tasks?bucket=schedule",
    metaUrl: null,
    voiceOverPath: (id) => `/video-tasks/${id}/voice-over`,
  };
}

const PLATFORM_META = {
  youtube: { icon: Youtube, color: "text-red-500" },
  instagram: { icon: Instagram, color: "text-pink-500" },
  facebook: { icon: Facebook, color: "text-blue-600" },
  website: { icon: Globe, color: "text-gray-500" },
};

const FORMAT_PILL = {
  short: "border-orange-200 bg-orange-50 dark:border-orange-950/60 dark:bg-orange-950/40 text-orange-700 dark:text-orange-400",
  long: "border-indigo-200 bg-indigo-50 dark:border-indigo-950/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400",
};

const FORMAT_LABEL = { short: "Short", long: "Long" };

function toDateKey(d) {
  if (!d || d === "null" || d === "undefined") return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function formatDateLabel(key) {
  if (!key || key === "no-date") return "Backlog";
  const d = new Date(key + "T00:00:00");
  const today = new Date();
  const todayKey = toDateKey(today);
  const tmrw = new Date(today);
  tmrw.setDate(tmrw.getDate() + 1);
  const tmrwKey = toDateKey(tmrw);
  const yest = new Date(today);
  yest.setDate(yest.getDate() - 1);
  const yestKey = toDateKey(yest);
  const label = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  if (key === todayKey) return `Today — ${label}`;
  if (key === tmrwKey) return `Tomorrow — ${label}`;
  if (key === yestKey) return `Yesterday — ${label}`;
  return label;
}

/** 10-day server retention — shown when voiceOverExpireAt is present on the task */
function voiceOverExpiryHint(expireAt) {
  if (!expireAt) return null;
  const exp = new Date(expireAt);
  if (Number.isNaN(exp.getTime())) return null;
  const days = Math.ceil((exp.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "Expired";
  if (days === 1) return "Auto-deletes in 1 day";
  return `Auto-deletes in ${days} days`;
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

const DEFAULT_VOICE_OVER_LANGUAGE = "Tamil";

function resolvePublishChannelIds(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => {
      if (v && typeof v === "object" && v._id) return String(v._id);
      return String(v || "").trim();
    })
    .filter(Boolean);
}

function taskDisplayId(task) {
  return task?.customVideoId != null ? String(task.customVideoId) : "—";
}

/**
 * Map publish channel name → Production Hub script field.
 * Tamil Thuli → script · TT Media → ttMediaScript · TT Bharat → ttBharatScript
 */
function resolveScriptMetaFromChannelName(channelName) {
  const n = String(channelName || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (n.includes("bharat")) {
    return { field: "ttBharatScript", label: "TT Bharat Script" };
  }
  if (n.includes("media")) {
    return { field: "ttMediaScript", label: "TT Media Script" };
  }
  if (n.includes("thuli") || n.includes("tamil")) {
    return { field: "script", label: "Tamil Thuli Script" };
  }
  return { field: "script", label: "Tamil Thuli Script" };
}

/** Script body for the selected channel's mapped text box (no field-name labels). */
function getChannelScriptParts(task, scriptField) {
  const field = scriptField || "script";
  const text = String(task?.[field] ?? "").trim();
  return text ? [{ key: field, text }] : [];
}

/**
 * Build export/view blocks: ID on the first line, then script text only.
 */
function buildIdScriptBlocks(task, scriptField) {
  const id = taskDisplayId(task);
  const parts = getChannelScriptParts(task, scriptField);
  if (parts.length === 0) return [];
  return [`${id}\n${parts.map((p) => p.text).join("\n")}`];
}

function buildChannelScriptText(task, scriptField) {
  return buildIdScriptBlocks(task, scriptField).join("\n\n");
}

function hasScriptForChannel(task, scriptField) {
  return getChannelScriptParts(task, scriptField).length > 0;
}

function countWordsForChannel(task, scriptField) {
  return getChannelScriptParts(task, scriptField).reduce((n, p) => n + countWords(p.text), 0);
}

/** Legacy helper — any script field present (training / non-language contexts). */
function hasScript(task) {
  return (
    Boolean(String(task?.script ?? "").trim()) ||
    Boolean(String(task?.ttMediaScript ?? "").trim()) ||
    Boolean(String(task?.ttBharatScript ?? "").trim())
  );
}

/** Publish-enabled channels for Voice-over filter (name → script field). */
function publishChannelOptionsFromChannels(channels) {
  const list = (Array.isArray(channels) ? channels : [])
    .filter((c) => c?.publish && c._id)
    .map((c) => {
      const label = String(c.name || "").trim() || "Untitled";
      const scriptMeta = resolveScriptMetaFromChannelName(label);
      return {
        value: String(c._id),
        label,
        language: String(c.language || "").trim() || DEFAULT_VOICE_OVER_LANGUAGE,
        scriptField: scriptMeta.field,
        scriptLabel: scriptMeta.label,
      };
    });
  list.sort((a, b) => {
    if (a.language === DEFAULT_VOICE_OVER_LANGUAGE && b.language !== DEFAULT_VOICE_OVER_LANGUAGE) return -1;
    if (b.language === DEFAULT_VOICE_OVER_LANGUAGE && a.language !== DEFAULT_VOICE_OVER_LANGUAGE) return 1;
    return a.label.localeCompare(b.label, undefined, { sensitivity: "base" });
  });
  return list;
}

function taskMatchesChannel(task, channelId) {
  if (!channelId) return true;
  const ids = resolvePublishChannelIds(task?.publishChannels);
  if (ids.length === 0) return false;
  return ids.includes(String(channelId));
}

function channelOptionById(options, channelId) {
  if (!channelId || !Array.isArray(options) || options.length === 0) return null;
  return options.find((o) => o.value === String(channelId)) || null;
}

function pickDefaultChannelId(options, preferredId = "") {
  if (!Array.isArray(options) || options.length === 0) return "";
  if (preferredId && options.some((o) => o.value === preferredId)) return preferredId;
  const tamil = options.find((o) => o.language === DEFAULT_VOICE_OVER_LANGUAGE);
  return (tamil || options[0]).value;
}

function hasVoiceOver(task) {
  return Boolean(String(task?.voiceOverStoredName ?? "").trim());
}

function sortVoiceOverTasksForDisplay(a, b, scriptField = "script") {
  const scriptEmptyA = !hasScriptForChannel(a, scriptField);
  const scriptEmptyB = !hasScriptForChannel(b, scriptField);
  if (scriptEmptyA !== scriptEmptyB) return scriptEmptyA ? -1 : 1;

  const idA = a.customVideoId != null ? Number(a.customVideoId) : Infinity;
  const idB = b.customVideoId != null ? Number(b.customVideoId) : Infinity;
  if (idA !== idB) return idA - idB;
  return String(a.title || "").localeCompare(String(b.title || ""), undefined, { sensitivity: "base" });
}

const SCHEDULE_FILTERS = (metrics) => [
  { value: "all", label: `All (${metrics.total})` },
  { value: "no-vo", label: `VO Pending (${metrics.awaitingVo})` },
  { value: "vo-ready", label: `VO Complete (${metrics.voCompleted})` },
];

const PAGE_TABS = [
  { id: "scripts", label: "Script", shortLabel: "Script", icon: ScrollText },
  { id: "schedule", label: "Schedule", shortLabel: "Schedule", icon: CalendarDays },
];

function sanitizeFilenameBase(title) {
  const s = String(title || "script")
    .replace(/[/\\?%*:|"<>]/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 80);
  return s || "script";
}

function downloadScriptTxt(task, dateKey, scriptField = "script", scriptLabel = "Script") {
  const body = buildChannelScriptText(task, scriptField);
  if (!body) {
    toast.error(`No ${scriptLabel} on this task`);
    return;
  }
  const base = sanitizeFilenameBase(task.title);
  const dk = dateKey || "schedule";
  const fieldSlug = sanitizeFilenameBase(scriptLabel);
  const name = `${base}-${fieldSlug}-${dk}.txt`;
  // Prepend UTF-8 BOM (\uFEFF) so mobile viewers recognize UTF-8 encoding and render Tamil fonts correctly
  const blob = new Blob(["\uFEFF" + body], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast.success("Script downloaded");
}

const SCRIPT_EXTRACT_SEPARATOR = "\n\n---\n\n";

/**
 * Build ID + script blocks for scheduled tasks for the selected channel script field.
 * Output is ID + script text only (no field-name labels).
 */
function buildScheduledScriptsExtract(tasks, scriptField = "script") {
  const withScripts = (Array.isArray(tasks) ? tasks : [])
    .filter((t) => hasScriptForChannel(t, scriptField) && t.scheduledDate && toDateKey(t.scheduledDate))
    .slice()
    .sort((a, b) => {
      const da = toDateKey(a.scheduledDate);
      const db = toDateKey(b.scheduledDate);
      if (da !== db) return da.localeCompare(db);
      return sortVoiceOverTasksForDisplay(a, b, scriptField);
    });

  const blocks = withScripts.flatMap((t) => buildIdScriptBlocks(t, scriptField));

  return {
    text: blocks.join(SCRIPT_EXTRACT_SEPARATOR),
    count: blocks.length,
  };
}

function downloadTextFile(filename, text) {
  const blob = new Blob(["\uFEFF" + text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function ScriptsExtractPanel({
  text,
  count,
  channelId,
  channelOptions,
  onChannelChange,
  onRefresh,
  loading,
  showChannelFilter = true,
  lockedChannelLabel = "",
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [text, channelId]);

  const handleCopy = async () => {
    if (!text) {
      toast.error("Nothing to copy");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("All scripts copied");
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Copy failed");
    }
  };

  const selected =
    channelOptionById(channelOptions, channelId) || channelOptions?.[0] || null;

  const handleDownload = () => {
    if (!text) {
      toast.error("Nothing to download");
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const channelSlug = sanitizeFilenameBase(selected?.label || "channel");
    downloadTextFile(`scheduled-scripts-${channelSlug}-${stamp}.txt`, text);
    toast.success("Scripts downloaded");
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-1.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 sm:p-4 bg-white/70 dark:bg-gray-900/60 backdrop-blur border border-gray-200/80 dark:border-gray-800/80 rounded-xl sm:rounded-2xl">
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-bold text-gray-800 dark:text-gray-100">
            Scheduled scripts
          </p>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
            {count} block{count === 1 ? "" : "s"} · ID + script · separated by ---
            {lockedChannelLabel ? ` · ${lockedChannelLabel}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {showChannelFilter && (
          <div className="relative flex items-center min-w-[9rem] max-w-[14rem]">
            <label htmlFor="vo-scripts-channel-filter" className="sr-only">
              Channel
            </label>
            <select
              id="vo-scripts-channel-filter"
              value={selected?.value || ""}
              onChange={(e) => onChannelChange?.(e.target.value)}
              disabled={!channelOptions?.length}
              className="w-full pl-2.5 pr-8 py-1.5 sm:py-2 border border-gray-200 dark:border-gray-800 rounded-lg sm:rounded-xl bg-white dark:bg-gray-955 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all text-gray-900 dark:text-white appearance-none cursor-pointer disabled:opacity-50"
              title="Filter by publish channel"
            >
              {(channelOptions?.length > 0
                ? channelOptions
                : [{ value: "", label: "No channels" }]
              ).map((ch) => (
                <option key={ch.value || "none"} value={ch.value}>
                  {ch.label}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500 dark:text-gray-400">
              <ChevronDown size={14} />
            </div>
          </div>
          )}

          <button
            type="button"
            onClick={handleCopy}
            disabled={count === 0}
            className="inline-flex h-7 sm:h-8 items-center justify-center gap-1.5 px-2 sm:px-2.5 rounded-md sm:rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-40 shrink-0"
            title="Copy all scripts"
          >
            {copied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
            <span className="hidden sm:inline text-[11px] sm:text-xs font-bold">
              {copied ? "Copied" : "Copy all"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={count === 0}
            className="inline-flex h-7 sm:h-8 items-center justify-center gap-1.5 px-2 sm:px-2.5 rounded-md sm:rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-40 shrink-0"
            title="Download all scripts as .txt"
          >
            <Download size={12} />
            <span className="hidden sm:inline text-[11px] sm:text-xs font-bold">Download</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-md sm:rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50 shrink-0"
            title="Refresh scripts"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 py-24 text-gray-500 dark:text-gray-400">
          <Loader2 size={28} className="animate-spin text-emerald-500" />
          <p className="text-sm">Loading scripts…</p>
        </div>
      ) : count === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-20 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-800 bg-white/40 dark:bg-gray-900/20 text-gray-500 dark:text-gray-400">
          <FileText size={36} className="mb-3 opacity-30 text-gray-400" />
          <p className="text-sm font-bold text-gray-700 dark:text-gray-300">No scheduled scripts</p>
          <p className="text-xs mt-1 max-w-sm px-4">
            Scheduled Production Hub tasks with a script for the selected channel will appear here.
          </p>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-800/80 bg-white/70 dark:bg-gray-900/40 custom-scrollbar">
          <pre className="whitespace-pre-wrap break-words text-xs sm:text-sm text-gray-800 dark:text-gray-200 font-mono leading-relaxed p-3 sm:p-5">
            {text}
          </pre>
        </div>
      )}
    </div>
  );
}

function PlatformIcon({ platform, size = 14 }) {
  const meta = PLATFORM_META[platform] || PLATFORM_META.website;
  const Icon = meta.icon;
  return <Icon size={size} className={`${meta.color} flex-shrink-0`} />;
}

function ScriptViewModal({
  task,
  onClose,
  scriptField = "script",
  scriptLabel = "Tamil Thuli Script",
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!task) return null;
  const label = String(scriptLabel || "Script");
  const body = buildChannelScriptText(task, scriptField).trim();
  
  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-label="Close"
      />
      <div
        role="dialog"
        aria-labelledby="script-view-title"
        className="relative z-10 flex w-full sm:max-w-2xl max-h-[85vh] sm:max-h-[40rem] flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border-t sm:border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-2xl animate-in slide-in-from-bottom sm:zoom-in duration-300"
      >
        {/* Grab bar for mobile bottom-sheet feel */}
        <div className="w-12 h-1 bg-gray-300 dark:bg-gray-700 rounded-full mx-auto my-3 sm:hidden shrink-0" />
        
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 dark:border-gray-800 px-5 py-4 bg-gray-50/80 dark:bg-gray-900/50">
          <div className="min-w-0">
            <h2 id="script-view-title" className="text-sm font-black uppercase tracking-wider text-gray-800 dark:text-gray-200">
              Content — {label}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-1">{task.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex-shrink-0"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        
        <div className="flex-1 min-h-[15rem] overflow-y-auto vo-script-scrollbar bg-gray-50/55 dark:bg-gray-955/20 px-5 py-4">
          {body ? (
            <pre className="whitespace-pre-wrap break-words text-[13px] sm:text-sm leading-relaxed text-gray-800 dark:text-gray-100 font-sans">
              {body}
            </pre>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400 dark:text-gray-500">
              <FileText size={32} className="mb-2 opacity-50" />
              <p className="text-sm">No {label} available for this task.</p>
            </div>
          )}
        </div>
        
        <div className="flex justify-end gap-2 border-t border-gray-100 dark:border-gray-800 px-5 py-4 bg-gray-50/90 dark:bg-gray-900/50">
          <button
            type="button"
            onClick={() => downloadScriptTxt(task, null, scriptField, label)}
            disabled={!body}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5 active:scale-95 transition-all shadow-md shadow-blue-500/20"
          >
            <Download size={14} /> Download Script (.txt)
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-200/80 dark:hover:bg-gray-800 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function DeleteVoiceOverModal({ task, onClose, onConfirm, loading }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, loading]);

  if (!task) return null;
  const fileName = String(task.voiceOverOriginalName || "").trim() || "Uploaded file";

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
        aria-labelledby="vo-delete-title"
        aria-describedby="vo-delete-desc"
        className="relative z-10 w-full sm:max-w-md overflow-hidden rounded-t-3xl sm:rounded-2xl border-t sm:border border-red-200/80 dark:border-red-900/50 bg-white dark:bg-gray-900 shadow-2xl animate-in slide-in-from-bottom sm:zoom-in duration-300"
      >
        <div className="w-12 h-1 bg-gray-300 dark:bg-gray-700 rounded-full mx-auto my-3 sm:hidden shrink-0" />
        
        <div className="flex items-start gap-3 px-5 py-4">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400">
            <Trash2 size={20} aria-hidden />
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 id="vo-delete-title" className="text-sm font-bold text-gray-900 dark:text-white leading-snug">
              Remove voice-over?
            </h2>
            <p id="vo-delete-desc" className="text-xs text-gray-600 dark:text-gray-400 mt-2 leading-relaxed">
              This removes the audio file from this task. You can upload a new file later.
            </p>
            <div className="mt-3 p-2.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-105 dark:border-gray-850">
              <p className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500">File Name</p>
              <p className="text-xs text-gray-800 dark:text-gray-200 mt-1 truncate font-semibold" title={fileName}>
                {fileName}
              </p>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 px-5 py-3.5 bg-gray-50/80 dark:bg-gray-900/50 border-t border-gray-100 dark:border-gray-800">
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
            <span>{loading ? "Removing…" : "Remove"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function VoiceOverTaskRow({
  task,
  index,
  dateKey,
  scriptField = "script",
  scriptLabel = "Tamil Thuli Script",
  onReload,
  uploadingTaskId,
  setUploadingTaskId,
  deletingTaskId,
  setDeletingTaskId,
  voiceOverDownloadingIds,
  onVoiceOverDownload,
  playingTaskId,
  audioPlaying,
  audioLoading,
  onPlayToggle,
  uploadProgress,
  setUploadProgress,
  voiceOverApi = null,
}) {
  const [scriptModalOpen, setScriptModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [scriptDownloadBusy, setScriptDownloadBusy] = useState(false);
  const taskUrl = getTaskUrl(task);
  const thumb = getTaskThumbnail(task);
  const platform = task.platform || "youtube";
  const scriptOk = hasScriptForChannel(task, scriptField);
  const voOk = hasVoiceOver(task);
  const taskKey = String(task._id);

  const busyUpload = uploadingTaskId === taskKey;
  const busyDelete = deletingTaskId === taskKey;
  const busyVoDownload = voiceOverDownloadingIds?.has(taskKey) ?? false;
  const rowBlocking = busyUpload || busyDelete || busyVoDownload;

  const isPlayingThisTask = playingTaskId === taskKey;

  const handleVoiceFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = "";
    if (!file) return;
    if (!isVoiceOverFileAllowed(file)) {
      toast.error(`Unsupported file type. Allowed: ${voiceOverFileTypeHint()}`);
      return;
    }
    const sizeError = validateVoiceOverFileSize(file);
    if (sizeError) {
      toast.error(sizeError);
      return;
    }
    setUploadingTaskId(taskKey);
    setUploadProgress(0);

    try {
      const uploadOpts = voiceOverApi
        ? { client: voiceOverApi.client, path: voiceOverApi.voiceOverPath(task._id) }
        : undefined;
      await uploadVoiceOverFile(
        task._id,
        file,
        (percent) => {
          setUploadProgress(percent);
        },
        uploadOpts
      );
      setUploadProgress(100);
      await new Promise((resolve) => setTimeout(resolve, 300));
      toast.success("Voice-over uploaded");
      await onReload();
    } catch (err) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploadingTaskId(null);
      setUploadProgress(0);
    }
  };

  const handleDownloadScriptTxt = () => {
    if (!scriptOk || rowBlocking || scriptDownloadBusy) return;
    setScriptDownloadBusy(true);
    queueMicrotask(() => {
      try {
        downloadScriptTxt(task, dateKey, scriptField, scriptLabel);
      } finally {
        setScriptDownloadBusy(false);
      }
    });
  };

  const handleConfirmDeleteVoice = async () => {
    setDeletingTaskId(taskKey);
    try {
      if (voiceOverApi) {
        await voiceOverApi.client.delete(voiceOverApi.voiceOverPath(task._id));
      } else {
        await api.delete(`/video-tasks/${task._id}/voice-over`);
      }
      toast.success("Voice-over removed");
      setDeleteModalOpen(false);
      await onReload();
    } catch {
      toast.error("Failed to remove file");
    } finally {
      setDeletingTaskId(null);
    }
  };

  const scriptActionsLocked = !scriptOk || rowBlocking || scriptDownloadBusy;
  const canUploadVo = scriptOk && !busyUpload && !rowBlocking;
  
  const uploadLabelTitle = !scriptOk
    ? `No ${scriptLabel} — add it in Production Hub`
    : busyUpload
      ? "Uploading…"
      : rowBlocking
        ? "Wait for the current action to finish"
        : "Upload voice-over (audio file)";

  const uploadIdleClasses = canUploadVo
    ? "cursor-pointer border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 hover:border-emerald-400 dark:hover:border-emerald-600 active:scale-95 shadow-sm"
    : "cursor-not-allowed border border-dashed border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-900/70 text-gray-500 dark:text-gray-400";

  const uploadBusyClasses =
    "pointer-events-none cursor-wait border border-emerald-300 dark:border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-200 shadow-inner";

  const textActionBase =
    "h-8 px-2.5 sm:h-9 sm:px-3 inline-flex items-center justify-center gap-1 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all duration-200 border shadow-sm disabled:opacity-40 disabled:cursor-not-allowed active:scale-95";
  const textActionDownload =
    `${textActionBase} border-gray-200/90 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-600`;
  const textActionAudio =
    `${textActionBase} border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/90 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 hover:border-emerald-300 dark:hover:border-emerald-700 hover:text-emerald-800 dark:hover:text-emerald-200`;
  const textActionDelete =
    `${textActionBase} border-red-200/70 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/25 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/40 hover:border-red-300 dark:hover:border-red-800 hover:text-red-700 dark:hover:text-red-300`;
  const textActionUpload =
    "h-8 px-2.5 sm:h-9 sm:px-3 inline-flex items-center justify-center gap-1 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all duration-200";
  const textActionContentFilled =
    `${textActionBase} border-violet-200/90 dark:border-violet-700/60 bg-violet-50/90 dark:bg-violet-950/30 text-violet-800 dark:text-violet-200 hover:bg-violet-100 dark:hover:bg-violet-900/40 hover:border-violet-300 dark:hover:border-violet-600 hover:text-violet-900 dark:hover:text-violet-100`;
  const textActionContentEmpty =
    `${textActionBase} border-dashed border-amber-300/90 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/25 text-amber-700 dark:text-amber-400 hover:bg-amber-100/90 dark:hover:bg-amber-950/40 hover:border-amber-400 dark:hover:border-amber-700 hover:text-amber-800 dark:hover:text-amber-300`;

  const scriptWordCount = scriptOk ? countWordsForChannel(task, scriptField) : 0;

  return (
    <>
      {scriptModalOpen && (
        <ScriptViewModal
          task={task}
          scriptField={scriptField}
          scriptLabel={scriptLabel}
          onClose={() => setScriptModalOpen(false)}
        />
      )}
      {deleteModalOpen && (
        <DeleteVoiceOverModal
          task={task}
          onClose={() => setDeleteModalOpen(false)}
          onConfirm={handleConfirmDeleteVoice}
          loading={busyDelete}
        />
      )}
      
      <div className="group flex flex-col gap-2.5 p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-800/80 bg-white/70 dark:bg-gray-900/40 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 hover:border-blue-400/60 dark:hover:border-blue-700/60 shadow-sm hover:shadow-md transition-all duration-300">
          {/* Media and Text Container */}
          <div className="flex items-start gap-2.5 sm:gap-4 min-w-0 w-full">
            <div className="flex-shrink-0 flex items-center justify-center w-5 h-5 rounded-md bg-gray-100 dark:bg-gray-800 text-[10px] font-black text-gray-500 mt-1 sm:mt-3.5">
              {index + 1}
            </div>
            {thumb ? (
              <a
                href={taskUrl || "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-shrink-0 w-16 h-10 sm:w-20 sm:h-12 rounded-lg sm:rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800 relative ring-1 ring-black/5 block group-hover:scale-105 transition-transform"
              >
                <img src={thumb} alt="" className="w-full h-full object-cover" loading="lazy" />
                <span className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                  <ExternalLink size={12} className="drop-shadow" />
                </span>
              </a>
            ) : (
              <div className="flex-shrink-0 w-16 h-10 sm:w-20 sm:h-12 rounded-lg sm:rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center border border-gray-200/60 dark:border-gray-700/60">
                <PlatformIcon platform={platform} size={18} />
              </div>
            )}
            
            <div className="min-w-0 flex-1 pt-0.5">
              <h3 className="text-xs sm:text-sm font-bold text-gray-800 dark:text-gray-100 leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2">
                {task.title}
              </h3>
              
              {/* Badges list */}
              <div className="mt-1 sm:mt-2 flex flex-wrap items-center gap-1">
                {task.customVideoId && (
                  <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 dark:border-blue-950/80 dark:bg-blue-950/40 px-2.5 py-1 text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-400 shadow-sm">
                    ID: {task.customVideoId}
                  </span>
                )}
                {(Array.isArray(task.contentFormat) ? task.contentFormat : [task.contentFormat])
                  .filter(Boolean)
                  .map((fmt) => {
                    const pillClass = FORMAT_PILL[fmt];
                    if (!pillClass) return null;
                    return (
                      <span
                        key={fmt}
                        className={`inline-flex items-center rounded-md sm:rounded-lg border px-1.5 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider shadow-sm ${pillClass}`}
                      >
                        {FORMAT_LABEL[fmt] || fmt}
                      </span>
                    );
                  })}
                {scriptOk && (
                  <span
                    className="inline-flex items-center px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-bold tabular-nums tracking-tight bg-violet-50/70 text-violet-700 border border-violet-200/70 dark:bg-violet-900/25 dark:text-violet-200 dark:border-violet-700/50 shadow-sm min-h-[22px] sm:min-h-[26px]"
                    title={`${scriptWordCount.toLocaleString()} words`}
                  >
                    {scriptWordCount}w
                  </span>
                )}
                {scriptOk && voOk && (
                  <span className="inline-flex items-center rounded-md sm:rounded-lg border border-indigo-200 bg-indigo-50 dark:border-indigo-950/60 dark:bg-indigo-950/40 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                    VO Ready
                  </span>
                )}
                
                {voOk && (
                  <span
                    className="min-w-0 max-w-[10rem] sm:max-w-[12rem] truncate rounded-md sm:rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-800/80 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-semibold text-gray-600 dark:text-gray-300"
                    title={[
                      task.voiceOverOriginalName || "Uploaded file",
                      voiceOverExpiryHint(task.voiceOverExpireAt),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  >
                    🎧 {task.voiceOverOriginalName || "Uploaded file"}
                    {voiceOverExpiryHint(task.voiceOverExpireAt) ? (
                      <span className="font-normal text-gray-400 dark:text-gray-500">
                        {" "}
                        · {voiceOverExpiryHint(task.voiceOverExpireAt)}
                      </span>
                    ) : null}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Actions Container — always full width below content so labeled buttons never overlap badges */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-gray-100 dark:border-gray-800/60 w-full sm:justify-end">

            <button
              type="button"
              disabled={rowBlocking}
              onClick={() => setScriptModalOpen(true)}
              className={scriptOk ? textActionContentFilled : textActionContentEmpty}
              title={
                scriptOk
                  ? scriptWordCount > 0
                    ? `View content (${scriptWordCount.toLocaleString()} words)`
                    : "View content"
                  : `No ${scriptLabel} for this task`
              }
              aria-label="View content"
            >
              <FileText size={12} />
              <span>Content</span>
            </button>

            {/* Custom inline stream play trigger */}
            {voOk && (
              <button
                type="button"
                onClick={() => onPlayToggle?.(task)}
                disabled={rowBlocking}
                className={`h-8 px-2.5 sm:h-9 sm:px-3 inline-flex items-center justify-center gap-1 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed ${
                  isPlayingThisTask
                    ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20 active:scale-95"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 active:scale-95"
                }`}
              >
                {audioLoading && isPlayingThisTask ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : isPlayingThisTask && audioPlaying ? (
                  <Pause size={12} />
                ) : (
                  <Play size={12} />
                )}
                <span>{isPlayingThisTask && audioPlaying ? "Playing" : "Listen"}</span>
              </button>
            )}

            {/* Script download button — separate from Script edit/view action */}
            <button
              type="button"
              disabled={scriptActionsLocked}
              onClick={handleDownloadScriptTxt}
              className={textActionDownload}
              title="Download script as .txt"
              aria-label="Download script as .txt"
            >
              {scriptDownloadBusy ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Download size={12} />
              )}
              <span>.txt</span>
            </button>

            {/* Audio Upload element wrapper */}
            <label
              className={`${textActionUpload} ${
                busyUpload ? uploadBusyClasses : uploadIdleClasses
              }`}
              title={uploadLabelTitle}
            >
              {busyUpload ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
              <span>{busyUpload ? "Uploading" : "Upload"}</span>
              <input
                type="file"
                accept={VOICE_OVER_ACCEPT}
                className="sr-only"
                disabled={!canUploadVo || busyUpload}
                onChange={handleVoiceFileChange}
                aria-label={uploadLabelTitle}
              />
            </label>

            {/* Optional Audio Actions (Download, Delete) */}
            {voOk && (
              <>
                <button
                  type="button"
                  disabled={rowBlocking}
                  onClick={() => onVoiceOverDownload?.(task)}
                  className={textActionAudio}
                  title="Download voice-over audio file"
                  aria-label="Download voice-over"
                >
                  {busyVoDownload ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <FileAudio size={12} />
                  )}
                  <span>Voice-over</span>
                </button>
                
                <button
                  type="button"
                  disabled={rowBlocking}
                  onClick={() => setDeleteModalOpen(true)}
                  className={textActionDelete}
                  title="Remove voice-over"
                  aria-label="Remove voice-over"
                >
                  <Trash2 size={12} />
                  <span>Remove</span>
                </button>
              </>
            )}
          </div>
        {busyUpload && (
          <div className="w-full mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-800/60">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-pulse">
                <Loader2 size={12} className="animate-spin" /> Uploading voice-over...
              </span>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {uploadProgress}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-gray-100 dark:bg-gray-800/80 rounded-full overflow-hidden shadow-inner">
              <div 
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-150 ease-out"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function DateSection({
  dateKey,
  tasks,
  scriptField = "script",
  scriptLabel = "Tamil Thuli Script",
  defaultOpen,
  onReload,
  uploadingTaskId,
  setUploadingTaskId,
  deletingTaskId,
  setDeletingTaskId,
  voiceOverDownloadingIds,
  onVoiceOverDownload,
  playingTaskId,
  audioPlaying,
  audioLoading,
  onPlayToggle,
  uploadProgress,
  setUploadProgress,
  categories = [],
  onCategoriesUpdated,
  voiceOverApi = null,
  hideAnalyze = false,
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl sm:rounded-2xl border border-gray-200/80 dark:border-gray-800/80 bg-white/40 dark:bg-gray-900/20 overflow-hidden shadow-sm hover:shadow transition-shadow duration-300">
      <div className="w-full flex items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-3 bg-gray-50/90 dark:bg-gray-900/60 hover:bg-gray-100 dark:hover:bg-gray-955 transition-colors">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 text-left"
        >
          <span className="text-gray-400">{open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</span>
          <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white truncate">{formatDateLabel(dateKey)}</span>
          <span className="inline-flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-gray-200/80 dark:bg-gray-850 text-[9px] sm:text-[10px] font-bold text-gray-600 dark:text-gray-400">
            {tasks.length}
          </span>
        </button>
        {!hideAnalyze && (
          <AnalyzeButton
            tasks={tasks}
            categories={categories}
            onCategoriesUpdated={onCategoriesUpdated}
            dateLabel={`${formatDateLabel(dateKey)} · ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
          />
        )}
      </div>
      {open && (
        <div className="p-2 sm:p-4 space-y-2 sm:space-y-3 border-t border-gray-100 dark:border-gray-800/80 bg-gray-50/30 dark:bg-gray-950/10">
          {tasks.map((t, idx) => (
            <VoiceOverTaskRow
              key={t._id}
              task={t}
              index={idx}
              dateKey={dateKey}
              scriptField={scriptField}
              scriptLabel={scriptLabel}
              onReload={onReload}
              uploadingTaskId={uploadingTaskId}
              setUploadingTaskId={setUploadingTaskId}
              deletingTaskId={deletingTaskId}
              setDeletingTaskId={setDeletingTaskId}
              voiceOverDownloadingIds={voiceOverDownloadingIds}
              onVoiceOverDownload={onVoiceOverDownload}
              playingTaskId={playingTaskId}
              audioPlaying={audioPlaying}
              audioLoading={audioLoading}
              onPlayToggle={onPlayToggle}
              uploadProgress={uploadProgress}
              setUploadProgress={setUploadProgress}
              voiceOverApi={voiceOverApi}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PublicVoiceOverShell({ title, children }) {
  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-gray-900">
      <div className="flex flex-1 flex-col min-w-0 min-h-0">
        <header className="flex-shrink-0 border-b border-gray-200 dark:border-gray-800 bg-white/90 dark:bg-gray-950/90 backdrop-blur px-4 py-3">
          <div className="flex items-center gap-2.5 max-w-[1600px] mx-auto">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/40">
              <Mic size={18} />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white truncate">
                {title}
              </h1>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Public voice-over workspace
              </p>
            </div>
          </div>
        </header>
        <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
          {children}
        </div>
      </div>
    </div>
  );
}

export default function VoiceOver({ publicAccess = false }) {
  const [searchParams] = useSearchParams();
  const publicChannelParam =
    searchParams.get("Channel") || searchParams.get("channel") || "";
  const publicAlias = publicAccess ? resolvePublicChannelAlias(publicChannelParam) : null;
  const publicChannelKey = publicAlias?.key || "";
  const endpoints = useMemo(
    () => buildVoiceOverEndpoints(publicAccess, publicChannelKey),
    [publicAccess, publicChannelKey]
  );

  const [scheduleTasks, setScheduleTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadingTaskId, setUploadingTaskId] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [deletingTaskId, setDeletingTaskId] = useState(null);
  const [voiceOverDownloadingIds, setVoiceOverDownloadingIds] = useState(() => new Set());
  const { categories: plannerCategories, refresh: refreshPlannerCategories } =
    usePlannerCategories(!publicAccess);

  // Search & Filter State
  const [pageTab, setPageTab] = useState("scripts");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [filterDate, setFilterDate] = useState("");
  const [channelFilter, setChannelFilter] = useState("");
  const [publishChannels, setPublishChannels] = useState([]);
  const [publicMeta, setPublicMeta] = useState(null);
  const [publicMetaError, setPublicMetaError] = useState("");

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

  const handleVoiceOverDownload = useCallback(async (task) => {
    const rawId = task?._id;
    if (rawId == null || rawId === "") return;
    const idKey = String(rawId);
    setVoiceOverDownloadingIds((prev) => new Set(prev).add(idKey));
    try {
      await downloadVoiceOverFile(task, {
        client: endpoints.client,
        path: endpoints.voiceOverPath(task._id),
      });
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
  }, [endpoints]);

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
      const res = await endpoints.client.get(endpoints.voiceOverPath(task._id), {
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
  }, [playingTaskId, audioUrl, audioPlaying, endpoints]);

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

  const loadPublishChannels = useCallback(async () => {
    if (publicAccess) {
      if (!publicAlias) {
        setPublicMeta(null);
        setPublicMetaError(
          "Add ?Channel=TamilThuli, ?Channel=TTMedia, or ?Channel=TTBharat to the URL."
        );
        setChannelFilter("");
        return;
      }
      try {
        setPublicMetaError("");
        const { data } = await endpoints.client.get(endpoints.metaUrl);
        setPublicMeta(data || null);
        setChannelFilter(publicChannelKey);
        setPublishChannels([]);
      } catch (err) {
        setPublicMeta(null);
        setChannelFilter(publicChannelKey);
        setPublicMetaError(
          err?.response?.data?.message || "Failed to resolve public channel"
        );
      }
      return;
    }

    try {
      const { data } = await api.get("/channels");
      const list = Array.isArray(data) ? data : [];
      setPublishChannels(list);
      const options = publishChannelOptionsFromChannels(list);
      setChannelFilter((prev) => pickDefaultChannelId(options, prev));
    } catch {
      setPublishChannels([]);
      setChannelFilter("");
    }
  }, [publicAccess, publicAlias, publicChannelKey, endpoints]);

  const load = useCallback(async () => {
    if (publicAccess && !publicAlias) {
      setScheduleTasks([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await endpoints.client.get(endpoints.tasksUrl);
      setScheduleTasks(data || []);
    } catch {
      toast.error("Failed to load tasks");
      setScheduleTasks([]);
    } finally {
      setLoading(false);
    }
  }, [endpoints, publicAccess, publicAlias]);

  const handleRefresh = useCallback(() => {
    load();
    loadPublishChannels();
  }, [load, loadPublishChannels]);

  useEffect(() => {
    load();
    loadPublishChannels();
    return () => {
      // Clean up playing audio URL on unmount
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [load, loadPublishChannels]);

  // Public links are opened daily — refetch when the page is restored from bfcache.
  useEffect(() => {
    if (!publicAccess) return undefined;

    const onPageShow = (e) => {
      if (!e.persisted) return;
      load();
      loadPublishChannels();
    };

    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [publicAccess, load, loadPublishChannels]);

  const channelOptions = useMemo(() => {
    if (publicAccess) {
      if (!publicMeta && !publicAlias) return [];
      return [
        {
          value: publicChannelKey || publicAlias?.key || "",
          label: publicMeta?.displayName || publicAlias?.displayName || "Channel",
          scriptField: publicMeta?.scriptField || "script",
          scriptLabel: publicMeta?.scriptLabel || "Tamil Thuli Script",
          language: DEFAULT_VOICE_OVER_LANGUAGE,
        },
      ];
    }
    return publishChannelOptionsFromChannels(publishChannels);
  }, [publicAccess, publicMeta, publicAlias, publicChannelKey, publishChannels]);

  const selectedChannel = useMemo(() => {
    if (publicAccess) return channelOptions[0] || null;
    return channelOptionById(channelOptions, channelFilter) || channelOptions[0] || null;
  }, [publicAccess, channelOptions, channelFilter]);

  const selectedScriptField = selectedChannel?.scriptField || "script";
  const selectedScriptLabel = selectedChannel?.scriptLabel || "Tamil Thuli Script";

  const channelScopedTasks = useMemo(() => {
    if (publicAccess) {
      // Public API already filters by channel.
      return scheduleTasks || [];
    }
    return (scheduleTasks || []).filter((t) =>
      taskMatchesChannel(t, selectedChannel?.value || channelFilter)
    );
  }, [publicAccess, scheduleTasks, selectedChannel, channelFilter]);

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

  // Computed: KPI metrics (scoped by channel, then date if selected)
  const metrics = useMemo(() => {
    let list = channelScopedTasks;
    if (filterDate) {
      list = list.filter((t) => toDateKey(t.scheduledDate) === filterDate);
    }
    const total = list.length;
    const awaitingVo = list.filter((t) => !hasVoiceOver(t)).length;
    const voCompleted = list.filter((t) => hasVoiceOver(t)).length;
    return { total, awaitingVo, voCompleted };
  }, [channelScopedTasks, filterDate]);

  // Computed: Filtered Tasks
  const filteredTasks = useMemo(() => {
    return channelScopedTasks.filter((t) => {
      if (filterDate) {
        const taskDate = toDateKey(t.scheduledDate);
        if (taskDate !== filterDate) return false;
      }

      const q = searchQuery.toLowerCase().trim();
      const matchSearch = !q || 
        String(t.title || "").toLowerCase().includes(q) ||
        String(t.notes || "").toLowerCase().includes(q);

      if (!matchSearch) return false;

      const voOk = hasVoiceOver(t);

      if (statusFilter === "no-vo") return !voOk;
      if (statusFilter === "vo-ready") return voOk;

      return true;
    });
  }, [channelScopedTasks, searchQuery, statusFilter, filterDate]);

  // Computed: Group tasks by scheduled date
  const dateGroups = useMemo(() => {
    const list = filteredTasks.filter((t) => t.scheduledDate && toDateKey(t.scheduledDate));
    const map = {};
    list.forEach((t) => {
      const key = toDateKey(t.scheduledDate);
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    Object.values(map).forEach((arr) => {
      arr.sort((a, b) => sortVoiceOverTasksForDisplay(a, b, selectedScriptField));
    });
    const keys = Object.keys(map).sort((a, b) => a.localeCompare(b));
    return keys.map((key) => ({ key, tasks: map[key] }));
  }, [filteredTasks, selectedScriptField]);

  const todayKey = toDateKey(new Date());

  const scheduledScriptsExtract = useMemo(
    () => buildScheduledScriptsExtract(channelScopedTasks, selectedScriptField),
    [channelScopedTasks, selectedScriptField]
  );

  // Find active playing task details
  const activePlayingTask = useMemo(() => {
    return scheduleTasks.find((t) => String(t._id) === playingTaskId);
  }, [scheduleTasks, playingTaskId]);

  function formatTime(sec) {
    if (Number.isNaN(sec) || sec === Infinity) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  const pageTitle = publicAccess
    ? `Voice-over · ${publicAlias?.displayName || publicChannelParam || "Channel"}`
    : "Voice-over Console";

  const mainContent = (
      <div className="h-full w-full overflow-hidden flex flex-col relative">
        <div className={`flex flex-col h-full min-h-0 overflow-hidden w-full max-w-[1600px] mx-auto custom-scrollbar px-3 sm:px-4 pt-2 ${activePlayingTask ? "pb-28" : "pb-4"} gap-1.5`}>

        {publicAccess && publicMetaError ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-20 rounded-2xl border-2 border-dashed border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 text-amber-800 dark:text-amber-200">
            <Mic size={36} className="mb-3 opacity-40" />
            <p className="text-sm font-bold">Channel required</p>
            <p className="text-xs mt-1 max-w-md px-4">{publicMetaError}</p>
          </div>
        ) : (
          <>
        <PageTabBar
          tabs={PAGE_TABS}
          activeTab={pageTab}
          onChange={setPageTab}
          ariaLabel="Voice-over views"
          tabCounts={{ scripts: scheduledScriptsExtract.count }}
          alwaysShowBadgeFor={["scripts"]}
        />

        {pageTab === "scripts" ? (
          <ScriptsExtractPanel
            text={scheduledScriptsExtract.text}
            count={scheduledScriptsExtract.count}
            channelId={selectedChannel?.value || channelFilter}
            channelOptions={channelOptions}
            onChannelChange={setChannelFilter}
            onRefresh={handleRefresh}
            loading={loading}
            showChannelFilter={!publicAccess}
            lockedChannelLabel={
              publicAccess
                ? publicMeta?.displayName || publicAlias?.displayName || ""
                : ""
            }
          />
        ) : (
          <>
        {/* Search and Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 sm:p-4 bg-white/70 dark:bg-gray-900/60 backdrop-blur border border-gray-200/80 dark:border-gray-800/80 rounded-xl sm:rounded-2xl">
          <div className="flex items-center gap-2 w-full sm:flex-1">
            <div className="relative flex-1">
              <Search className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks by title..."
                className="w-full pl-8 sm:pl-10 pr-8 py-1.5 sm:py-2 border border-gray-200 dark:border-gray-800 rounded-lg sm:rounded-xl bg-white dark:bg-gray-955 text-xs sm:text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all text-gray-900 dark:text-white"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="relative shrink-0 flex items-center">
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="pl-2.5 pr-8 py-1.5 sm:py-2 border border-gray-200 dark:border-gray-800 rounded-lg sm:rounded-xl bg-white dark:bg-gray-955 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all text-gray-900 dark:text-white cursor-pointer"
              />
              {filterDate && (
                <button
                  type="button"
                  onClick={() => setFilterDate("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  title="Clear date filter"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {!publicAccess && (
            <div className="relative shrink-0 flex items-center min-w-[9rem] max-w-[14rem]">
              <label htmlFor="vo-channel-filter" className="sr-only">
                Channel
              </label>
              <select
                id="vo-channel-filter"
                value={selectedChannel?.value || ""}
                onChange={(e) => setChannelFilter(e.target.value)}
                disabled={channelOptions.length === 0}
                className="w-full pl-2.5 pr-8 py-1.5 sm:py-2 border border-gray-200 dark:border-gray-800 rounded-lg sm:rounded-xl bg-white dark:bg-gray-955 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all text-gray-900 dark:text-white appearance-none cursor-pointer disabled:opacity-50"
                title="Filter by publish channel"
              >
                {(channelOptions.length > 0
                  ? channelOptions
                  : [{ value: "", label: "No channels" }]
                ).map((ch) => (
                  <option key={ch.value || "none"} value={ch.value}>
                    {ch.label}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500 dark:text-gray-400">
                <ChevronDown size={14} />
              </div>
            </div>
            )}
            {publicAccess && (
              <div className="shrink-0 px-2.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/30 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                {publicMeta?.displayName || publicAlias?.displayName || "Channel"}
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-1 sm:gap-1.5 w-full sm:w-auto pb-1 sm:pb-0">
            <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 mr-1 shrink-0 hidden sm:inline-block">Filter:</span>
            
            {/* Mobile View: Dropdown Select */}
            <div className="block sm:hidden flex-1 relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full pl-3 pr-8 py-2 border border-gray-200 dark:border-gray-800 rounded-lg bg-white dark:bg-gray-950 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all text-gray-900 dark:text-white appearance-none cursor-pointer"
              >
                {SCHEDULE_FILTERS(metrics).map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 dark:text-gray-400">
                <ChevronDown size={14} />
              </div>
            </div>

            {/* Desktop View: Button Group */}
            <div className="hidden sm:flex items-center gap-1 sm:gap-1.5">
              {SCHEDULE_FILTERS(metrics).map((f) => (
                <button
                  key={f.value}
                  onClick={() => setStatusFilter(f.value)}
                  className={`px-2 py-1 sm:px-3 sm:py-1.5 rounded-md sm:rounded-lg text-[11px] sm:text-xs font-bold transition-all shrink-0 active:scale-95 ${
                    statusFilter === f.value
                      ? "bg-blue-600 text-white shadow-sm shadow-blue-500/25"
                      : "bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            
            <div className="h-5 w-px bg-gray-200 dark:bg-gray-800 mx-0.5 sm:mx-1 shrink-0" />

            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-md sm:rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50 shrink-0"
              title="Refresh schedule"
            >
              <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Content list block */}
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 py-24 text-gray-500 dark:text-gray-400">
            <Loader2 size={28} className="animate-spin text-emerald-500" />
            <p className="text-sm">Loading tasks…</p>
          </div>
        ) : dateGroups.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-20 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-800 bg-white/40 dark:bg-gray-900/20 text-gray-500 dark:text-gray-400">
            <Mic size={36} className="mb-3 opacity-30 text-gray-400" />
            <p className="text-sm font-bold text-gray-700 dark:text-gray-300">No matching scheduled tasks</p>
            <p className="text-xs mt-1 max-w-sm px-4">
              {searchQuery || statusFilter !== "all" || filterDate || (scheduleTasks.length > 0 && channelScopedTasks.length === 0)
                ? "Try resetting your search, status, date, or channel filter. Tasks need the selected publish channel."
                : "Schedule content with a date in the Production Hub to see it here."}
            </p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
            {dateGroups.map((g) => (
              <DateSection
                key={g.key}
                dateKey={g.key}
                tasks={g.tasks}
                scriptField={selectedScriptField}
                scriptLabel={selectedScriptLabel}
                defaultOpen={g.key === todayKey || g.key < todayKey}
                onReload={load}
                uploadingTaskId={uploadingTaskId}
                setUploadingTaskId={setUploadingTaskId}
                deletingTaskId={deletingTaskId}
                setDeletingTaskId={setDeletingTaskId}
                voiceOverDownloadingIds={voiceOverDownloadingIds}
                onVoiceOverDownload={handleVoiceOverDownload}
                playingTaskId={playingTaskId}
                audioPlaying={audioPlaying}
                audioLoading={audioLoading}
                onPlayToggle={handleTogglePlay}
                uploadProgress={uploadProgress}
                setUploadProgress={setUploadProgress}
                categories={plannerCategories}
                onCategoriesUpdated={refreshPlannerCategories}
                voiceOverApi={endpoints}
                hideAnalyze={publicAccess}
              />
            ))}
          </div>
        )}
          </>
        )}
          </>
        )}
      </div>

      {/* Hidden audio engine */}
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
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-900 transition-colors"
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
                onClick={() => handleVoiceOverDownload(activePlayingTask)}
                className="p-2 rounded-xl border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-55 dark:hover:bg-gray-900 transition-colors active:scale-95"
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
      </div>
  );

  if (publicAccess) {
    return (
      <PublicVoiceOverShell title={pageTitle}>
        {mainContent}
      </PublicVoiceOverShell>
    );
  }

  return (
    <AdminLayout
      title="Voice-over Console"
      titleInfo="A high-performance workspace for recording, streaming, and managing Voice-over assets."
      icon={Mic}
      contentFit={true}
      noPadding={true}
    >
      {mainContent}
    </AdminLayout>
  );
}
