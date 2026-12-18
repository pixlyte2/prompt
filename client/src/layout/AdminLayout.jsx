import { useState, useMemo } from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import AssistantWidget from "../components/AssistantWidget";
import WeekOverviewPanel from "../components/WeekOverviewPanel";
import { BarChart3, Users, FileText, MessageSquare, HelpCircle, TrendingUp, LayoutDashboard, Mic, LineChart, Film, CalendarDays, Send, Layers } from "lucide-react";
import { hasRole } from "../utils/api";

const adminMenu = [
  { label: "Dashboard", path: "/admin", icon: BarChart3 },
  { label: "Users", path: "/admin/users", icon: Users },
  { label: "Prompts", path: "/admin/prompts", icon: FileText },
  { label: "Channels", path: "/admin/channels", icon: Layers },
  { label: "AI Chat", path: "/admin/ai-chat", icon: MessageSquare },
  { label: "Trending Hub", path: "/admin/trending-hub", icon: TrendingUp },
  { label: "Production Hub", path: "/admin/production-hub", icon: LayoutDashboard },
  { label: "Publish", path: "/admin/publish", icon: Send },
  { label: "Channel Planner", path: "/admin/channel-planner", icon: CalendarDays },
  { label: "Voice-over", path: "/admin/voice-over", icon: Mic },
  { label: "LinkVault", path: "/admin/link-vault", icon: Film },
  { label: "YouTube Analytics", path: "/admin/youtube-analytics", icon: LineChart },
  { label: "Help", path: "/admin/help", icon: HelpCircle }
];

const voiceOverMenu = [{ label: "Voice-over", path: "/admin/voice-over", icon: Mic }];

export const contentManagerMenu = [
  { label: "Prompts", path: "/content/prompts", icon: FileText },
  { label: "Channels", path: "/content/channels", icon: Layers },
  { label: "Trending Hub", path: "/admin/trending-hub", icon: TrendingUp },
  { label: "Production Hub", path: "/admin/production-hub", icon: LayoutDashboard },
  { label: "Publish", path: "/admin/publish", icon: Send },
  { label: "Channel Planner", path: "/admin/channel-planner", icon: CalendarDays },
  { label: "LinkVault", path: "/admin/link-vault", icon: Film },
  { label: "Help", path: "/admin/help", icon: HelpCircle },
];

export const publisherMenu = [
  { label: "Publish", path: "/admin/publish", icon: Send },
  { label: "Trending Hub", path: "/admin/trending-hub", icon: TrendingUp },
  { label: "Production Hub", path: "/admin/production-hub", icon: LayoutDashboard },
  { label: "Channel Planner", path: "/admin/channel-planner", icon: CalendarDays },
  { label: "LinkVault", path: "/admin/link-vault", icon: Film },
  { label: "Help", path: "/admin/help", icon: HelpCircle },
];

function mergeMenus(...menus) {
  const seen = new Set();
  const out = [];
  for (const menu of menus) {
    for (const item of menu) {
      if (seen.has(item.path)) continue;
      seen.add(item.path);
      out.push(item);
    }
  }
  return out;
}

export default function AdminLayout({
  title,
  titleInfo,
  icon: Icon,
  children,
  onCacheClear,
  noPadding,
  /** When true, main area fills viewport height on md+ without page scroll (children should use h-full + min-h-0). Small screens may still scroll. */
  contentFit,
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    return localStorage.getItem("SIDEBAR_COLLAPSED") === "true";
  });
  // Always start collapsed so /video-tasks is not fetched on every admin page mount.
  const [weekPanelCollapsed, setWeekPanelCollapsed] = useState(true);

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const newVal = !prev;
      localStorage.setItem("SIDEBAR_COLLAPSED", String(newVal));
      return newVal;
    });
  };

  const handleToggleWeekPanel = () => {
    setWeekPanelCollapsed((prev) => !prev);
  };

  const isAdmin = hasRole("admin");
  const isContentManager = hasRole("content_manager");
  const isPublisher = hasRole("publisher");
  const hasVoiceOver = hasRole("voice_over") || hasRole("voice_over_training");
  const isVoLimitedRole =
    !isAdmin && !isContentManager && !isPublisher && hasVoiceOver;

  const sidebarMenu = useMemo(() => {
    if (isAdmin) return adminMenu;

    const parts = [];
    if (isContentManager) parts.push(contentManagerMenu);
    else if (isPublisher) parts.push(publisherMenu);
    if (hasVoiceOver) parts.push(voiceOverMenu);
    if (parts.length) return mergeMenus(...parts);

    if (isVoLimitedRole) return voiceOverMenu;
    return adminMenu;
  }, [isAdmin, isContentManager, isPublisher, hasVoiceOver, isVoLimitedRole]);

  const showAssistant = isAdmin;
  const showWeekPanel = !isVoLimitedRole;

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-gray-900">
      <Sidebar
        menu={sidebarMenu}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
      />

      <div
        className={`flex flex-1 min-w-0 min-h-0 flex-row transition-all duration-300 ${
          sidebarCollapsed ? "md:ml-16 lg:ml-20" : "md:ml-52 lg:ml-60 xl:ml-64"
        }`}
      >
        <div className="flex flex-1 flex-col min-w-0 min-h-0">
          <Topbar
            title={title}
            titleInfo={titleInfo}
            icon={Icon}
            onCacheClear={onCacheClear}
            onOpenMobileNav={() => setMobileNavOpen(true)}
          />
          <div
            className={`flex-1 flex flex-col min-h-0 min-w-0 ${
              contentFit ? "overflow-hidden" : "overflow-y-auto"
            } ${noPadding ? "" : "p-3 sm:p-4 md:p-4"}`}
          >
            {children}
          </div>
          {showAssistant ? <AssistantWidget /> : null}
        </div>

        {showWeekPanel && (
          <WeekOverviewPanel
            isCollapsed={weekPanelCollapsed}
            onToggleCollapse={handleToggleWeekPanel}
          />
        )}
      </div>
    </div>
  );
}
