import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  accent: { text: string; bg: string };
  /** Fills the whole tile with the accent tint instead of just the icon badge — for the one
   *  stat that deserves to stand out (e.g. a metric needing attention). */
  highlighted?: boolean;
}

/** Elevated metric tile: icon badge, bold value, label — the "16h / 79% / 3.2k" treatment. */
export function StatCard({ icon: Icon, label, value, accent, highlighted }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
      className={`rounded-3xl p-4 ${highlighted ? accent.bg : "bg-tile"}`}
    >
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${highlighted ? "bg-panel" : "bg-panel"}`}>
        <Icon className={`h-4 w-4 ${accent.text}`} strokeWidth={2.25} />
      </span>
      <p className="mt-3 text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
        {value}
      </p>
      <p className="text-xs text-neutral-500 dark:text-neutral-400">{label}</p>
    </motion.div>
  );
}
