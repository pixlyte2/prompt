import { useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Loader2,
  ExternalLink,
  Eye,
  ThumbsUp,
  MessageCircle,
  Clock,
  CalendarDays,
  Tag,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Film,
  Clapperboard,
  AlertTriangle,
} from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../services/api";
import { formatCompact } from "../utils/youtubeAnalyticsData";

function pickThumbnail(data) {
  const t = data?.thumbnails;
  return (
    t?.highDefinition?.url ||
    t?.largest?.url ||
    t?.standardDefinition?.url ||
    (Array.isArray(t?.all) && t.all[0]?.url) ||
    (data?.videoId ? `https://i.ytimg.com/vi/${data.videoId}/hqdefault.jpg` : null)
  );
}

function isShortsResult(url, data) {
  if (/youtube\.com\/shorts\//i.test(url || "")) return true;
  const sec = data?.lengthSeconds != null ? Number(data.lengthSeconds) : null;
  return sec != null && sec > 0 && sec <= 60;
}

function formatPublished(data) {
  if (data?.publishedAtFormatted) return data.publishedAtFormatted;
  if (data?.publishedRaw) return String(data.publishedRaw);
  return "—";
}

function KpiCard({ label, value, sub, icon: Icon, color }) {
  return (
    <div className="flex-1 min-w-[7.5rem] sm:min-w-0 basis-0 rounded-lg sm:rounded-xl border border-slate-200/80 dark:border-slate-700/50 bg-white dark:bg-slate-900/60 px-2 py-1.5 sm:px-2.5 sm:py-2 md:px-3">
      <div className="flex items-center justify-between gap-0.5 mb-0.5">
        <span className="text-[7px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-500 truncate leading-none">
          {label}
        </span>
        <Icon size={13} className={`${color} flex-shrink-0`} />
      </div>
      <p className="text-xs sm:text-sm md:text-base font-bold text-slate-900 dark:text-white tabular-nums leading-none">
        {value}
      </p>
      {sub ? (
        <p className="text-[7px] sm:text-[8px] text-slate-500 mt-0.5 line-clamp-1 leading-none">{sub}</p>
      ) : null}
    </div>
  );
}

function ScheduleQuickModal({ open, video, contentFormat, onClose }) {
  const navigate = useNavigate();
  const [scheduledDate, setScheduledDate] = useState(
    () => new Date(Date.now() + 86_400_000).toISOString().split("T")[0],
  );
  const [saving, setSaving] = useState(false);
  const [contentType, setContentType] = useState("");

  if (!open || !video) return null;

  const handleSave = async () => {
    if (!scheduledDate) {
      toast.error("Pick a scheduled date");
      return;
    }
    if (contentType !== "social" && contentType !== "news") {
      toast.error("Select content type: Social or News");
      return;
    }
    setSaving(true);
    try {
      await api.post("/video-tasks", {
        videoId: video.videoId,
        title: (video.title || "").trim(),
        thumbnail: pickThumbnail(video),
        channelName: video.channel?.name || "",
        channelHandle: "",
        channelType: "Other",
        platform: "youtube",
        contentFormat: contentFormat ? [contentFormat] : [],
        contentType,
        assignedTo: [],
        url: video.watchUrl || `https://www.youtube.com/watch?v=${video.videoId}`,
        views: video.viewCount != null ? Number(video.viewCount) || 0 : 0,
        viewsText: video.viewCountCompact || "",
        duration: video.lengthFormatted || "",
        scheduledDate,
        notes: "",
        script: "",
      });
      toast.success(
        (t) => (
          <span className="flex items-center gap-2">
            Added to board
            <button
              type="button"
              className="text-blue-600 font-medium underline text-xs"
              onClick={() => {
                toast.dismiss(t.id);
                navigate("/admin/production-hub");
              }}
            >
              View Hub
            </button>
          </span>
        ),
        { duration: 4000 },
      );
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Failed to schedule");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md buffer-card shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">Schedule to Production Hub</h3>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">{video.title}</p>
        </div>
        <div className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">
              Content Type <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-1.5">
              {[
                { value: "social", label: "Social", pill: "bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300" },
                { value: "news", label: "News", pill: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setContentType(opt.value)}
                  className={`flex-1 px-2 py-2 rounded-lg text-xs font-semibold border transition-all ${
                    contentType === opt.value
                      ? `${opt.pill} border-current shadow-sm`
                      : "border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">Scheduled Date</label>
            <input
              type="date"
              value={scheduledDate || ""}
              onChange={(e) => setScheduledDate(e.target.value || null)}
              className="w-full buffer-input text-sm"
            />
          </div>
          <p className="text-[10px] text-gray-500 dark:text-gray-400">
            Format: {contentFormat === "short" ? "Shorts" : contentFormat === "long" ? "Long" : "None"} · Channel type: Other
          </p>
        </div>
        <div className="flex items-center gap-2 px-5 py-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30">
          <button type="button" onClick={onClose} className="buffer-button-secondary text-xs">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !scheduledDate || (contentType !== "social" && contentType !== "news")}
            className="ml-auto buffer-button-primary text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {saving ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
            Schedule Task
          </button>
        </div>
      </div>
    </div>
  );
}

export default function YouTubeVideoAnalysisPanel() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [analyzedUrl, setAnalyzedUrl] = useState("");
  const [descOpen, setDescOpen] = useState(false);
  const [copied, setCopied] = useState(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const shorts = useMemo(
    () => (data ? isShortsResult(analyzedUrl, data) : false),
    [data, analyzedUrl],
  );

  const thumb = useMemo(() => (data ? pickThumbnail(data) : null), [data]);
  const tags = useMemo(
    () => (Array.isArray(data?.tags) ? data.tags.filter(Boolean) : []),
    [data],
  );
  const description = (data?.description || data?.shortDescription || "").trim();

  const copyText = useCallback(async (key, text) => {
    if (!text) {
      toast.error("Nothing to copy");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      toast.success(key === "tags" ? "Tags copied" : "Description copied");
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
    } catch {
      toast.error("Copy failed");
    }
  }, []);

  const handleAnalyze = async (e) => {
    e?.preventDefault?.();
    const trimmed = url.trim();
    if (!trimmed) {
      toast.error("Paste a YouTube video URL");
      return;
    }
    setLoading(true);
    setError(null);
    setDescOpen(false);
    try {
      const { data: payload } = await api.post("/youtube/inspect", { url: trimmed });
      setData(payload);
      setAnalyzedUrl(trimmed);
    } catch (err) {
      setData(null);
      setAnalyzedUrl("");
      const msg = err.response?.data?.message || err.message || "Failed to analyze video";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2 sm:space-y-2.5 pb-3 sm:pb-4">
      <header className="buffer-card overflow-hidden flex-shrink-0">
        <div className="p-2 sm:p-2.5 border-b border-gray-100 dark:border-gray-700/80">
          <div className="flex items-center gap-2 mb-0.5">
            <Search size={16} className="text-blue-500 flex-shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white">Video Analysis</h2>
          </div>
          <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 leading-snug">
            Paste a Shorts or long YouTube link to inspect title, stats, tags, and description.
          </p>
        </div>
        <form onSubmit={handleAnalyze} className="p-2 sm:p-2.5 flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=… or /shorts/…"
            className="flex-1 min-w-0 buffer-input text-sm"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !url.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm flex-shrink-0"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
            Analyze
          </button>
        </form>
      </header>

      {error && !loading && (
        <div className="flex items-start gap-2 p-3 rounded-xl border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/20">
          <AlertTriangle size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
          <p className="text-xs font-medium text-red-700 dark:text-red-300">{error}</p>
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center justify-center py-16 gap-3 buffer-card">
          <Loader2 size={28} className="animate-spin text-blue-500" />
          <p className="text-sm text-gray-500 dark:text-gray-400">Fetching video details…</p>
        </div>
      )}

      {!loading && !data && !error && (
        <div className="flex flex-col items-center justify-center py-16 gap-2 buffer-card text-center px-6">
          <Clapperboard size={32} className="text-slate-300 dark:text-slate-600 mb-1" />
          <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">No video analyzed yet</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm">
            Paste a public YouTube watch or Shorts URL above to see creator metadata.
          </p>
        </div>
      )}

      {!loading && data && (
        <>
          <div className="buffer-card overflow-hidden">
            <div className="flex flex-col md:flex-row gap-3 p-2.5 sm:p-3">
              <div className="relative w-full md:w-56 lg:w-64 flex-shrink-0 aspect-video rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/50">
                {thumb ? (
                  <img src={thumb} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <Film size={28} />
                  </div>
                )}
                <span
                  className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                    shorts
                      ? "bg-orange-500 text-white"
                      : "bg-indigo-600 text-white"
                  }`}
                >
                  {shorts ? "Shorts" : "Long"}
                </span>
              </div>

              <div className="flex-1 min-w-0 flex flex-col gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white leading-snug">
                    {data.title || "Untitled"}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                    {data.channel?.name ? (
                      data.channel?.url ? (
                        <a
                          href={data.channel.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1"
                        >
                          {data.channel.name}
                          <ExternalLink size={11} />
                        </a>
                      ) : (
                        <span className="font-medium">{data.channel.name}</span>
                      )
                    ) : null}
                    {data.category ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        {data.category}
                      </span>
                    ) : null}
                    {(data.defaultLanguage || data.defaultAudioLanguage) && (
                      <span className="text-[10px] text-slate-500">
                        Lang: {data.defaultLanguage || data.defaultAudioLanguage}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 mt-auto">
                  {data.watchUrl && (
                    <a
                      href={data.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-white dark:hover:bg-gray-700 transition-colors"
                    >
                      <ExternalLink size={13} />
                      Open on YouTube
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setScheduleOpen(true)}
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-sm"
                  >
                    <Plus size={13} />
                    Schedule
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div
            className="flex flex-shrink-0 flex-nowrap items-stretch gap-1 sm:gap-1.5 md:gap-2 w-full min-w-0 overflow-x-auto custom-scrollbar"
            role="group"
            aria-label="Video KPIs"
          >
            <KpiCard
              label="Views"
              value={data.viewCountCompact || formatCompact(data.viewCount) || "—"}
              icon={Eye}
              color="text-sky-500"
            />
            <KpiCard
              label="Likes"
              value={data.likeCountCompact || formatCompact(data.likeCount) || "—"}
              icon={ThumbsUp}
              color="text-emerald-500"
            />
            <KpiCard
              label="Comments"
              value={data.commentCountCompact || formatCompact(data.commentCount) || "—"}
              icon={MessageCircle}
              color="text-violet-500"
            />
            <KpiCard
              label="Duration"
              value={data.lengthFormatted || "—"}
              sub={shorts ? "Shorts" : "Long-form"}
              icon={Clock}
              color="text-amber-500"
            />
            <KpiCard
              label="Published"
              value={formatPublished(data)}
              icon={CalendarDays}
              color="text-slate-500"
            />
          </div>

          <div className="buffer-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-gray-100 dark:border-gray-700/80">
              <div className="flex items-center gap-1.5 min-w-0">
                <Tag size={14} className="text-blue-500 flex-shrink-0" />
                <h4 className="text-xs font-semibold text-gray-900 dark:text-white">Tags</h4>
                <span className="text-[10px] text-slate-500 tabular-nums">{tags.length}</span>
              </div>
              <button
                type="button"
                disabled={tags.length === 0}
                onClick={() => copyText("tags", tags.join(", "))}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-lg text-[10px] font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 transition-colors"
              >
                {copied === "tags" ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                Copy tags
              </button>
            </div>
            <div className="p-3">
              {tags.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-gray-400">No tags on this video.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex max-w-full truncate px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/60"
                      title={tag}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="buffer-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-gray-100 dark:border-gray-700/80">
              <h4 className="text-xs font-semibold text-gray-900 dark:text-white">Description</h4>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!description}
                  onClick={() => copyText("description", description)}
                  className="inline-flex items-center gap-1 h-7 px-2 rounded-lg text-[10px] font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40 transition-colors"
                >
                  {copied === "description" ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                  Copy
                </button>
                {description && (
                  <button
                    type="button"
                    onClick={() => setDescOpen((o) => !o)}
                    className="inline-flex items-center gap-1 h-7 px-2 rounded-lg text-[10px] font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  >
                    {descOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    {descOpen ? "Collapse" : "Expand"}
                  </button>
                )}
              </div>
            </div>
            <div className="p-3">
              {!description ? (
                <p className="text-xs text-gray-500 dark:text-gray-400">No description.</p>
              ) : (
                <p
                  className={`text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed ${
                    descOpen ? "" : "line-clamp-4"
                  }`}
                >
                  {description}
                </p>
              )}
            </div>
          </div>
        </>
      )}

      <ScheduleQuickModal
        open={scheduleOpen}
        video={data}
        contentFormat={shorts ? "short" : "long"}
        onClose={() => setScheduleOpen(false)}
      />
    </div>
  );
}
