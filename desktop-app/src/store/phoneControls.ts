import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export interface NowPlaying {
  appName: string;
  title?: string | null;
  artist?: string | null;
  isPlaying: boolean;
  albumArtBase64?: string | null;
}

/** Mirrors `PhoneControlsPayload` — pushed by the phone whenever DND, headphones, playback or
 *  media volume changes. `null` while no phone is connected. */
export interface PhoneControls {
  dndEnabled: boolean;
  dndAvailable: boolean;
  audioDevice?: string | null;
  media?: NowPlaying | null;
  volume: number;
  maxVolume: number;
}

interface PhoneControlsState {
  controls: PhoneControls | null;
}

export const usePhoneControlsStore = create<PhoneControlsState>(() => ({ controls: null }));

let initialized = false;

export function initPhoneControlsListeners() {
  if (initialized) return;
  initialized = true;
  invoke<PhoneControls | null>("get_phone_controls").then((controls) => usePhoneControlsStore.setState({ controls }));
  listen<PhoneControls | null>("phone-controls", (event) => usePhoneControlsStore.setState({ controls: event.payload }));
}

function patch(update: Partial<PhoneControls>) {
  usePhoneControlsStore.setState((s) => (s.controls ? { controls: { ...s.controls, ...update } } : s));
}

/** Optimistic: the toggle flips immediately; the phone's confirming push follows a beat later
 *  (and corrects it if the phone refused). */
export async function setPhoneDnd(enabled: boolean) {
  patch({ dndEnabled: enabled });
  await invoke("set_phone_dnd", { enabled }).catch(() => {});
}

export async function phoneMediaCommand(action: "playPause" | "next" | "previous") {
  const media = usePhoneControlsStore.getState().controls?.media;
  if (action === "playPause" && media) patch({ media: { ...media, isPlaying: !media.isPlaying } });
  await invoke("phone_media_command", { action }).catch(() => {});
}

export async function setPhoneVolume(volume: number) {
  patch({ volume });
  await invoke("set_phone_volume", { volume }).catch(() => {});
}
