import { motion } from "framer-motion";
import { PiDeviceMobileFill, PiWifiHighFill } from "react-icons/pi";
import { useConnectionStore } from "../store/connection";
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
      </div>
      {connected && deviceStatus && (
        <div className="mt-1.5 pl-[50px]">
          <BatteryIndicator status={deviceStatus} />
        </div>
      )}
    </div>
  );
}
