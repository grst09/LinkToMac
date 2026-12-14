// Solid (Phosphor "Fill" weight) icons rather than lucide's stroke-only outlines — the sidebar
// used to read as a column of hollow line-art glyphs; these are actual filled silhouettes, the
// same shift a reference screenshot of a solid-icon sidebar (Superhuman-style) called for. Scoped
// to just the sidebar's own icon set — everywhere else in the app keeps its existing lucide icons.
import {
  PiBellFill,
  PiChatCircleFill,
  PiImageFill,
  PiFolderFill,
  PiUsersFill,
  PiScreencastFill,
  PiDeviceMobileFill,
  PiNoteFill,
  PiClipboardTextFill,
  PiGearSixFill,
} from "react-icons/pi";
import type { IconType } from "react-icons";

export type SectionId =
  | "notifications"
  | "messages"
  | "photos"
  | "files"
  | "contacts"
  | "notes"
  | "clipboard"
  | "mirroring"
  | "device"
  | "settings";

export interface SectionMeta {
  id: SectionId;
  label: string;
  icon: IconType;
  /** Matches the accent colors already established in the old SwiftUI app's SectionHeaderView
   *  usages (orange notifications, blue messages/files, purple photos/contacts) — carried
   *  forward rather than reinvented. Screen Mirroring / This Device / Settings didn't have an
   *  established color there, so those are new picks. */
  accent: {
    text: string;
    bg: string;
    ring: string;
  };
}

// Tailwind's scanner needs literal class strings (not template-interpolated ones) to include
// them in the build, so each accent is spelled out in full rather than generated from a hue name.
export const ACCENTS = {
  /** The app's single brand accent — forest green on a mint tile, like the design reference. */
  brand: {
    text: "text-brand",
    bg: "bg-mint",
    ring: "ring-brand/20",
  },
  orange: {
    text: "text-orange-500 dark:text-orange-400",
    bg: "bg-orange-500/10 dark:bg-orange-400/10",
    ring: "ring-orange-500/20",
  },
  blue: {
    text: "text-blue-500 dark:text-blue-400",
    bg: "bg-blue-500/10 dark:bg-blue-400/10",
    ring: "ring-blue-500/20",
  },
  purple: {
    text: "text-purple-500 dark:text-purple-400",
    bg: "bg-purple-500/10 dark:bg-purple-400/10",
    ring: "ring-purple-500/20",
  },
  teal: {
    text: "text-teal-500 dark:text-teal-400",
    bg: "bg-teal-500/10 dark:bg-teal-400/10",
    ring: "ring-teal-500/20",
  },
  emerald: {
    text: "text-emerald-500 dark:text-emerald-400",
    bg: "bg-emerald-500/10 dark:bg-emerald-400/10",
    ring: "ring-emerald-500/20",
  },
  slate: {
    text: "text-slate-500 dark:text-slate-400",
    bg: "bg-slate-500/10 dark:bg-slate-400/10",
    ring: "ring-slate-500/20",
  },
  amber: {
    text: "text-amber-500 dark:text-amber-400",
    bg: "bg-amber-500/10 dark:bg-amber-400/10",
    ring: "ring-amber-500/20",
  },
  green: {
    text: "text-green-500 dark:text-green-400",
    bg: "bg-green-500/10 dark:bg-green-400/10",
    ring: "ring-green-500/20",
  },
  cyan: {
    text: "text-cyan-500 dark:text-cyan-400",
    bg: "bg-cyan-500/10 dark:bg-cyan-400/10",
    ring: "ring-cyan-500/20",
  },
} as const;

export const SECTIONS: SectionMeta[] = [
  { id: "notifications", label: "Notifications", icon: PiBellFill, accent: ACCENTS.brand },
  { id: "messages", label: "Messages", icon: PiChatCircleFill, accent: ACCENTS.brand },
  { id: "photos", label: "Photos", icon: PiImageFill, accent: ACCENTS.brand },
  { id: "files", label: "Files", icon: PiFolderFill, accent: ACCENTS.brand },
  { id: "contacts", label: "Contacts", icon: PiUsersFill, accent: ACCENTS.brand },
  { id: "notes", label: "Notes", icon: PiNoteFill, accent: ACCENTS.brand },
  { id: "clipboard", label: "Clipboard", icon: PiClipboardTextFill, accent: ACCENTS.brand },
  { id: "mirroring", label: "Screen Mirroring", icon: PiScreencastFill, accent: ACCENTS.brand },
  { id: "device", label: "This Device", icon: PiDeviceMobileFill, accent: ACCENTS.brand },
];

export const SETTINGS_SECTION: SectionMeta = {
  id: "settings",
  label: "Settings",
  icon: PiGearSixFill,
  accent: ACCENTS.brand,
};

export const ALL_SECTIONS: SectionMeta[] = [...SECTIONS, SETTINGS_SECTION];

export function sectionMeta(id: SectionId): SectionMeta {
  return ALL_SECTIONS.find((s) => s.id === id) ?? SETTINGS_SECTION;
}
