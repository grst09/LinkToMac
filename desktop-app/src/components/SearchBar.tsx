import { Search } from "lucide-react";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Lets a caller add keyboard-nav (arrow keys, Enter, …) on top of normal typing, without
   *  every SearchBar user needing to know about it — optional, so existing call sites are
   *  unaffected. */
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  inputRef?: React.Ref<HTMLInputElement>;
}

/** Reusable search field above a list — ported from SearchBarView.swift. */
export function SearchBar({ value, onChange, placeholder, onKeyDown, inputRef }: SearchBarProps) {
  return (
    <div className="relative px-3 py-2">
      <Search className="pointer-events-none absolute left-6.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className="w-full rounded-full bg-tile py-2 pl-9 pr-3 text-[13px] text-neutral-900 transition-shadow dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
      />
    </div>
  );
}
