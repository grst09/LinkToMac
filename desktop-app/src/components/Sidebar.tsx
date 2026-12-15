import { motion } from "framer-motion";
import { PiSidebarSimpleFill } from "react-icons/pi";
import { SECTIONS, SETTINGS_SECTION, type SectionId, type SectionMeta } from "../theme/sections";
import { DeviceCard } from "./DeviceCard";
import { QuickControls } from "./QuickControls";
import { MediaControls } from "./MediaControls";
import { BrandMark } from "./BrandMark";
import { useSidebarStore, toggleSidebarCollapsed } from "../store/sidebar";

interface SidebarProps {
  selection: SectionId;
  onSelect: (id: SectionId) => void;
}

const EXPANDED_WIDTH = 252;
const COLLAPSED_WIDTH = 60;

/** Sidebar: device card, nav list, Settings pinned at the bottom, collapse toggle beneath it.
 *  Ported from MainWindowView.swift's NavigationSplitView sidebar column. */
export function Sidebar({ selection, onSelect }: SidebarProps) {
  const collapsed = useSidebarStore((s) => s.collapsed);

  return (
    <motion.nav
      animate={{ width: collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH }}
      transition={{ type: "spring", duration: 0.32, bounce: 0 }}
      className="flex h-full shrink-0 flex-col overflow-hidden bg-canvas"
    >
      <BrandMark collapsed={collapsed} />

      {/* Everything between the brand and the pinned Settings row scrolls as one column, so the
          extra panels never squeeze the navigation on a short window. */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <DeviceCard collapsed={collapsed} />
        {!collapsed && <QuickControls />}

        {!collapsed && (
          <p className="px-5 pb-1 pt-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">Navigation</p>
        )}
        <ul className="space-y-0.5 px-2.5 pb-3">
          {SECTIONS.map((section) => (
            <NavItem
              key={section.id}
              section={section}
              active={selection === section.id}
              collapsed={collapsed}
              onClick={() => onSelect(section.id)}
            />
          ))}
        </ul>

        {!collapsed && <MediaControls />}
      </div>

      <div className="space-y-0.5 px-2.5 py-2.5">
        <NavItem
          section={SETTINGS_SECTION}
          active={selection === "settings"}
          collapsed={collapsed}
          onClick={() => onSelect("settings")}
        />
        <button
          onClick={toggleSidebarCollapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={`press flex w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left text-[13px] font-medium text-neutral-500 dark:text-neutral-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] ${
            collapsed ? "justify-center" : ""
          }`}
        >
          {/* One solid icon, mirrored for "expand" — Phosphor doesn't have separate
              open/close-sidebar glyphs the way lucide's PanelLeftOpen/PanelLeftClose did, but a
              horizontal flip reproduces the same directional cue. */}
          <span className="flex h-8 w-8 shrink-0 items-center justify-center">
            <PiSidebarSimpleFill className={`h-4 w-4 ${collapsed ? "scale-x-[-1]" : ""}`} />
          </span>
          {!collapsed && <span className="truncate">Collapse</span>}
        </button>
      </div>
    </motion.nav>
  );
}

function NavItem({
  section,
  active,
  collapsed,
  onClick,
}: {
  section: SectionMeta;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}) {
  const Icon = section.icon;
  return (
    <li>
      <button
        onClick={onClick}
        title={collapsed ? section.label : undefined}
        className={`press relative flex w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left text-[13px] font-medium ${
          collapsed ? "justify-center" : ""
        } ${
          active
            ? "text-neutral-900 dark:text-neutral-50"
            : "text-neutral-600 dark:text-neutral-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
        }`}
      >
        {active && (
          // The selected row is a white panel that glides between items — same "panel on
          // canvas" language as the content area. No bounce: navigation should feel precise.
          <motion.span
            layoutId="nav-active"
            className="absolute inset-0 rounded-2xl bg-panel shadow-soft"
            transition={{ type: "spring", duration: 0.3, bounce: 0 }}
          />
        )}
        <span
          className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${
            active ? "bg-blue-500 text-white dark:bg-blue-400 dark:text-neutral-950" : ""
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
        {!collapsed && <span className="relative truncate">{section.label}</span>}
      </button>
    </li>
  );
}
