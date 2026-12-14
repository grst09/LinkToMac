import type { SectionMeta } from "../theme/sections";

interface SectionHeaderProps {
  section: SectionMeta;
  subtitle?: string;
  trailing?: React.ReactNode;
}

/** Full-width card header for a section's content area — icon in an accent-tinted circle,
 *  title, subtitle, optional trailing toolbar content. Ported from SectionHeaderView.swift. */
export function SectionHeader({ section, subtitle, trailing }: SectionHeaderProps) {
  const Icon = section.icon;
  return (
    // No entrance animation of its own: the whole section already fades in (App.tsx), and
    // animating the header separately on top of that made every switch feel doubled.
    <div className="flex items-center gap-3 px-6 pt-5 pb-3">
      <span className={`flex h-10 w-10 items-center justify-center rounded-2xl ${section.accent.bg}`}>
        <Icon className={`h-5 w-5 ${section.accent.text}`} />
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="text-[19px] font-bold tracking-tight text-neutral-900 dark:text-neutral-100 truncate">
          {section.label}
        </h1>
        {subtitle && (
          <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">{subtitle}</p>
        )}
      </div>
      {trailing}
    </div>
  );
}
