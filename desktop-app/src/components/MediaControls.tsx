import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  PiMusicNotesFill,
  PiPauseFill,
  PiPlayFill,
  PiSkipBackFill,
  PiSkipForwardFill,
  PiSpeakerHighFill,
  PiSpeakerSlashFill,
} from "react-icons/pi";
import { phoneMediaCommand, setPhoneVolume, usePhoneControlsStore } from "../store/phoneControls";

/** "Now playing" card for whatever media app is active on the phone: art, title/artist,
 *  previous / play-pause / next, and a media-volume slider. Hidden while no phone is connected. */
export function MediaControls() {
  const controls = usePhoneControlsStore((s) => s.controls);
  if (!controls) return null;
  const media = controls.media;
  const hasMedia = !!media;

  return (
    <div className="mx-2.5 mb-2 rounded-3xl bg-panel p-3 shadow-soft">
      <div className="flex items-center gap-2.5">
        <AlbumArt base64={media?.albumArtBase64 ?? null} />
        <div className="min-w-0 flex-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${media?.title}|${media?.artist}`}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            >
              <p className="truncate text-[12.5px] font-semibold text-neutral-900 dark:text-neutral-100">
                {media?.title ?? (hasMedia ? media.appName : "Media controls")}
              </p>
              <p className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                {hasMedia ? (media.artist ?? media.appName) : "Nothing playing"}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-center gap-2">
        <TransportButton label="Previous" disabled={!hasMedia} onClick={() => phoneMediaCommand("previous")}>
          <PiSkipBackFill className="h-4 w-4" />
        </TransportButton>
        <button
          onClick={() => phoneMediaCommand("playPause")}
          disabled={!hasMedia}
          title={media?.isPlaying ? "Pause" : "Play"}
          className="press flex h-9 w-9 items-center justify-center rounded-full bg-blue-500 text-white hover:bg-blue-600 disabled:bg-tile disabled:text-neutral-400 dark:bg-blue-400 dark:text-neutral-950"
        >
          {media?.isPlaying ? <PiPauseFill className="h-4 w-4" /> : <PiPlayFill className="ml-0.5 h-4 w-4" />}
        </button>
        <TransportButton label="Next" disabled={!hasMedia} onClick={() => phoneMediaCommand("next")}>
          <PiSkipForwardFill className="h-4 w-4" />
        </TransportButton>
      </div>

      <VolumeSlider volume={controls.volume} max={controls.maxVolume} />
    </div>
  );
}

function AlbumArt({ base64 }: { base64: string | null }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-mint text-brand">
      {base64 ? (
        <img src={`data:image/jpeg;base64,${base64}`} alt="" className="h-full w-full object-cover" />
      ) : (
        <PiMusicNotesFill className="h-4.5 w-4.5" />
      )}
    </span>
  );
}

function TransportButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      className="press flex h-8 w-8 items-center justify-center rounded-full text-neutral-700 hover:bg-tile disabled:text-neutral-300 dark:text-neutral-200 dark:disabled:text-neutral-600"
    >
      {children}
    </button>
  );
}

/** Local value while dragging (incoming pushes would otherwise yank the thumb back mid-drag);
 *  sends are throttled so a drag doesn't flood the connection. */
function VolumeSlider({ volume, max }: { volume: number; max: number }) {
  const [dragValue, setDragValue] = useState<number | null>(null);
  const lastSent = useRef(0);
  const pending = useRef<number | null>(null);
  const value = dragValue ?? volume;
  const percent = max > 0 ? Math.round((value / max) * 100) : 0;

  useEffect(() => () => {
    if (pending.current !== null) window.clearTimeout(pending.current);
  }, []);

  function send(v: number, force = false) {
    const now = Date.now();
    if (pending.current !== null) window.clearTimeout(pending.current);
    if (force || now - lastSent.current > 90) {
      lastSent.current = now;
      setPhoneVolume(v);
    } else {
      pending.current = window.setTimeout(() => {
        lastSent.current = Date.now();
        setPhoneVolume(v);
      }, 90);
    }
  }

  function commit() {
    if (dragValue !== null) send(dragValue, true);
    setDragValue(null);
  }

  return (
    <div className="mt-2 flex items-center gap-2">
      {value === 0 ? (
        <PiSpeakerSlashFill className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
      ) : (
        <PiSpeakerHighFill className="h-3.5 w-3.5 shrink-0 text-neutral-500 dark:text-neutral-400" />
      )}
      <input
        type="range"
        min={0}
        max={Math.max(max, 1)}
        step={1}
        value={value}
        aria-label="Phone media volume"
        onChange={(e) => {
          const v = Number(e.target.value);
          setDragValue(v);
          send(v);
        }}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="volume-range flex-1"
        style={{ "--fill": `${percent}%` } as React.CSSProperties}
      />
      <span className="w-8 shrink-0 text-right text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
        {percent}%
      </span>
    </div>
  );
}
