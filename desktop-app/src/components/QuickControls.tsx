import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PiCaretDownBold, PiHeadphonesFill, PiMoonFill } from "react-icons/pi";
import { setPhoneDnd, usePhoneControlsStore } from "../store/phoneControls";

const STORAGE_KEY = "linktomac:quick-controls-open";

/** Collapsible "Quick controls" panel: the phone's Do Not Disturb toggle and which headphones
 *  are connected to it (status only — Android doesn't let apps move headphones between devices
 *  reliably). Hidden entirely while no phone is connected. */
export function QuickControls() {
  const controls = usePhoneControlsStore((s) => s.controls);
  const [open, setOpen] = useState(() => localStorage.getItem(STORAGE_KEY) !== "0");
  if (!controls) return null;

  function toggleOpen() {
    const next = !open;
    localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    setOpen(next);
  }

  const dndOn = controls.dndEnabled;
  return (
    <div className="mx-2.5 mb-3 rounded-3xl bg-panel p-2 shadow-soft">
      <button
        onClick={toggleOpen}
        className="press flex w-full items-center gap-1.5 rounded-xl px-1.5 py-1 text-left text-[12px] font-semibold text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200"
      >
        <PiCaretDownBold
          className={`h-3 w-3 transition-transform duration-200 ${open ? "" : "-rotate-90"}`}
          style={{ transitionTimingFunction: "var(--ease-out-quint)" }}
        />
        Quick controls
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-1.5 pt-1.5">
              <button
                onClick={() => setPhoneDnd(!dndOn)}
                disabled={!controls.dndAvailable}
                title={controls.dndAvailable ? undefined : "Grant notification access on the phone to control Do Not Disturb"}
                className={`press flex w-full items-center gap-2.5 rounded-2xl p-2 text-left transition-colors duration-200 disabled:opacity-50 ${
                  dndOn ? "bg-mint" : "bg-tile hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${
                    dndOn ? "bg-blue-500 text-white dark:bg-blue-400 dark:text-neutral-950" : "bg-panel text-neutral-500"
                  }`}
                >
                  <PiMoonFill className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold text-neutral-900 dark:text-neutral-100">
                    Do Not Disturb
                  </span>
                  <span className="block text-[11px] text-neutral-500 dark:text-neutral-400">
                    {dndOn ? "On for your phone" : "Off"}
                  </span>
                </span>
                <Switch on={dndOn} />
              </button>

              <div className="flex items-center gap-2.5 rounded-2xl p-2">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    controls.audioDevice ? "bg-mint text-brand" : "bg-tile text-neutral-400"
                  }`}
                >
                  <PiHeadphonesFill className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold text-neutral-900 dark:text-neutral-100">
                    {controls.audioDevice ?? "No headphones"}
                  </span>
                  <span className="block text-[11px] text-neutral-500 dark:text-neutral-400">
                    {controls.audioDevice ? "Connected to your phone" : "Phone is using its speaker"}
                  </span>
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Switch({ on }: { on: boolean }) {
  return (
    <span
      className={`relative h-[18px] w-8 shrink-0 rounded-full transition-colors duration-200 ${
        on ? "bg-blue-500 dark:bg-blue-400" : "bg-neutral-300 dark:bg-neutral-600"
      }`}
    >
      <span
        className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
          on ? "translate-x-[16px]" : "translate-x-[2px]"
        }`}
        style={{ transitionTimingFunction: "var(--ease-out-quint)" }}
      />
    </span>
  );
}
