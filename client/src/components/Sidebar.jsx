import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Moon, Sun, X, ChevronLeft, ChevronRight } from "lucide-react";
import LogoutButton from "./LogoutButton";
import CreatorAILogo from "./CreatorAILogo";
import { useDarkMode } from "../contexts/DarkModeContext";

const navIconClass =
  "flex-shrink-0 w-4 h-4 md:w-[18px] md:h-[18px] transition-colors duration-200";
const navChevronClass =
  "ml-auto flex-shrink-0 w-3.5 h-3.5 md:w-4 md:h-4 transition-opacity duration-200";

function navLinkClassName(isActive, isCollapsed) {
  const base =
    "relative flex items-center rounded-lg text-xs md:text-sm font-medium transition-all duration-200 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900";
  const layout = isCollapsed
    ? "justify-center p-2 md:p-2.5"
    : "gap-2 md:gap-3 px-2.5 md:px-3 py-2 md:py-2.5";
  if (isActive) {
    const activeAccent = isCollapsed
      ? ""
      : "border-l-2 border-primary-500 dark:border-primary-400 pl-2 md:pl-[10px]";
    return `${base} ${layout} ${activeAccent} bg-primary-50/90 dark:bg-primary-900/55 text-primary-700 dark:text-primary-200 font-semibold`;
  }
  return `${base} ${layout} text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-800`;
}

function SidebarLinkList({ menu, onLinkClick, isCollapsed }) {
  const location = useLocation();
  return (
    <div className="flex flex-1 flex-col min-h-0">
      <nav
        className="flex-1 min-h-0 overflow-y-auto p-3 md:p-4 pt-2 md:pt-3 space-y-0.5 md:space-y-1"
        aria-label="Main navigation"
      >
        {menu.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => onLinkClick?.()}
              aria-current={isActive ? "page" : undefined}
              aria-label={isCollapsed ? item.label : undefined}
              title={isCollapsed ? item.label : undefined}
              className={navLinkClassName(isActive, isCollapsed)}
            >
              {Icon && (
                <Icon
                  aria-hidden
                  className={`${navIconClass} ${
                    isActive
                      ? "text-primary-500 dark:text-primary-300"
                      : "text-gray-400 dark:text-gray-500 group-hover:text-gray-600 dark:group-hover:text-gray-400"
                  }`}
                />
              )}
              {!isCollapsed && <span className="truncate flex-1 min-w-0">{item.label}</span>}
              {!isCollapsed && (
                <ChevronRight
                  aria-hidden
                  className={`${navChevronClass} ${
                    isActive
                      ? "text-primary-500 dark:text-primary-300 opacity-100"
                      : "text-gray-400 dark:text-gray-500 opacity-0 group-hover:opacity-50"
                  }`}
                />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function SidebarCollapseControl({ isCollapsed, onToggleCollapse }) {
  if (!onToggleCollapse) return null;
  return (
    <button
      type="button"
      onClick={onToggleCollapse}
      title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
      className={`hidden md:flex w-full items-center text-xs md:text-sm text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900 ${
        isCollapsed ? "justify-center p-2 md:p-2.5" : "gap-2 md:gap-3 px-2.5 md:px-3 py-2 md:py-2.5"
      }`}
    >
      {isCollapsed ? (
        <ChevronRight className={`${navIconClass}`} aria-hidden />
      ) : (
        <ChevronLeft className={`${navIconClass}`} aria-hidden />
      )}
      {!isCollapsed && <span>Collapse sidebar</span>}
    </button>
  );
}

function SidebarBottomPanel({ isCollapsed, onToggleCollapse }) {
  return (
    <div className="flex-shrink-0 px-3 md:px-4 pb-2 space-y-1.5 md:space-y-2 border-t border-gray-100 dark:border-gray-800 pt-2 md:pt-3">
      <SidebarCollapseControl isCollapsed={isCollapsed} onToggleCollapse={onToggleCollapse} />
    </div>
  );
}

function SidebarFooter({ onLinkClick, isCollapsed }) {
  const { isDark, toggleDarkMode } = useDarkMode();
  return (
    <div className="p-3 md:p-4 pt-2 space-y-1.5 md:space-y-2 flex-shrink-0 border-t border-gray-100 dark:border-gray-800">
      <button
        type="button"
        onClick={toggleDarkMode}
        title={isCollapsed ? (isDark ? "Light mode" : "Dark mode") : undefined}
        className={`w-full flex items-center text-xs md:text-sm text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg font-medium transition-all duration-200 ${
          isCollapsed ? "justify-center p-2 md:p-2.5" : "gap-2 md:gap-3 px-2.5 md:px-3 py-2 md:py-2.5"
        }`}
      >
        {isDark ? <Sun className={navIconClass} /> : <Moon className={navIconClass} />}
        {!isCollapsed && <span>{isDark ? "Light Mode" : "Dark Mode"}</span>}
      </button>
      <div
        onClick={() => onLinkClick?.()}
        onKeyDown={(e) => e.key === "Enter" && onLinkClick?.()}
        role="presentation"
        className={isCollapsed ? "flex justify-center" : ""}
      >
        <LogoutButton isCollapsed={isCollapsed} />
      </div>
    </div>
  );
}

function BrandBlock({ isCollapsed }) {
  const location = useLocation();
  return (
    <div className={`p-3 md:p-4 border-b border-gray-100 dark:border-gray-700 flex items-center ${isCollapsed ? "justify-center" : "justify-between"}`}>
      <Link to={location.pathname} className="flex items-center gap-2 md:gap-3 overflow-hidden min-w-0">
        <CreatorAILogo size="xs" variant="sidebar" className="md:w-8 md:h-8 md:rounded-lg shrink-0 [&_svg]:md:w-[18px] [&_svg]:md:h-[18px]" />
        {!isCollapsed && <h2 className="text-base md:text-lg font-semibold text-gray-900 dark:text-white truncate">Creator AI</h2>}
      </Link>
    </div>
  );
}

export default function Sidebar({
  menu,
  mobileOpen,
  onCloseMobile,
  isCollapsed,
  onToggleCollapse,
}) {
  const location = useLocation();
  useEffect(() => {
    if (!mobileOpen) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") onCloseMobile?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      <aside 
        className={`hidden md:flex bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 fixed left-0 top-0 bottom-0 h-screen flex-col z-20 transition-all duration-300 group/sidebar ${
          isCollapsed ? "md:w-16 lg:w-20" : "md:w-52 lg:w-60 xl:w-64"
        }`}
      >
        <BrandBlock isCollapsed={isCollapsed} />
        
        {/* Modern Collapse Toggle */}
        <button
          onClick={onToggleCollapse}
          className="hidden md:flex absolute -right-2.5 lg:-right-3 top-1/2 -translate-y-1/2 z-50 items-center justify-center w-5 h-5 lg:w-6 lg:h-6 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full shadow-sm text-gray-400 hover:text-primary-500 dark:hover:text-primary-400 hover:border-primary-400 dark:hover:border-primary-500 hover:shadow-md hover:shadow-primary-500/10 transition-all duration-200 cursor-pointer"
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? <ChevronRight size={12} strokeWidth={3} /> : <ChevronLeft size={12} strokeWidth={3} />}
        </button>

        <div className="flex flex-1 flex-col min-h-0">
          <SidebarLinkList menu={menu} isCollapsed={isCollapsed} />
          <SidebarBottomPanel
            isCollapsed={isCollapsed}
            onToggleCollapse={onToggleCollapse}
          />
          <SidebarFooter onLinkClick={undefined} isCollapsed={isCollapsed} />
        </div>
      </aside>

      {mobileOpen && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/50 md:hidden"
            aria-label="Close menu"
            onClick={onCloseMobile}
          />
          <aside
            className="fixed left-0 top-0 bottom-0 z-50 w-[min(13.5rem,82vw)] flex flex-col bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 shadow-xl md:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Main navigation"
          >
            <div className="flex items-center justify-between p-3 border-b border-gray-100 dark:border-gray-700 flex-shrink-0">
              <Link to={location.pathname} className="flex items-center gap-2 min-w-0">
                <CreatorAILogo size="xs" variant="sidebar" />
                <h2 className="text-base font-semibold text-gray-900 dark:text-white truncate">Creator AI</h2>
              </Link>
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 dark:text-gray-400"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-1 flex-col min-h-0">
              <SidebarLinkList menu={menu} onLinkClick={onCloseMobile} isCollapsed={false} />
              <SidebarBottomPanel isCollapsed={false} />
              <SidebarFooter onLinkClick={onCloseMobile} isCollapsed={false} />
            </div>
          </aside>
        </>
      )}
    </>
  );
}
