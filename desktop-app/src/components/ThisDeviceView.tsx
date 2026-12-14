import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { AnimatePresence, motion } from "framer-motion";
import {
  Battery,
  BatteryCharging,
  CheckCircle2,
  ChevronRight,
  Clipboard as ClipboardIcon,
  Laptop,
  Link2,
  QrCode,
  Smartphone,
  Unlink2,
  Wifi,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import QRCode from "qrcode";
import { SectionHeader } from "./SectionHeader";
import { StatCard } from "./StatCard";
import { AnimatedListRow } from "./AnimatedListRow";
import { ToggleRow } from "./SettingsView";
import { sectionMeta } from "../theme/sections";
import { useConnectionStore } from "../store/connection";
import { requestSection } from "../store/navigation";

interface PairingQrPayload {
  host: string;
  port: number;
  pairingToken: string;
  macDeviceId: string;
}

interface PairedDeviceSummary {
  id: string;
  device_name: string;
  paired_at: string;
  is_active: boolean;
}

/** "This Device" section: live connection status, pairing QR flow, and the list of
 *  previously-paired phones with a way to forget one. Combines what the old Swift app split
 *  across DeviceStatusView.swift (status) and MenuBarView.swift (pairing + device list) — this
 *  app doesn't have a menu-bar tray popover yet (later-phase work), so both live here for now. */
export function ThisDeviceView() {
  const { status, deviceName, deviceStatus } = useConnectionStore();
  const revision = useConnectionStore((s) => s.revision);
  const connected = status === "connected";

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [pairingStatus, setPairingStatus] = useState<"waiting" | "success" | "failed">("waiting");
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<PairedDeviceSummary[]>([]);
  const [discoveryEnabled, setDiscoveryEnabled] = useState(true);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    invoke<boolean>("get_discovery_enabled").then(setDiscoveryEnabled);
  }, []);

  // Optimistic, like every other toggle in this app (see SettingsView's ToggleRow usages) —
  // reverted if the backend call fails.
  async function toggleDiscovery(enabled: boolean) {
    setDiscoveryEnabled(enabled);
    try {
      await invoke("set_discovery_enabled", { enabled });
    } catch (e) {
      setDiscoveryEnabled(!enabled);
      setError(String(e));
    }
  }

  const refreshDevices = useCallback(() => {
    invoke<PairedDeviceSummary[]>("list_paired_devices")
      .then(setDevices)
      .catch((e) => setError(String(e)));
  }, []);

  // Once `connection` store flips to connected (the "paired" event) while the modal is open,
  // show a brief success state before dismissing — an instant close would flash past too fast
  // for the checkmark to actually register.
  useEffect(() => {
    if (connected && qrDataUrl) {
      setPairingStatus("success");
      closeTimerRef.current = setTimeout(() => setQrDataUrl(null), 1200);
      return () => {
        if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      };
    }
  }, [connected, qrDataUrl]);

  // A rejected handshake (stale/expired/reused pairing token) — shown as a failure state and,
  // unlike success, does NOT auto-close: the user needs to see it went wrong and decide whether
  // to retry (a fresh "Pair New Device" click) or cancel.
  useEffect(() => {
    if (!qrDataUrl) return;
    const unlisten = listen("pairing-failed", () => setPairingStatus("failed"));
    return () => {
      unlisten.then((fn) => fn());
    };
  }, [qrDataUrl]);

  useEffect(() => {
    if (!qrDataUrl) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setQrDataUrl(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [qrDataUrl]);

  useEffect(() => {
    refreshDevices();
  }, [refreshDevices, revision]);

  async function beginPairing() {
    setError(null);
    setPairingStatus("waiting");
    try {
      // Pairing a new device needs an actual reachable listening socket — a QR code pointing at
      // a closed port would just fail to connect with no clear reason why. Deliberately starting
      // this flow is exactly the kind of "I want to be reachable right now" action discovery-off
      // exists to gate, so turn it back on rather than leaving the user to guess.
      if (!discoveryEnabled) await toggleDiscovery(true);
      const payload = await invoke<PairingQrPayload>("begin_pairing");
      const dataUrl = await QRCode.toDataURL(JSON.stringify(payload), {
        width: 280,
        margin: 1,
      });
      setQrDataUrl(dataUrl);
    } catch (e) {
      setError(String(e));
    }
  }

  async function forget(id: string) {
    try {
      await invoke("forget_device", { id });
      refreshDevices();
    } catch (e) {
      setError(String(e));
    }
  }

  /** Severs the live connection without forgetting the pairing — the "disconnected" event this
   *  triggers (see net/server.rs's `disconnect_device`) updates `useConnectionStore` on its own,
   *  same as any other disconnect, so no local state update is needed here beyond the error path. */
  async function disconnect(id: string) {
    try {
      await invoke("disconnect_device", { id });
    } catch (e) {
      setError(String(e));
    }
  }

  return (
    <div className="flex h-full flex-col">
      <SectionHeader section={sectionMeta("device")} subtitle={deviceName ?? undefined} />

      <div className="flex-1 overflow-y-auto p-6">
        <HeroCard
          connected={connected}
          deviceName={deviceName}
          discoveryEnabled={discoveryEnabled}
          onPair={beginPairing}
        />

        {connected && (
          <div className="mt-4 grid grid-cols-3 gap-3">
            <StatCard
              icon={deviceStatus?.isCharging ? BatteryCharging : Battery}
              label="Battery"
              value={deviceStatus ? `${deviceStatus.batteryPercent}%` : "—"}
              accent={{ text: "text-brand", bg: "bg-mint" }}
            />
            <StatCard
              icon={Wifi}
              label="Connection"
              value="Wi-Fi"
              accent={{ text: "text-brand", bg: "bg-mint" }}
            />
            <StatCard
              icon={CheckCircle2}
              label="Status"
              value="Paired"
              accent={{ text: "text-brand", bg: "bg-mint" }}
            />
          </div>
        )}


        <div className="mt-6">
          <ToggleRow
            label="Discoverable"
            detail={
              discoveryEnabled
                ? "Your Mac advertises itself on the network and accepts reconnections. Turn off when you don't want it reachable."
                : "Off — your Mac isn't advertising itself and won't accept new connections, even from an already-paired phone."
            }
            checked={discoveryEnabled}
            onChange={toggleDiscovery}
          />
        </div>

        <div className="mt-8">
          <h2 className="mb-2 text-[15px] font-bold text-neutral-900 dark:text-neutral-100">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-2 rounded-panel bg-panel p-2 shadow-soft">
            <QuickActionCard
              icon={ClipboardIcon}
              label="Clipboard"
              detail="View sync history"
              onClick={() => requestSection("clipboard")}
            />
            <QuickActionCard
              icon={QrCode}
              label="Pair New Device"
              detail="Scan a QR code"
              onClick={beginPairing}
            />
          </div>

          {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
        </div>

        <div className="mt-8">
          <h2 className="mb-2 text-[15px] font-bold text-neutral-900 dark:text-neutral-100">
            Paired devices
          </h2>
          {devices.length === 0 ? (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">No paired devices yet.</p>
          ) : (
            <ul className="space-y-1.5">
              <AnimatePresence>
                {devices.map((d, i) => (
                  <PairedDeviceRow
                    key={d.id}
                    device={d}
                    index={i}
                    onForget={() => forget(d.id)}
                    onDisconnect={() => disconnect(d.id)}
                  />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>

      <AnimatePresence>
        {qrDataUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setQrDataUrl(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-8"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="flex w-[360px] flex-col items-center gap-5 rounded-3xl border border-black/[0.04] dark:border-white/[0.05] bg-panel p-8 shadow-soft-hover"
            >
              <div className="text-center">
                <p className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Pair New Device</p>
                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  Scan this with the LinkToMac app on your phone.
                </p>
              </div>

              <img src={qrDataUrl} alt="Pairing QR code" className="h-[280px] w-[280px] rounded-lg" />

              <PairingStatusLine status={pairingStatus} />

              <button
                onClick={() => setQrDataUrl(null)}
                className="rounded-lg bg-black/[0.04] px-4 py-1.5 text-sm font-medium text-neutral-600 hover:bg-black/[0.07] dark:bg-white/10 dark:text-neutral-300 dark:hover:bg-white/15 transition-colors"
              >
                Cancel
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PairingStatusLine({ status }: { status: "waiting" | "success" | "failed" }) {
  if (status === "success") {
    return (
      <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
        <CheckCircle2 className="h-4 w-4" />
        Paired!
      </p>
    );
  }
  if (status === "failed") {
    return (
      <p className="flex items-center gap-1.5 text-sm font-medium text-red-500 dark:text-red-400">
        <XCircle className="h-4 w-4" />
        Pairing failed — try again
      </p>
    );
  }
  return (
    <p className="flex items-center gap-1.5 text-sm font-medium text-neutral-500 dark:text-neutral-400">
      <span className="h-1.5 w-1.5 rounded-full bg-neutral-400 animate-pulse" />
      Waiting to pair…
    </p>
  );
}

function HeroCard({
  connected,
  deviceName,
  discoveryEnabled,
  onPair,
}: {
  connected: boolean;
  deviceName: string | null;
  discoveryEnabled: boolean;
  onPair: () => void;
}) {
  const statusLabel = connected ? "Connected" : discoveryEnabled ? "Waiting to pair" : "Discovery off";
  return (
    <div
      className={`relative flex items-center gap-6 overflow-hidden rounded-panel px-8 py-7 transition-colors duration-300 ${
        connected ? "bg-mint" : "bg-tile"
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
          {connected ? "Linked to your Mac" : "No phone linked"}
        </p>
        <p className="mt-1 truncate text-[26px] font-bold leading-tight tracking-tight text-brand-ink dark:text-neutral-50">
          {connected ? (deviceName ?? "Your phone") : "Link your phone"}
        </p>
        <StatusPill connected={connected} label={statusLabel} />
        {!connected && (
          <p className="mt-2 max-w-sm text-xs text-neutral-600 dark:text-neutral-400">
            {discoveryEnabled
              ? "Scan a QR code from the LinkToMac app, or open the app on a phone you've already paired."
              : "Your Mac isn't reachable right now — turn Discoverable back on below to pair or reconnect."}
          </p>
        )}
        {!connected && discoveryEnabled && (
          <button
            onClick={onPair}
            className="press mt-4 rounded-full bg-blue-500 px-5 py-2 text-[13px] font-semibold text-white hover:bg-blue-600"
          >
            Pair a phone
          </button>
        )}
      </div>
      <DevicesArt connected={connected} />
    </div>
  );
}

/** Text + dot that cross-fades when the status changes — a one-time transition, never a loop. */
function StatusPill({ connected, label }: { connected: boolean; label: string }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={label}
        initial={{ opacity: 0, y: 3 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -3 }}
        transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
        className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
          connected
            ? "bg-white/70 text-blue-600 dark:bg-black/20 dark:text-blue-300"
            : "bg-panel text-neutral-500 dark:text-neutral-400"
        }`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-blue-500 dark:bg-blue-400" : "bg-neutral-400"}`} />
        {label}
      </motion.span>
    </AnimatePresence>
  );
}

/** Static illustration: a laptop panel with the phone overlapping its corner, like a product
 *  shot. Deliberately has no idle animation — only the check badge pops in once on connect. */
function DevicesArt({ connected }: { connected: boolean }) {
  return (
    <div className="relative mr-2 hidden h-[120px] w-[190px] shrink-0 sm:block" aria-hidden>
      <div className="absolute left-0 top-2 flex h-[92px] w-[140px] items-center justify-center rounded-2xl bg-panel shadow-soft">
        <Laptop className={`h-10 w-10 ${connected ? "text-brand" : "text-neutral-400"}`} strokeWidth={1.5} />
      </div>
      <div className="absolute bottom-0 right-2 flex h-[100px] w-[62px] items-center justify-center rounded-[18px] bg-panel shadow-soft-hover">
        <Smartphone className={`h-7 w-7 ${connected ? "text-brand" : "text-neutral-400"}`} strokeWidth={1.5} />
      </div>
      <AnimatePresence>
        {connected && (
          <motion.span
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ type: "spring", duration: 0.35, bounce: 0.25 }}
            className="absolute right-0 top-0 flex h-8 w-8 items-center justify-center rounded-full bg-blue-500 text-white shadow-soft"
          >
            <CheckCircle2 className="h-4.5 w-4.5" strokeWidth={2.5} />
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

function QuickActionCard({
  icon: Icon,
  label,
  detail,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="press group flex items-center gap-3 rounded-2xl p-2 text-left hover:bg-tile"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-tile text-neutral-800 transition-colors group-hover:bg-mint group-hover:text-brand dark:text-neutral-200">
        <Icon className="h-5 w-5" strokeWidth={1.9} />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-neutral-900 dark:text-neutral-100">{label}</span>
        <span className="block text-xs text-neutral-500 dark:text-neutral-400">{detail}</span>
      </span>
    </button>
  );
}

function PairedDeviceRow({
  device,
  index,
  onForget,
  onDisconnect,
}: {
  device: PairedDeviceSummary;
  index: number;
  onForget: () => void;
  onDisconnect: () => void;
}) {
  // Guards against a second click queuing a second close frame on the same connection before
  // the `disconnected` event's revision bump has re-fetched `is_active: false` — the Rust side
  // now tears the connection down cleanly either way (see net/server.rs), but there's no reason
  // to send a redundant close, and disabling makes the click feel like it did something instead
  // of appearing to no-op until the list refreshes.
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    if (!device.is_active) setDisconnecting(false);
  }, [device.is_active]);

  return (
    <AnimatedListRow
      index={index}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="flex items-center gap-3 rounded-3xl border border-black/[0.04] dark:border-white/[0.05] bg-panel px-3 py-2.5 shadow-soft"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tile">
        <Smartphone className="h-4 w-4 text-neutral-400" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-neutral-800 dark:text-neutral-200">
          {device.device_name}
        </p>
        <p className="text-xs text-neutral-400 dark:text-neutral-500">Android</p>
      </div>
      {device.is_active ? (
        <button
          onClick={() => {
            setDisconnecting(true);
            onDisconnect();
          }}
          disabled={disconnecting}
          title="Disconnect this device"
          className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 hover:bg-emerald-500/20 disabled:opacity-60 dark:text-emerald-400 transition-colors"
        >
          <Link2 className="h-3 w-3" />
          {disconnecting ? "Disconnecting…" : "Connected"}
        </button>
      ) : (
        <span className="flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-600 dark:text-red-400">
          <Unlink2 className="h-3 w-3" />
          Disconnected
        </span>
      )}
      <button
        onClick={onForget}
        title="Forget this device"
        className="text-neutral-400 hover:text-red-500 transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
      <ChevronRight className="h-4 w-4 text-neutral-300 dark:text-neutral-600" />
    </AnimatedListRow>
  );
}
