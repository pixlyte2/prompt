import { useState } from "react";
import { Clock, Eraser, ChevronDown, LogOut, Trash2, Sun, Moon, Menu, Bell } from "lucide-react";
import { clearCache, clearRecentPrompts } from "../utils/cache";
import { toast } from "react-hot-toast";
import HistoryModal from "./HistoryModal";
import UserAvatar from "./UserAvatar";
import NotificationDrawer, { useNotificationUnread } from "./NotificationDrawer";
import { getUser, hasRole, logout } from "../utils/api";
import { useNavigate } from "react-router-dom";
import { useDarkMode } from "../contexts/DarkModeContext";

export default function Topbar({ title = "Dashboard", icon: Icon, onCacheClear, onOpenMobileNav }) {
  const [showHistory, setShowHistory] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const { isDark, toggleDarkMode } = useDarkMode();

  const navigate = useNavigate();
  const user = getUser();
  const showNotifBell = hasRole("admin", "content_manager", "publisher");
  const { unread: notifUnread, setUnread: setNotifUnread } = useNotificationUnread(showNotifBell);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  const getFormattedDateLong = () =>
    new Date().toLocaleDateString("en-IN", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

  const getFormattedDateShort = () =>
    new Date().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  const historyCount = (() => {
    try {
      const stored = localStorage.getItem("AI_CHAT_HISTORY");
      return stored ? JSON.parse(stored).length : 0;
    } catch {
      return 0;
    }
  })();

  const isVoiceOverRole =
    !hasRole("admin", "content_manager", "publisher") &&
    hasRole("voice_over", "voice_over_training");

  const handleLogout = () => {
    logout();
    toast.success("Logged out successfully");
    navigate("/login");
  };

  const handleClearCache = () => {
    clearCache();
    clearRecentPrompts();
    localStorage.removeItem("AI_CHAT_HISTORY");
    if (onCacheClear) onCacheClear();
    setShowClearConfirm(false);
    toast.success("All data cleared successfully");
  };

  const displayName = user?.name || user?.email?.split("@")[0] || "User";

  return (
    <>
      {showUserMenu && (
        <div
          className="fixed inset-0 z-40 bg-black/20 dark:bg-black/40"
          onClick={() => setShowUserMenu(false)}
          aria-hidden="true"
        />
      )}
      <div
        className={`relative lg:sticky lg:top-0 border-b border-gray-200 dark:border-gray-700 shadow-sm transition-colors duration-300 bg-white dark:bg-gray-800 ${
          showUserMenu ? "z-50" : "z-30"
        }`}
      >
        <div className="px-3 sm:px-6 min-h-16 flex items-center justify-between gap-2 sm:gap-3 py-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
            {onOpenMobileNav && (
              <button
                type="button"
                onClick={onOpenMobileNav}
                className="md:hidden flex-shrink-0 p-1.5 -ml-1 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                aria-label="Open menu"
              >
                <Menu size={20} />
              </button>
            )}

            {Icon && (
              <div className="flex w-8 h-8 rounded-lg bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-900/50 dark:to-blue-800/50 items-center justify-center shadow-sm flex-shrink-0">
                <Icon size={16} className="text-blue-600 dark:text-blue-400" />
              </div>
            )}

            <div className="flex flex-col min-w-0 flex-1 leading-tight">
              <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                {title}
              </p>
              <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
                {getGreeting()}, {displayName}
                <span className="hidden sm:inline text-gray-400 dark:text-gray-500">
                  {" · "}
                  {getFormattedDateLong()}
                </span>
              </p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 sm:hidden truncate">
                {getFormattedDateShort()}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-1 sm:gap-1.5 md:gap-2 flex-shrink-0 flex-nowrap text-sm text-gray-700 dark:text-gray-300">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
              aria-label={isDark ? "Light mode" : "Dark mode"}
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {showNotifBell && (
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(false);
                  setShowNotifications((v) => !v);
                }}
                className="relative p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                title={notifUnread > 0 ? `Notifications (${notifUnread})` : "Notifications"}
                aria-label={
                  notifUnread > 0
                    ? `Notifications, ${notifUnread > 99 ? "99+" : notifUnread} unread`
                    : "Notifications"
                }
              >
                <Bell size={18} />
                {notifUnread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 text-[10px] leading-none px-1 py-0.5 bg-primary-500 text-white rounded-full min-w-[1rem] text-center">
                    {notifUnread > 99 ? "99+" : notifUnread}
                  </span>
                )}
              </button>
            )}

            {!isVoiceOverRole && (
              <>
                <button
                  type="button"
                  onClick={() => setShowHistory(true)}
                  className="relative p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                  title={
                    historyCount > 0
                      ? `History (${historyCount > 99 ? "99+" : historyCount})`
                      : "History"
                  }
                  aria-label={
                    historyCount > 0
                      ? `History, ${historyCount > 99 ? "99+" : historyCount} items`
                      : "History"
                  }
                >
                  <Clock size={18} />
                  {historyCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 text-[10px] leading-none px-1 py-0.5 bg-blue-600 text-white rounded-full min-w-[1rem] text-center">
                      {historyCount > 99 ? "99+" : historyCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                  title="Clear"
                  aria-label="Clear all data"
                >
                  <Eraser size={18} />
                </button>
              </>
            )}

            <div className="relative">
              <button
                type="button"
                className="flex items-center gap-1 sm:gap-2 cursor-pointer rounded-lg p-1 hover:bg-gray-100 dark:hover:bg-gray-700"
                onClick={() => setShowUserMenu(!showUserMenu)}
                aria-expanded={showUserMenu}
                aria-haspopup="true"
              >
                <UserAvatar user={user} />

                <div className="hidden sm:block text-left min-w-0 max-w-[8rem] lg:max-w-[12rem]">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {user?.name || user?.email?.split("@")[0]}
                  </p>
                </div>

                <ChevronDown size={14} className="hidden sm:block flex-shrink-0 text-gray-500" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-50">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full px-4 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200 rounded-lg"
                  >
                    <LogOut size={14} />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showHistory && <HistoryModal onClose={() => setShowHistory(false)} />}

      <NotificationDrawer
        open={showNotifications}
        onClose={() => setShowNotifications(false)}
        onUnreadChange={setNotifUnread}
      />

      {showClearConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg w-full max-w-md border border-gray-200 dark:border-gray-700 shadow-lg">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Clear All Data
            </h3>

            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-4">
              This action cannot be undone.
            </p>

            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleClearCache}
                className="flex-1 py-2 bg-red-600 text-white rounded-lg flex items-center justify-center gap-2 hover:bg-red-700"
              >
                <Trash2 size={14} />
                Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
