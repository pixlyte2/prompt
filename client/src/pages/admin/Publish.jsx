import { useState, useEffect, useCallback, useMemo } from "react";
import { toast } from "react-hot-toast";
import {
  Send,
  Plus,
  RefreshCw,
  Search,
  X,
  CheckCircle2,
  PlayCircle,
  Loader2,
  Trash2,
  Image,
  LayoutDashboard,
  ExternalLink,
  User,
  Tag,
  Pencil,
  Eye,
  Filter,
  Calendar,
  Clock,
  ChevronRight,
  Circle,
} from "lucide-react";
import AdminLayout from "../../layout/AdminLayout";
import ConfirmModal from "../../components/ConfirmModal";
import api from "../../services/api";
import { hasRole, getUser } from "../../utils/api";
import {
  getAssigneePillClass,
  assigneeCapsuleLabel,
} from "../../utils/videoTaskAssignees";

const RELATIVE_AGE_TICK_MS = 30_000;
const ASSIGNEE_PILL =
  "inline-flex items-center justify-center shrink-0 max-w-[7rem] truncate px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] md:text-[11px] font-bold uppercase tracking-wide border border-transparent shadow-sm min-h-[22px] sm:min-h-[26px]";
const CREATED_PILL =
  "inline-flex items-center gap-1 shrink-0 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-semibold tabular-nums bg-gray-100 text-gray-600 dark:bg-gray-700/80 dark:text-gray-300 border border-transparent shadow-sm min-h-[22px] sm:min-h-[26px]";

const TITLE_SNIPPET_LEN = 90;

function FilterSegment({ options, value, onChange, variant = "default" }) {
  const activeVariants = {
    default: "bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm",
    success: "bg-white dark:bg-gray-700 text-emerald-600 dark:text-emerald-400 shadow-sm",
  };

  return (
    <div className="inline-flex rounded-xl p-1 bg-gray-100/80 dark:bg-gray-800/80 backdrop-blur-md border border-gray-200/50 dark:border-gray-700/50">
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
            <span
              className={`ml-1 text-[9px] px-1 py-0.5 rounded-md tabular-nums ${
                value === option.value
                  ? variant === "success"
                    ? "bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                    : "bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300"
                  : "bg-gray-200 dark:bg-gray-600 text-gray-500 dark:text-gray-400"
              }`}
            >
              {option.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function FilterLabel({ icon: Icon, children }) {
  return (
    <div className="flex items-center gap-1.5 px-1 sm:px-1.5 text-[11px] sm:text-xs font-bold tracking-tight text-gray-700 dark:text-gray-300 flex-shrink-0">
      {Icon && (
        <Icon
          size={12}
          className="text-blue-500 dark:text-blue-400 drop-shadow-sm sm:w-3.5 sm:h-3.5 w-3 h-3"
        />
      )}
      <span className="bg-clip-text text-transparent bg-gradient-to-r from-gray-700 to-gray-500 dark:from-gray-100 dark:to-gray-400 whitespace-nowrap">
        {children}
      </span>
    </div>
  );
}

function SearchInput({ value, onChange, placeholder, onClear, className = "" }) {
  return (
    <div className={`relative flex-1 min-w-[140px] max-w-[220px] group ${className}`}>
      <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
        <Search
          size={14}
          className="text-gray-400 group-focus-within:text-blue-500 transition-colors duration-300"
        />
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

function formatWhenLong(d) {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** YYYY-MM-DD local key — same as Production Hub */
function toDateKey(d) {
  if (!d || d === "null" || d === "undefined") return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function formatDateLabel(key) {
  if (!key || key === "no-date") return "No date";
  const d = new Date(`${key}T00:00:00`);
  const today = new Date();
  const todayKey = toDateKey(today);
  const tmrw = new Date(today);
  tmrw.setDate(tmrw.getDate() + 1);
  const tmrwKey = toDateKey(tmrw);
  const yest = new Date(today);
  yest.setDate(yest.getDate() - 1);
  const yestKey = toDateKey(yest);
  const label = d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
  if (key === todayKey) return `Today — ${label}`;
  if (key === tmrwKey) return `Tomorrow — ${label}`;
  if (key === yestKey) return `Yesterday — ${label}`;
  return label;
}

/** Completed bucket date: completedAt → updatedAt → no-date (PH-style fallback). */
function completedDateKey(task) {
  const fromCompleted = toDateKey(task?.completedAt);
  if (fromCompleted) return fromCompleted;
  const fromUpdated = toDateKey(task?.updatedAt);
  if (fromUpdated) return fromUpdated;
  return "no-date";
}

/** Compact relative age from a timestamp (e.g. "just now", "30m ago", "2h ago"). */
function formatRelativeAge(d, nowMs = Date.now()) {
  const t = new Date(d).getTime();
  if (Number.isNaN(t)) return "—";
  const sec = Math.max(0, Math.floor((nowMs - t) / 1000));
  if (sec < 60) return "just now";
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  if (sec < 86400 * 7) return `${Math.floor(sec / 86400)}d ago`;
  return formatWhenLong(d);
}

function assigneeLabel(task) {
  if (task.assignedTo && typeof task.assignedTo === "object") {
    return task.assignedTo.name || task.assignedTo.email || "Publisher";
  }
  return task.assignedToName || "Publisher";
}

/** Key for PH-style pill color (id preferred, else name). */
function assigneePillKey(task) {
  if (task.assignedTo && typeof task.assignedTo === "object") {
    return (
      task.assignedTo._id ||
      task.assignedTo.id ||
      task.assignedTo.email ||
      task.assignedTo.name ||
      ""
    );
  }
  return task.assignedToName || task.assignedTo || "";
}

function assigneeIdOf(task) {
  if (!task?.assignedTo) return null;
  if (typeof task.assignedTo === "object") return String(task.assignedTo._id || task.assignedTo.id || "");
  return String(task.assignedTo);
}

function truncateText(text, maxLen = TITLE_SNIPPET_LEN) {
  const s = String(text || "").trim();
  if (!s) return "";
  if (s.length <= maxLen) return s;
  return `${s.slice(0, maxLen - 1).trimEnd()}…`;
}

function parseTags(tags) {
  return String(tags || "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

/** Row ID pill — mirrors Production Hub customVideoId / poster P-xxxx */
function typeMeta(task) {
  if (task.taskType === "poster") {
    return {
      label: `P-${task.posterId ?? "—"}`,
      full: `Poster P-${task.posterId ?? "—"}`,
      className:
        "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200 dark:border-amber-700/60",
      Icon: Image,
    };
  }
  const vid = task.videoTask?.customVideoId;
  return {
    label: vid != null ? `ID: ${vid}` : "PH",
    full: vid != null ? `Production Hub #${vid}` : "Production Hub",
    className:
      "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-700/60",
    Icon: LayoutDashboard,
  };
}

/** List title: PH task title, or poster label — never YouTube title for PH rows */
function rowTitle(task) {
  if (task.taskType === "poster") {
    return truncateText(task.youtubeTitle || task.title) || "Poster";
  }
  return truncateText(task.videoTask?.title) || "Untitled Production Hub task";
}

function canEditMetadata(task, { canManage, user }) {
  if (!task) return false;
  if (canManage) return true;
  if (task.status !== "in_progress") return false;
  const uid = String(user?._id || user?.id || "");
  return Boolean(uid && assigneeIdOf(task) === uid);
}

/* ─── Add / Edit Publish Modal (Production Hub ContentModal conventions) ─── */
function PublishFormModal({ open, onClose, onSaved, editTask }) {
  const isEdit = !!editTask;
  const [taskType, setTaskType] = useState("production_hub");
  const [videoTaskId, setVideoTaskId] = useState("");
  const [eligible, setEligible] = useState([]);
  const [youtubeTitle, setYoutubeTitle] = useState("");
  const [youtubeDescription, setYoutubeDescription] = useState("");
  const [youtubeTags, setYoutubeTags] = useState("");
  const [suggested, setSuggested] = useState(null);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!open || isEdit) return;
    let cancelled = false;
    setLoadingMeta(true);
    (async () => {
      try {
        const [eligRes, sugRes] = await Promise.all([
          api.get("/publish-tasks/eligible-video-tasks"),
          api.get("/publish-tasks/suggested-assignee"),
        ]);
        if (cancelled) return;
        setEligible(Array.isArray(eligRes.data) ? eligRes.data : []);
        setSuggested(sugRes.data || null);
      } catch (err) {
        if (!cancelled) {
          toast.error(err.response?.data?.message || "Failed to load form data");
        }
      } finally {
        if (!cancelled) setLoadingMeta(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, isEdit]);

  // YouTube title/description/tags stay blank on create — never copy Production Hub title/script.
  const selectedVideoTask = useMemo(() => {
    if (isEdit || taskType !== "production_hub" || !videoTaskId) return null;
    return eligible.find((t) => String(t._id) === String(videoTaskId)) || null;
  }, [isEdit, taskType, videoTaskId, eligible]);

  if (open && !initialized) {
    setError(null);
    if (editTask) {
      setTaskType(editTask.taskType || "production_hub");
      setVideoTaskId(editTask.videoTaskId ? String(editTask.videoTaskId) : "");
      // Dedicated YouTube fields only; legacy `title` may exist on older publish docs
      setYoutubeTitle(editTask.youtubeTitle || editTask.title || "");
      setYoutubeDescription(
        editTask.youtubeDescription ?? editTask.description ?? ""
      );
      setYoutubeTags(editTask.youtubeTags ?? editTask.tags ?? "");
      setSuggested(null);
      setEligible([]);
      setLoadingMeta(false);
    } else {
      setTaskType("production_hub");
      setVideoTaskId("");
      setYoutubeTitle("");
      setYoutubeDescription("");
      setYoutubeTags("");
      setSuggested(null);
      setEligible([]);
    }
    setInitialized(true);
  }

  if (!open && initialized) {
    setInitialized(false);
  }

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!youtubeTitle.trim()) {
      setError("YouTube title is required");
      return;
    }
    if (!isEdit && taskType === "production_hub" && !videoTaskId) {
      setError("Select a Production Hub task");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (isEdit) {
        await api.put(`/publish-tasks/${editTask._id}`, {
          youtubeTitle: youtubeTitle.trim(),
          youtubeDescription,
          youtubeTags,
        });
        toast.success("Publish task updated");
      } else {
        const payload = {
          taskType,
          youtubeTitle: youtubeTitle.trim(),
          youtubeDescription,
          youtubeTags,
        };
        if (taskType === "production_hub") payload.videoTaskId = videoTaskId;
        // Omit assignedTo so the server applies round-robin at create time
        // (avoids pinning a stale preview pick from when the modal opened).
        const { data } = await api.post("/publish-tasks", payload);
        toast.success(
          data.taskType === "poster"
            ? `Poster task created (P-${data.posterId})`
            : "Publish task created"
        );
      }
      onClose();
      void onSaved?.();
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (isEdit ? "Failed to update task" : "Failed to create task");
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="publish-form-title"
        className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id="publish-form-title" className="text-sm font-bold text-gray-900 dark:text-white">
              {isEdit ? "Edit Publish Task" : "Add Publish Task"}
            </h3>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
              {isEdit
                ? "Update YouTube title, description, and tags"
                : "Production Hub or Poster · round-robin assignee distribution"}
            </p>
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

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
          <div className="px-5 py-4 space-y-3 overflow-y-auto custom-scrollbar flex-1 min-h-0">
            {loadingMeta && !isEdit ? (
              <div className="flex items-center justify-center py-10 gap-2 text-sm text-gray-500 dark:text-gray-400">
                <Loader2 size={16} className="animate-spin" /> Loading…
              </div>
            ) : (
              <>
                {!isEdit && (
                  <div>
                    <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                      Task type
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setTaskType("production_hub")}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left text-xs font-semibold transition-all ${
                          taskType === "production_hub"
                            ? "border-blue-400 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-600 shadow-sm"
                            : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50"
                        }`}
                      >
                        <LayoutDashboard size={14} />
                        Production Hub
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaskType("poster")}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left text-xs font-semibold transition-all ${
                          taskType === "poster"
                            ? "border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-600 shadow-sm"
                            : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50"
                        }`}
                      >
                        <Image size={14} />
                        Poster
                      </button>
                    </div>
                  </div>
                )}

                {isEdit ? (
                  <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-800/50 px-3 py-2.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Source
                    </p>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white mt-0.5">
                      {typeMeta(editTask).full}
                    </p>
                    {editTask.taskType === "production_hub" && editTask.videoTask?.title && (
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                        {editTask.videoTask.title}
                      </p>
                    )}
                  </div>
                ) : taskType === "production_hub" ? (
                  <div>
                    <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">
                      Production Hub task
                    </label>
                    <select
                      value={videoTaskId}
                      onChange={(e) => setVideoTaskId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                      required
                    >
                      <option value="">Select open task…</option>
                      {eligible.map((t) => (
                        <option key={t._id} value={t._id}>
                          {t.customVideoId != null ? `#${t.customVideoId} · ` : ""}
                          {t.title}
                          {t.scheduledDate
                            ? ` · ${new Date(t.scheduledDate).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                              })}`
                            : " · Backlog"}
                        </option>
                      ))}
                    </select>
                    {eligible.length === 0 && (
                      <p className="mt-1 text-[11px] text-gray-400 dark:text-gray-500">
                        No eligible open Production Hub tasks (or all are already assigned to publish).
                      </p>
                    )}
                    {selectedVideoTask && (
                      <p className="mt-1.5 text-[11px] text-gray-500 dark:text-gray-400 truncate">
                        Production Hub title:{" "}
                        <span className="font-medium text-gray-700 dark:text-gray-300">
                          {selectedVideoTask.title || "Untitled"}
                        </span>
                        <span className="text-gray-400 dark:text-gray-500">
                          {" "}
                          (separate from YouTube title below)
                        </span>
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-lg border border-amber-200/70 dark:border-amber-800/50 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Poster ID
                    </p>
                    <p className="text-sm font-bold text-gray-900 dark:text-white mt-0.5">
                      Auto-generated on save (e.g. P-1001)
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">
                    YouTube title
                  </label>
                  <input
                    type="text"
                    value={youtubeTitle}
                    onChange={(e) => setYoutubeTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    placeholder="YouTube publish title (not the Production Hub title)"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">
                    YouTube description
                  </label>
                  <textarea
                    value={youtubeDescription}
                    onChange={(e) => setYoutubeDescription(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 min-h-[100px] resize-y"
                    placeholder="YouTube description (not Production Hub script)"
                    rows={4}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">
                    YouTube tags
                  </label>
                  <input
                    type="text"
                    value={youtubeTags}
                    onChange={(e) => setYoutubeTags(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    placeholder="Comma-separated YouTube tags"
                  />
                </div>

                {!isEdit && (
                  <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-800/40 px-3 py-2.5 flex items-start gap-2">
                    <User size={14} className="mt-0.5 text-blue-500 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400">
                        Assignee (round-robin)
                      </p>
                      <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                        {suggested?.name || suggested?.email || "No active publisher"}
                      </p>
                      <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-0.5">
                        Preview of the next publisher in rotation. Final assignment is chosen on create.
                      </p>
                    </div>
                  </div>
                )}

                {error && (
                  <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/40 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="px-5 py-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-800/50 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-200/80 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || (!isEdit && (loadingMeta || !suggested))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-lg shadow-blue-500/20 disabled:opacity-50 transition-all"
            >
              {saving ? (
                <Loader2 size={12} className="animate-spin" />
              ) : isEdit ? (
                <Pencil size={12} />
              ) : (
                <Plus size={12} />
              )}
              {isEdit ? "Update Task" : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── View / Detail Modal — publish fields + Edit / Complete ─── */
function PublishPreviewModal({
  task,
  onClose,
  onEdit,
  canEdit,
  canManage,
  onComplete,
  onReopen,
  completingId,
}) {
  if (!task) return null;
  const meta = typeMeta(task);
  const TypeIcon = meta.Icon;
  const isDone = task.status === "completed";
  const tags = parseTags(task.youtubeTags ?? task.tags);
  const sourceUrl = task.videoTask?.url;
  const busy = completingId === task._id;

  return (
    <div className="fixed inset-0 z-[96] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-labelledby="publish-preview-title"
        className="relative w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800">
          <div className="min-w-0">
            <h3
              id="publish-preview-title"
              className="text-sm font-bold text-gray-900 dark:text-white leading-snug"
            >
              Publish details
            </h3>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{meta.full}</p>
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
          <section>
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black shadow-sm ${meta.className}`}
              >
                <TypeIcon size={10} />
                {meta.full}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                  isDone
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50"
                    : "bg-blue-50 text-blue-700 border-blue-200/70 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/50"
                }`}
              >
                {isDone ? <CheckCircle2 size={10} /> : <PlayCircle size={10} />}
                {isDone ? "Completed" : "In Progress"}
              </span>
            </div>
            <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
              YouTube title
            </h4>
            <p className="text-[13px] font-semibold text-gray-900 dark:text-white leading-snug break-words whitespace-pre-wrap">
              {task.youtubeTitle || task.title || "—"}
            </p>
          </section>

          <section>
            <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
              YouTube description
            </h4>
            {(task.youtubeDescription ?? task.description)?.trim() ? (
              <pre className="whitespace-pre-wrap text-[13px] text-gray-800 dark:text-gray-100 leading-relaxed font-sans break-words">
                {task.youtubeDescription ?? task.description}
              </pre>
            ) : (
              <p className="text-[12px] text-gray-400 dark:text-gray-500 italic">No description</p>
            )}
          </section>

          <section>
            <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
              YouTube tags
            </h4>
            {tags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700"
                  >
                    <Tag size={10} />
                    {tag}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-gray-400 dark:text-gray-500 italic">No tags</p>
            )}
          </section>

          {task.taskType === "production_hub" && (
            <section>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
                Linked Production Hub task
              </h4>
              <div className="rounded-lg border border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-800/40 px-3 py-2 space-y-1">
                <p className="text-[13px] font-semibold text-gray-900 dark:text-white">
                  {task.videoTask?.customVideoId != null
                    ? `#${task.videoTask.customVideoId}`
                    : "Production Hub"}
                  {task.videoTask?.title ? ` · ${task.videoTask.title}` : ""}
                </p>
                {task.videoTask?.channelName && (
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    Channel: {task.videoTask.channelName}
                  </p>
                )}
                {task.videoTask?.scheduledDate && (
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 flex items-center gap-1">
                    <Calendar size={11} />
                    Scheduled {formatWhenLong(task.videoTask.scheduledDate)}
                  </p>
                )}
                {sourceUrl && (
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <ExternalLink size={11} /> Open source
                  </a>
                )}
              </div>
            </section>
          )}

          {task.taskType === "poster" && (
            <section>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
                Poster
              </h4>
              <p className="text-[13px] font-semibold text-gray-900 dark:text-white">
                Poster ID P-{task.posterId ?? "—"}
              </p>
            </section>
          )}

          <section className="grid grid-cols-2 gap-3">
            <div>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                Assignee
              </h4>
              <p className="text-[13px] font-medium text-gray-800 dark:text-gray-100 flex items-center gap-1.5">
                <User size={12} className="text-blue-500" />
                {assigneeLabel(task)}
              </p>
            </div>
            <div>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                Status
              </h4>
              <p className="text-[13px] font-medium text-gray-800 dark:text-gray-100">
                {isDone ? "Completed" : "In Progress"}
              </p>
            </div>
            <div>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                Created
              </h4>
              <p className="text-[12px] text-gray-700 dark:text-gray-200 tabular-nums">
                {formatWhenLong(task.createdAt)}
              </p>
            </div>
            <div>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                {isDone ? "Completed at" : "Updated"}
              </h4>
              <p className="text-[12px] text-gray-700 dark:text-gray-200 tabular-nums">
                {formatWhenLong(isDone ? task.completedAt : task.updatedAt)}
              </p>
            </div>
          </section>
        </div>

        <div className="px-4 py-2.5 border-t border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-800/50 flex flex-wrap justify-end gap-2">
          {!isDone ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onComplete?.(task)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 shadow-sm transition-colors"
            >
              {busy ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
              Complete
            </button>
          ) : canManage ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onReopen?.(task)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors"
            >
              {busy ? <Loader2 size={12} className="animate-spin" /> : null}
              Reopen
            </button>
          ) : null}
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit?.(task);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200/70 dark:border-blue-800/50 transition-colors"
            >
              <Pencil size={12} /> Edit
            </button>
          )}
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

/* ─── Completed date group — Production Hub DateGroup (history variant) ─── */
function CompletedDateGroup({
  dateKey,
  tasks,
  canManage,
  isSelected,
  onSelect,
  onDeleteDate,
  deletingDateKey,
  onDeleteTask,
  onPreview,
  nowMs,
  defaultOpen = false,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const keyNorm = dateKey ?? "no-date";
  const total = tasks.length;
  const isDeleting = deletingDateKey === keyNorm;

  return (
    <div className="rounded-2xl border border-gray-100 dark:border-gray-700 border-l-[4px] border-l-emerald-500/50 overflow-hidden shadow-md shadow-gray-200/20 dark:shadow-black/20 bg-white/40 dark:bg-gray-900/40 backdrop-blur-sm">
      <div className="flex items-center">
        {canManage && (
          <div className="pl-3 flex items-center">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={(e) => {
                e.stopPropagation();
                onSelect(keyNorm, e.target.checked);
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              aria-label={`Select ${formatDateLabel(dateKey)}`}
            />
          </div>
        )}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setOpen(!open)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setOpen((v) => !v);
            }
          }}
          className="w-full flex flex-wrap items-center gap-2 px-3 py-1.5 bg-emerald-50/30 dark:bg-emerald-950/5 backdrop-blur-md transition-colors hover:brightness-95 cursor-pointer select-none"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span
              className="flex-shrink-0 text-gray-500 dark:text-gray-400 transition-transform duration-300"
              style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}
            >
              <ChevronRight size={14} />
            </span>
            <span className="text-sm font-black whitespace-nowrap truncate text-emerald-700 dark:text-emerald-400">
              {formatDateLabel(dateKey)}
            </span>
            <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50 tabular-nums shrink-0">
              {total} {total === 1 ? "task" : "tasks"}
            </span>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteDate(keyNorm, tasks);
              }}
              disabled={isDeleting || total === 0}
              className="inline-flex items-center gap-1.5 text-[10px] font-bold px-3 py-1 rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-900/60 transition-colors shadow-sm disabled:opacity-50 shrink-0"
              title={`Delete ${total} completed task${total === 1 ? "" : "s"} for this date`}
            >
              {isDeleting ? (
                <Loader2 size={10} className="animate-spin" />
              ) : (
                <Trash2 size={10} />
              )}
              <span className="hidden sm:inline">Delete</span>
              <span className="sm:hidden tabular-nums">{total}</span>
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="p-3 space-y-2 bg-gray-50/50 dark:bg-gray-800/20">
          {tasks.map((t) => (
            <PublishRow
              key={t._id}
              task={t}
              canManage={canManage}
              onDelete={onDeleteTask}
              onPreview={onPreview}
              nowMs={nowMs}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Task row — PH density: ID + title | assignee + created + View ─── */
function PublishRow({ task, canManage, onDelete, onPreview, nowMs }) {
  const meta = typeMeta(task);
  const isDone = task.status === "completed";
  const titleDisplay = rowTitle(task);
  const fullTitle =
    task.taskType === "poster"
      ? task.youtubeTitle || task.title || "Poster"
      : task.videoTask?.title || "Untitled Production Hub task";
  const assigneeName = assigneeLabel(task);
  const pillKey = assigneePillKey(task);
  const createdExact = formatWhenLong(task.createdAt);
  const createdRelative = formatRelativeAge(task.createdAt, nowMs);

  return (
    <div className="group flex items-center gap-3 px-2.5 py-4 sm:py-3 min-h-[3.5rem] sm:min-h-[4.5rem] bg-white dark:bg-gray-800/80 rounded-lg border border-gray-100 dark:border-gray-700/50 hover:border-blue-400/60 dark:hover:border-blue-700/60 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 transition-all duration-300 hover:shadow-sm">
      <span
        className={`hidden sm:inline-flex flex-shrink-0 items-center justify-center px-3 py-1 rounded-full text-xs font-black shadow-sm min-h-[28px] ${meta.className}`}
        title={meta.full}
      >
        {meta.label}
      </span>

      <div className="flex-1 min-w-0">
        <button type="button" onClick={() => onPreview(task)} className="text-left w-full">
          <p
            className={`text-[11px] font-semibold leading-tight truncate ${
              isDone
                ? "line-through text-gray-400 dark:text-gray-500"
                : "text-gray-900 dark:text-white"
            }`}
            title={fullTitle}
          >
            {titleDisplay}
          </p>
        </button>
        <span
          className={`inline-flex sm:hidden mt-0.5 items-center justify-center px-2 py-0.5 rounded-full text-[9px] font-black shadow-sm min-h-[22px] ${meta.className}`}
          title={meta.full}
        >
          {meta.label}
        </span>
      </div>

      <div className="flex-shrink-0 flex items-center gap-1 sm:gap-1.5">
        {assigneeName ? (
          <span
            title={assigneeName}
            className={`${ASSIGNEE_PILL} ${getAssigneePillClass(pillKey || assigneeName)}`}
          >
            {assigneeCapsuleLabel(assigneeName) ||
              String(assigneeName).slice(0, 4).toUpperCase()}
          </span>
        ) : null}

        {task.createdAt && (
          <span className={CREATED_PILL} title={createdExact}>
            <Clock size={10} className="opacity-80 flex-shrink-0 hidden sm:inline" aria-hidden />
            {createdRelative}
          </span>
        )}

        <div className="flex items-center gap-0.5 opacity-60 sm:opacity-40 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => onPreview(task)}
            className="p-1 rounded-lg text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/40 transition-colors"
            title="View"
            aria-label="View publish details"
          >
            <Eye className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => onDelete(task)}
              className="p-1 rounded-lg text-gray-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
              title="Delete"
            >
              <Trash2 className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Publish() {
  const canManage = hasRole("admin", "content_manager");
  const user = getUser();
  const [viewMode, setViewMode] = useState("in_progress");
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState({ inProgress: 0, completed: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [previewTask, setPreviewTask] = useState(null);
  const [completingId, setCompletingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedDateKeys, setSelectedDateKeys] = useState([]);
  const [deleteDateTarget, setDeleteDateTarget] = useState(null);
  const [deletingDateKey, setDeletingDateKey] = useState(null);
  const [isDeletingBulk, setIsDeletingBulk] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Live relative-created ticks while the page is open
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), RELATIVE_AGE_TICK_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setSelectedDateKeys([]);
    setDeleteDateTarget(null);
  }, [viewMode]);

  const loadStats = useCallback(async () => {
    try {
      const { data } = await api.get("/publish-tasks/stats");
      setStats({
        inProgress: data.inProgress ?? 0,
        completed: data.completed ?? 0,
      });
    } catch {
      /* ignore */
    }
  }, []);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/publish-tasks?bucket=${viewMode}`);
      setTasks(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load publish tasks");
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [viewMode]);

  useEffect(() => {
    loadTasks();
    loadStats();
  }, [loadTasks, loadStats]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter((t) => {
      const hay = [
        t.youtubeTitle,
        t.youtubeDescription,
        t.youtubeTags,
        t.assignedToName,
        assigneeLabel(t),
        t.posterId != null ? `p-${t.posterId}` : "",
        t.videoTask?.title,
        t.videoTask?.customVideoId != null ? String(t.videoTask.customVideoId) : "",
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [tasks, search]);

  const completedDateGroups = useMemo(() => {
    if (viewMode !== "completed") return [];
    const map = {};
    filtered.forEach((t) => {
      const key = completedDateKey(t);
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    Object.values(map).forEach((arr) =>
      arr.sort(
        (a, b) =>
          new Date(b.completedAt || b.updatedAt) - new Date(a.completedAt || a.updatedAt),
      ),
    );
    return Object.keys(map)
      .sort((a, b) => {
        if (a === "no-date") return 1;
        if (b === "no-date") return -1;
        return b.localeCompare(a);
      })
      .map((key) => ({ key, tasks: map[key] }));
  }, [viewMode, filtered]);

  const hasAnyTasks = stats.inProgress > 0 || stats.completed > 0;

  const refresh = useCallback(async () => {
    await Promise.all([loadTasks(), loadStats()]);
  }, [loadTasks, loadStats]);

  const handleComplete = async (task) => {
    setCompletingId(task._id);
    try {
      await api.put(`/publish-tasks/${task._id}`, { status: "completed" });
      toast.success("Marked completed");
      setPreviewTask(null);
      await refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update");
    } finally {
      setCompletingId(null);
    }
  };

  const handleReopen = async (task) => {
    setCompletingId(task._id);
    try {
      await api.put(`/publish-tasks/${task._id}`, { status: "in_progress" });
      toast.success("Reopened");
      setPreviewTask(null);
      await refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update");
    } finally {
      setCompletingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/publish-tasks/${deleteTarget._id}`);
      toast.success("Task deleted");
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete");
    } finally {
      setDeleting(false);
    }
  };

  const handleSelectDate = useCallback((key, checked) => {
    const k = key === null ? "no-date" : key;
    setSelectedDateKeys((prev) =>
      checked ? [...prev, k] : prev.filter((item) => item !== k),
    );
  }, []);

  const handleOpenDeleteDate = useCallback((dateKey, dateTasks) => {
    if (!dateTasks?.length) return;
    setDeleteDateTarget({ dateKey, tasks: dateTasks });
  }, []);

  const confirmDeleteDate = async () => {
    if (!deleteDateTarget?.tasks?.length) return;
    const { dateKey, tasks: dateTasks } = deleteDateTarget;
    setDeletingDateKey(dateKey);
    try {
      const ids = dateTasks.map((t) => t._id);
      await api.delete("/publish-tasks/bulk", { data: { ids } });
      toast.success(
        `Deleted ${ids.length} task${ids.length === 1 ? "" : "s"} for ${formatDateLabel(dateKey)}`,
      );
      setDeleteDateTarget(null);
      setSelectedDateKeys((prev) => prev.filter((k) => k !== dateKey));
      await refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete date group");
    } finally {
      setDeletingDateKey(null);
    }
  };

  const handleBulkDeleteSelectedDates = async () => {
    if (selectedDateKeys.length === 0) return;
    const tasksToDelete = filtered.filter(
      (t) => t.status === "completed" && selectedDateKeys.includes(completedDateKey(t)),
    );
    if (tasksToDelete.length === 0) return;
    if (
      !window.confirm(
        `Are you sure you want to delete all ${tasksToDelete.length} tasks in the selected date groups?`,
      )
    ) {
      return;
    }
    setIsDeletingBulk(true);
    try {
      const ids = tasksToDelete.map((t) => t._id);
      await api.delete("/publish-tasks/bulk", { data: { ids } });
      toast.success(`Deleted ${tasksToDelete.length} tasks`);
      setSelectedDateKeys([]);
      await refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete tasks");
    } finally {
      setIsDeletingBulk(false);
    }
  };

  const openAdd = () => {
    setEditTask(null);
    setShowForm(true);
  };

  const openEdit = (task) => {
    setEditTask(task);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditTask(null);
  };

  return (
    <AdminLayout
      title="Publish"
      titleInfo={
        hasRole("publisher") && !canManage
          ? `Your assigned publish work · ${user?.name || "Publisher"}`
          : "Assign and track YouTube publish tasks"
      }
      icon={Send}
      contentFit
      noPadding
    >
      <div className="flex flex-col h-full min-h-0 overflow-y-auto sm:overflow-hidden w-full gap-1.5 sm:gap-2 px-3 sm:px-4 pt-2 pb-4 custom-scrollbar">
        {/* Toolbar — Production Hub pattern */}
        <div className="flex-shrink-0 z-30">
          <div className="flex flex-wrap xl:flex-nowrap items-center gap-x-2 gap-y-1.5 w-full">
            <div className="flex items-center gap-1.5 shrink-0">
              <FilterLabel icon={Filter}>View:</FilterLabel>
              <FilterSegment
                options={[
                  { value: "in_progress", label: "In Progress", count: stats.inProgress },
                  { value: "completed", label: "Completed", count: stats.completed },
                ]}
                value={viewMode}
                onChange={setViewMode}
                variant="success"
              />
            </div>

            <span className="hidden xl:block w-px h-4 bg-gray-200 dark:bg-gray-700 shrink-0" />

            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search publish…"
              onClear={() => setSearch("")}
              className="min-w-[120px] max-w-[180px] xl:max-w-[220px]"
            />
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="p-1.5 rounded-xl bg-white/80 dark:bg-gray-800/80 border border-gray-200/60 dark:border-gray-700/60 text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 transition-all shadow-sm active:scale-95 shrink-0"
              title="Refresh"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>

            <div className="flex items-center gap-1.5 ml-auto shrink-0">
              {canManage && (
                <button
                  type="button"
                  onClick={openAdd}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-tight text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 transition-all shadow-lg shadow-blue-500/25 active:scale-95 border border-white/10"
                >
                  <Plus size={14} className="drop-shadow-sm" />
                  <span className="hidden sm:inline">Add Task</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-3 border-blue-200 dark:border-blue-800 border-t-blue-600 dark:border-t-blue-400 rounded-full animate-spin" />
              <p className="text-sm text-gray-500 dark:text-gray-400">Loading publish tasks…</p>
            </div>
          </div>
        ) : !hasAnyTasks ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
            <div className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
              <Send size={28} className="text-gray-400 dark:text-gray-500" />
            </div>
            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">No publish tasks yet</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-xs">
              {canManage
                ? "Add a Production Hub or Poster publish task to get started."
                : "When a publish task is assigned to you, it will show up here."}
            </p>
            {canManage && (
              <button
                type="button"
                onClick={openAdd}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
              >
                <Plus size={14} /> Add Your First Task
              </button>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-16 text-center">
            {viewMode === "completed" ? (
              <Circle size={32} className="text-gray-300 dark:text-gray-600 mb-3" />
            ) : (
              <CheckCircle2 size={32} className="text-emerald-400 mb-3" />
            )}
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
              {search.trim()
                ? "No matching tasks"
                : viewMode === "completed"
                  ? "No completed publish tasks"
                  : "No in-progress publish tasks"}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {search.trim()
                ? "Try a different search."
                : canManage
                  ? "Add a Production Hub or Poster publish task."
                  : "Assigned tasks will appear here."}
            </p>
          </div>
        ) : viewMode === "completed" ? (
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1 pb-20 sm:pb-2 custom-scrollbar">
            {canManage && selectedDateKeys.length > 0 && (
              <div className="sticky top-0 z-20 mb-3 p-3 bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 rounded-xl flex items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/40 flex items-center justify-center text-red-600 dark:text-red-400">
                    <Trash2 size={16} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-red-700 dark:text-red-300">
                      {selectedDateKeys.length} Date Group
                      {selectedDateKeys.length === 1 ? "" : "s"} Selected
                    </p>
                    <p className="text-[10px] text-red-600/70 dark:text-red-400/70">
                      All tasks within these dates will be deleted permanently
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDateKeys([])}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-gray-500 hover:bg-white dark:hover:bg-gray-800 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkDeleteSelectedDates}
                    disabled={isDeletingBulk}
                    className="px-4 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-all shadow-md shadow-red-500/20 disabled:opacity-50 flex items-center gap-2"
                  >
                    {isDeletingBulk ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Trash2 size={14} />
                    )}
                    Delete Permanently
                  </button>
                </div>
              </div>
            )}
            {completedDateGroups.map((g) => (
              <CompletedDateGroup
                key={g.key}
                dateKey={g.key === "no-date" ? null : g.key}
                tasks={g.tasks}
                canManage={canManage}
                isSelected={selectedDateKeys.includes(g.key)}
                onSelect={handleSelectDate}
                onDeleteDate={handleOpenDeleteDate}
                deletingDateKey={deletingDateKey}
                onDeleteTask={setDeleteTarget}
                onPreview={setPreviewTask}
                nowMs={nowMs}
                defaultOpen={false}
              />
            ))}
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1 pb-20 sm:pb-2 custom-scrollbar">
            {filtered.map((task) => (
              <PublishRow
                key={task._id}
                task={task}
                canManage={canManage}
                onDelete={setDeleteTarget}
                onPreview={setPreviewTask}
                nowMs={nowMs}
              />
            ))}
          </div>
        )}
      </div>

      <PublishFormModal
        open={showForm}
        onClose={closeForm}
        editTask={editTask}
        onSaved={refresh}
      />

      {previewTask && (
        <PublishPreviewModal
          task={previewTask}
          onClose={() => setPreviewTask(null)}
          onEdit={openEdit}
          canEdit={canEditMetadata(previewTask, { canManage, user })}
          canManage={canManage}
          onComplete={handleComplete}
          onReopen={handleReopen}
          completingId={completingId}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete publish task?"
        message={
          deleteTarget
            ? `Remove “${
                deleteTarget.taskType === "production_hub"
                  ? deleteTarget.videoTask?.title || deleteTarget.youtubeTitle
                  : deleteTarget.youtubeTitle
              }”? This cannot be undone.`
            : ""
        }
        confirmText="Delete"
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        isOpen={Boolean(deleteDateTarget)}
        title={`Delete completed tasks for ${formatDateLabel(deleteDateTarget?.dateKey)}?`}
        message={
          deleteDateTarget
            ? `Permanently delete ${deleteDateTarget.tasks.length} completed publish task${
                deleteDateTarget.tasks.length === 1 ? "" : "s"
              } from this date. This cannot be undone.`
            : ""
        }
        confirmText="Delete"
        danger
        loading={Boolean(deletingDateKey)}
        onConfirm={confirmDeleteDate}
        onCancel={() => {
          if (!deletingDateKey) setDeleteDateTarget(null);
        }}
      />
    </AdminLayout>
  );
}
