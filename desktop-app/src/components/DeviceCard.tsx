import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { invoke } from "@tauri-apps/api/core";
import { PiDeviceMobileFill, PiDotsThreeBold, PiWifiHighFill } from "react-icons/pi";
import { useConnectionStore } from "../store/connection";
import { requestSection } from "../store/navigation";
import { BatteryIndicator } from "./BatteryIndicator";

/** Compact device-status card pinned above the sidebar nav list. Ported from
 *  SidebarDeviceCard.swift — connection dot color/text, device name, wifi glyph when
 *  connected, battery when known. The disconnect/reconnect toggle from the old app isn't
 *  wired up yet (the Rust server doesn't support runtime start/stop of the listener yet —
 *  see docs/PLAN.md). */
export function DeviceCard({ collapsed = false }: { collapsed?: boolean }) {
  const { status, deviceName, deviceStatus } = useConnectionStore();
  const connected = status === "connected";

  if (collapsed) {
    return (
      <div
        className="mx-2.5 mt-3 mb-3 flex items-center justify-center rounded-2xl bg-panel py-2.5 shadow-soft"
        title={`${deviceName ?? "No device"} — ${connected ? "Connected" : "Waiting to pair"}`}
      >
        <span className="relative">
          <PiDeviceMobileFill className="h-5 w-5 text-neutral-400 dark:text-neutral-500" />
          <motion.span
            className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-2 ring-panel ${
              connected ? "bg-blue-500" : "bg-neutral-400 dark:bg-neutral-600"
            }`}
            animate={{ scale: 1 }}
          />
        </span>
      </div>
    );
  }

  return (
    <div className="mx-2.5 mt-3 mb-3 rounded-3xl bg-panel p-3 shadow-soft">
      <div className="flex items-center gap-2.5">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${connected ? "bg-mint text-brand" : "bg-tile text-neutral-400"}`}>
          <PiDeviceMobileFill className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-bold text-neutral-900 dark:text-neutral-100">
            {deviceName ?? "No device"}
          </p>
          <div className="flex items-center gap-1.5">
            <motion.span
              className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-blue-500" : "bg-neutral-400 dark:bg-neutral-600"}`}
              animate={{ scale: 1 }}
            />
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
              {connected ? "Connected" : "Waiting to pair"}
            </span>
            {connected && <PiWifiHighFill className="h-3 w-3 text-neutral-400 dark:text-neutral-500" />}
          </div>
        </div>
        <DeviceMenu />
      </div>
      {connected && deviceStatus && (
        <div className="mt-1.5 pl-[50px]">
          <BatteryIndicator status={deviceStatus} />
        </div>
      )}
    </div>
  );
}

/** "…" menu on the device card: jump to This Device, or drop the connection. */
function DeviceMenu() {
  const { status, deviceId } = useConnectionStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // Scrolling the sidebar column would slide the menu under the brand row; just close it.
    const onScroll = () => setOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  const items: { label: string; onSelect: () => void; danger?: boolean }[] = [
    { label: "Device details", onSelect: () => requestSection("device") },
    { label: status === "connected" ? "Pair another phone" : "Pair a phone", onSelect: () => requestSection("device") },
  ];
  if (status === "connected" && deviceId) {
    items.push({ label: "Disconnect", danger: true, onSelect: () => invoke("disconnect_device", { id: deviceId }).catch(() => {}) });
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        title="Device options"
        className="press flex h-7 w-7 items-center justify-center rounded-full text-neutral-500 hover:bg-tile dark:text-neutral-400"
      >
        <PiDotsThreeBold className="h-4 w-4" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.1 } }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: "top right" }}
            className="absolute right-0 top-8 z-30 w-44 rounded-2xl border border-black/[0.05] bg-panel p-1 shadow-modal dark:border-white/[0.06]"
          >
            {items.map((item) => (
              <button
                key={item.label}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={`w-full rounded-xl px-3 py-1.5 text-left text-[12.5px] font-medium hover:bg-tile ${
                  item.danger ? "text-red-600 dark:text-red-400" : "text-neutral-800 dark:text-neutral-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
