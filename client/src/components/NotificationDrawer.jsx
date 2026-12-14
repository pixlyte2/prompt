import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Check, CheckCheck, Loader2, X } from "lucide-react";
import { httpClient } from "../services/api";

function timeAgo(d) {
  const t = new Date(d).getTime();
  if (Number.isNaN(t)) return "";
  const sec = Math.round((Date.now() - t) / 1000);
  if (sec < 60) return "just now";
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}

export default function NotificationDrawer({ open, onClose, onUnreadChange }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [marking, setMarking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await httpClient.get("/notifications?limit=40");
      setItems(Array.isArray(data.items) ? data.items : []);
      onUnreadChange?.(data.unreadCount ?? 0);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [onUnreadChange]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const markOne = async (note) => {
    if (note.read) {
      if (note.link) {
        onClose?.();
        navigate(note.link);
      }
      return;
    }
    try {
      await httpClient.put(`/notifications/${note._id}/read`);
      setItems((prev) =>
        prev.map((n) => (n._id === note._id ? { ...n, read: true } : n))
      );
      // Parent passes React setState — supports functional updates.
      onUnreadChange?.((c) => Math.max(0, (Number(c) || 0) - 1));
    } catch {
      /* ignore */
    }
    if (note.link) {
      onClose?.();
      navigate(note.link);
    }
  };

  const markAll = async () => {
    setMarking(true);
    try {
      await httpClient.put("/notifications/read-all");
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      onUnreadChange?.(0);
    } catch {
      /* ignore */
    } finally {
      setMarking(false);
    }
  };

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[55] bg-black/20 dark:bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="fixed z-[60] right-2 sm:right-4 top-[3.75rem] w-[min(100vw-1rem,22rem)] max-h-[min(70vh,28rem)] flex flex-col buffer-card shadow-xl border buffer-border overflow-hidden"
        role="dialog"
        aria-label="Notifications"
      >
        <div className="flex items-center justify-between px-3 py-2.5 border-b buffer-border">
          <div className="flex items-center gap-2">
            <Bell size={14} className="text-primary-500" />
            <h3 className="text-sm font-semibold buffer-text">Notifications</h3>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={markAll}
              disabled={marking || items.every((n) => n.read)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold buffer-text-muted hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40"
              title="Mark all read"
            >
              {marking ? <Loader2 size={12} className="animate-spin" /> : <CheckCheck size={12} />}
              Mark all
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-md text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
              aria-label="Close"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-gray-100 dark:divide-gray-800">
          {loading ? (
            <div className="flex items-center justify-center py-10 gap-2 text-sm buffer-text-muted">
              <Loader2 size={16} className="animate-spin" /> Loading…
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <Bell size={22} className="mx-auto text-gray-300 dark:text-gray-600 mb-2" />
              <p className="text-sm font-medium buffer-text">You're all caught up</p>
              <p className="text-[11px] buffer-text-muted mt-1">
                Publish assignments will appear here.
              </p>
            </div>
          ) : (
            items.map((note) => (
              <button
                key={note._id}
                type="button"
                onClick={() => markOne(note)}
                className={`w-full text-left px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors ${
                  note.read ? "opacity-70" : "bg-primary-50/40 dark:bg-primary-950/20"
                }`}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                      note.read ? "bg-transparent" : "bg-primary-500"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold buffer-text leading-snug">{note.title}</p>
                    {note.message ? (
                      <p className="text-[11px] buffer-text-muted mt-0.5 line-clamp-2">{note.message}</p>
                    ) : null}
                    <p className="text-[10px] buffer-text-subtle mt-1 tabular-nums flex items-center gap-1">
                      {timeAgo(note.createdAt)}
                      {note.read && <Check size={10} className="text-emerald-500" />}
                    </p>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </>
  );
}

/** Lightweight unread badge poller + bell trigger for Topbar */
export function useNotificationUnread(enabled = true) {
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const { data } = await httpClient.get("/notifications?limit=1");
      setUnread(data.unreadCount ?? 0);
    } catch {
      /* ignore */
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const id = setInterval(refresh, 60_000);
    return () => clearInterval(id);
  }, [enabled, refresh]);

  return { unread, setUnread, refresh };
}
