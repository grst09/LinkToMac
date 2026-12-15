import { PiLinkSimpleBold } from "react-icons/pi";

/** App mark + name at the top of the sidebar. */
export function BrandMark({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={`flex items-center gap-2.5 px-4 pb-1 pt-4 ${collapsed ? "justify-center px-0" : ""}`}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-500 text-white shadow-soft dark:bg-blue-400 dark:text-neutral-950">
        <PiLinkSimpleBold className="h-4 w-4" />
      </span>
      {!collapsed && (
        <span className="truncate text-[15px] font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
          LinkToMac
        </span>
      )}
    </div>
  );
}
