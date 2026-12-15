//! Bidirectional clipboard sync, ported from `Sync/ClipboardSyncManager.swift`, plus a capped
//! history of both directions' copies for the Clipboard section's UI.
//!
//! Neither macOS nor Linux clipboard backends expose a change-notification API (confirmed by
//! the Swift code's own comment — this isn't a platform gap specific to the rewrite), so the
//! local→phone direction is a 1-second poll, same interval as the old app. The phone→local
//! direction is push-based (`clipboard.update`/`clipboard.updateImage` arrive via `dispatch.rs`).
//!
//! Images run alongside the text path rather than replacing it: arboard's clipboard is
//! either-or per read (`get_text`/`get_image` each fail if the clipboard holds the other kind),
//! so an image tick is only ever reached after the text attempt has already failed. Images are
//! carried as PNG (via the `image` crate) rather than arboard's raw RGBA `ImageData` — a
//! screenshot-sized image raw would be tens of MB over the wire; this is a one-off event, not
//! real-time like screen mirroring, so paying PNG's compression cost is the right tradeoff here.

use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use image::{ImageBuffer, ImageFormat, Rgba};
use serde::Serialize;
use tauri::Emitter;
use uuid::Uuid;

use crate::net::server::{send_to_active, AppState};
use crate::protocol::envelope::{ClipboardImageUpdatePayload, ClipboardUpdatePayload};

const POLL_INTERVAL: Duration = Duration::from_millis(750);
/// Caps the in-memory/UI history, not the sync itself — this is a browsing convenience, not a
/// durability guarantee (nothing here persists across a restart, matching `clipboard_last_synced`
/// not persisting either).
const MAX_HISTORY: usize = 100;
/// Shown in the Clipboard history list in place of actual text for an image entry — the field
/// stays a plain `String` (rather than becoming `Option<String>`) so every existing bit of
/// frontend code that reads `entry.text` (search-filtering, the fallback row) keeps working
/// unchanged for image entries too.
const IMAGE_ENTRY_LABEL: &str = "📷 Image";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClipboardEntry {
    pub id: String,
    pub text: String,
    /// PNG, base64-encoded — present only for image entries.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub image_base64: Option<String>,
    /// "mac" | "android" — which side this copy originated on.
    pub source: String,
    pub timestamp: f64,
    #[serde(default)]
    pub is_pinned: bool,
}

/// Pinned-first (each partition keeping its own newest-first order, which `history` is already
/// stored in) — the view every command/event actually hands to the frontend. `history` itself
/// stays in plain insertion order; this is computed on demand rather than maintained as the
/// stored order, so pinning/unpinning is just a flag flip, not a re-sort of the source of truth.
pub fn ordered(history: &[ClipboardEntry]) -> Vec<ClipboardEntry> {
    let mut pinned: Vec<ClipboardEntry> = history.iter().filter(|e| e.is_pinned).cloned().collect();
    let mut rest: Vec<ClipboardEntry> = history.iter().filter(|e| !e.is_pinned).cloned().collect();
    pinned.append(&mut rest);
    pinned
}

/// Records one accepted copy (already deduped by the caller) into the shared history and tells
/// the frontend. Newest-first, capped at `MAX_HISTORY` — except pinned entries, which are exempt
/// from that cap entirely (evicting the oldest *unpinned* entry instead), matching the point of
/// pinning something: it shouldn't disappear into the stack.
async fn record_history(state: &Arc<AppState>, text: String, image_base64: Option<String>, source: &str) {
    let entry = ClipboardEntry {
        id: Uuid::new_v4().to_string(),
        text,
        image_base64,
        source: source.to_string(),
        timestamp: now_millis(),
        is_pinned: false,
    };
    let history = {
        let mut history = state.clipboard_history.lock().await;
        history.insert(0, entry);
        while history.len() > MAX_HISTORY {
            let Some(idx) = history.iter().rposition(|e| !e.is_pinned) else {
                break; // everything left is pinned — let it exceed the cap rather than evict a pin
            };
            history.remove(idx);
        }
        history.clone()
    };
    let _ = state.app_handle.emit("clipboard-history-updated", ordered(&history));
}

/// Sync runs only when both the Mac's own setting and the phone's Clipboard toggle (pushed via
/// `syncSettings`) are on — previously the phone's toggle was ignored here, so the Mac kept
/// pushing copies (and recording history) for a category the user had switched off.
async fn sync_enabled(state: &AppState) -> bool {
    state.settings.lock().await.get().clipboard_sync_enabled
        && state.sync_settings.lock().await.clipboard_enabled
}

/// Sends a local copy to the phone, or parks it in `clipboard_pending` when nobody is
/// connected so `flush_pending` can deliver it on the next connection.
async fn push_or_park<T: Serialize>(state: &Arc<AppState>, message_type: &str, payload: &T) {
    match send_to_active(state, message_type, payload).await {
        Ok(()) => *state.clipboard_pending.lock().await = None,
        Err(e) => {
            tracing::debug!("clipboard: not connected, parking {} for later: {}", message_type, e);
            if let Ok(value) = serde_json::to_value(payload) {
                *state.clipboard_pending.lock().await = Some((message_type.to_string(), value));
            }
        }
    }
}

/// Decides whether an incoming copy from the phone should be applied, given a copy we parked
/// while disconnected. On reconnect both sides deliver their parked copy, so without this the
/// phone's always won (it flushes first) even when the Mac's copy was made later. Each payload's
/// `timestamp` is when the copy was *made*, so the newer one wins: an older remote copy is
/// ignored and our parked copy stays queued for `flush_pending`; a newer one replaces it.
async fn remote_copy_is_stale(state: &AppState, remote_copied_at: f64) -> bool {
    let mut pending = state.clipboard_pending.lock().await;
    let local_copied_at = pending
        .as_ref()
        .and_then(|(_, payload)| payload.get("timestamp"))
        .and_then(|t| t.as_f64());
    match local_copied_at {
        Some(local) if local > remote_copied_at => {
            tracing::info!("clipboard: ignoring older copy from phone; ours (parked) is newer");
            true
        }
        _ => {
            *pending = None;
            false
        }
    }
}

/// Called once a connection finishes its handshake.
pub async fn flush_pending(state: Arc<AppState>) {
    // Give the phone a beat to send its `syncSettings` first, so a disabled toggle is honored.
    tokio::time::sleep(Duration::from_millis(500)).await;
    if !sync_enabled(&state).await {
        return;
    }
    let pending = state.clipboard_pending.lock().await.take();
    if let Some((message_type, payload)) = pending {
        if let Err(e) = send_to_active(&state, &message_type, &payload).await {
            tracing::debug!("clipboard: flush failed, re-parking: {}", e);
            *state.clipboard_pending.lock().await = Some((message_type, payload));
        } else {
            tracing::info!("clipboard: delivered copy made while disconnected");
        }
    }
}

/// Applies a `clipboard.update` received from the phone. Sets `clipboard_last_synced` *before*
/// writing to the system clipboard so the next local poll doesn't treat this write as a new
/// local copy and echo it straight back — matches `applyRemoteUpdate`'s ordering exactly.
pub async fn apply_remote_update(state: &Arc<AppState>, text: String, copied_at: f64) {
    if !sync_enabled(state).await {
        return;
    }
    if remote_copy_is_stale(state, copied_at).await {
        return;
    }
    {
        let mut last = state.clipboard_last_synced.lock().await;
        if last.as_deref() == Some(text.as_str()) {
            return;
        }
        *last = Some(text.clone());
    }
    // The clipboard now holds text, so the image slot no longer describes it — clearing it
    // lets the same image be synced again later (otherwise copying image A, text, then image
    // A again would be silently dropped as a "duplicate").
    *state.clipboard_last_synced_image.lock().await = None;
    record_history(state, text.clone(), None, "android").await;

    let result = tokio::task::spawn_blocking({
        let text = text.clone();
        move || arboard::Clipboard::new()?.set_text(text)
    })
    .await;

    match result {
        Ok(Ok(())) => {
            tracing::info!("clipboard: applied remote update from phone: {:.40}", text);
        }
        Ok(Err(e)) => tracing::warn!("clipboard: failed to apply remote update: {}", e),
        Err(e) => tracing::warn!("clipboard: apply task panicked: {}", e),
    }
}

/// Same shape as `apply_remote_update`, for an image — see the module doc comment for why
/// images are PNG over the wire rather than arboard's raw `ImageData`.
///
/// Dedups on the *decoded pixel data*, not the PNG bytes: `run_poll_loop` below re-encodes
/// whatever's on the local clipboard through the `image` crate's own PNG encoder, independent of
/// whichever encoder the phone used, and that isn't guaranteed to produce byte-identical output
/// for the same image. Comparing PNG bytes across that round trip caused a continuous phone<->Mac
/// ping-pong: apply an image from the phone, the poll loop re-encodes it to slightly different PNG
/// bytes a moment later, sees that as "a new local change" that was never actually made, and
/// pushes it right back — repeating every second, forever.
pub async fn apply_remote_image_update(state: &Arc<AppState>, image_base64: String, copied_at: f64) {
    if !sync_enabled(state).await {
        return;
    }
    if remote_copy_is_stale(state, copied_at).await {
        return;
    }
    let png_bytes = match BASE64.decode(&image_base64) {
        Ok(bytes) => bytes,
        Err(e) => {
            tracing::warn!("clipboard: failed to decode remote image: {}", e);
            return;
        }
    };
    let decode_result = tokio::task::spawn_blocking(move || {
        image::load_from_memory(&png_bytes).map(|img| img.into_rgba8())
    })
    .await;
    let rgba = match decode_result {
        Ok(Ok(rgba)) => rgba,
        Ok(Err(e)) => {
            tracing::warn!("clipboard: failed to decode remote image: {}", e);
            return;
        }
        Err(e) => {
            tracing::warn!("clipboard: decode-image task panicked: {}", e);
            return;
        }
    };
    let (width, height) = rgba.dimensions();
    let raw_pixels = rgba.into_raw();

    {
        let mut last = state.clipboard_last_synced_image.lock().await;
        if last.as_deref() == Some(raw_pixels.as_slice()) {
            return;
        }
        *last = Some(raw_pixels.clone());
    }
    *state.clipboard_last_synced.lock().await = None;
    record_history(state, IMAGE_ENTRY_LABEL.to_string(), Some(image_base64), "android").await;

    let result = tokio::task::spawn_blocking(move || -> anyhow::Result<()> {
        arboard::Clipboard::new()?.set_image(arboard::ImageData {
            width: width as usize,
            height: height as usize,
            bytes: raw_pixels.into(),
        })?;
        Ok(())
    })
    .await;

    match result {
        Ok(Ok(())) => tracing::info!("clipboard: applied remote image update from phone"),
        Ok(Err(e)) => tracing::warn!("clipboard: failed to apply remote image update: {}", e),
        Err(e) => tracing::warn!("clipboard: apply-image task panicked: {}", e),
    }
}

/// Runs forever — spawned once at startup alongside the WebSocket server. Polling (not a
/// change-notification callback) because none exists on either target platform; see module doc.
pub async fn run_poll_loop(state: Arc<AppState>) {
    let mut last_change_count: Option<isize> = None;
    loop {
        tokio::time::sleep(POLL_INTERVAL).await;

        if !sync_enabled(&state).await {
            continue;
        }

        // Cheap "did anything change?" check before touching the clipboard's contents. Without
        // it, an image sitting on the clipboard meant copying its full pixel buffer (tens of MB
        // for a retina screenshot) and comparing it, every tick, forever.
        let change_count = pasteboard_change_count();
        if change_count.is_some() && change_count == last_change_count {
            continue;
        }
        last_change_count = change_count;

        let text_result = tokio::task::spawn_blocking(|| arboard::Clipboard::new()?.get_text()).await;
        match text_result {
            Ok(Ok(text)) if !text.is_empty() => {
                {
                    let mut last = state.clipboard_last_synced.lock().await;
                    if last.as_deref() == Some(text.as_str()) {
                        continue;
                    }
                    *last = Some(text.clone());
                }
                *state.clipboard_last_synced_image.lock().await = None;
                record_history(&state, text.clone(), None, "mac").await;

                tracing::info!("clipboard: local change detected, pushing to phone: {:.40}", text);
                let payload = ClipboardUpdatePayload {
                    text,
                    source_device_id: state.identity.device_id.clone(),
                    timestamp: now_millis(),
                };
                push_or_park(&state, "clipboard.update", &payload).await;
                continue;
            }
            Ok(Ok(_empty)) => continue,
            // Not text (could be an image, or nothing) — fall through to check for an image
            // below rather than giving up on this tick.
            Ok(Err(_)) => {}
            Err(e) => {
                tracing::warn!("clipboard: poll task panicked: {}", e);
                continue;
            }
        }

        // Read the clipboard's raw pixels first and dedup on *those* — before paying for a PNG
        // encode that would just get thrown away on every unchanged tick, and before the dedup
        // check itself could be defeated by two encodes of the same pixels not being byte-
        // identical (see `apply_remote_image_update`'s doc comment for why that's not
        // hypothetical: it's exactly what caused the phone<->Mac ping-pong this replaced).
        let read_result =
            tokio::task::spawn_blocking(|| -> anyhow::Result<Option<(u32, u32, Vec<u8>)>> {
                let image = match arboard::Clipboard::new()?.get_image() {
                    Ok(image) => image,
                    // No image either — not an error worth logging every second.
                    Err(_) => return Ok(None),
                };
                Ok(Some((image.width as u32, image.height as u32, image.bytes.into_owned())))
            })
            .await;

        let (width, height, raw_pixels) = match read_result {
            Ok(Ok(Some(data))) => data,
            Ok(Ok(None)) => continue,
            Ok(Err(e)) => {
                tracing::warn!("clipboard: failed to read local image: {}", e);
                continue;
            }
            Err(e) => {
                tracing::warn!("clipboard: read-image task panicked: {}", e);
                continue;
            }
        };

        {
            let mut last = state.clipboard_last_synced_image.lock().await;
            if last.as_deref() == Some(raw_pixels.as_slice()) {
                continue;
            }
            *last = Some(raw_pixels.clone());
        }
        *state.clipboard_last_synced.lock().await = None;

        let encode_result = tokio::task::spawn_blocking(move || -> anyhow::Result<Vec<u8>> {
            let buffer: ImageBuffer<Rgba<u8>, _> = ImageBuffer::from_raw(width, height, raw_pixels)
                .ok_or_else(|| anyhow::anyhow!("clipboard image had inconsistent dimensions"))?;
            let mut png_bytes = Vec::new();
            buffer.write_to(&mut std::io::Cursor::new(&mut png_bytes), ImageFormat::Png)?;
            Ok(png_bytes)
        })
        .await;

        let png_bytes = match encode_result {
            Ok(Ok(bytes)) => bytes,
            Ok(Err(e)) => {
                tracing::warn!("clipboard: failed to encode local image: {}", e);
                continue;
            }
            Err(e) => {
                tracing::warn!("clipboard: encode-image task panicked: {}", e);
                continue;
            }
        };
        let image_base64 = BASE64.encode(&png_bytes);
        record_history(&state, IMAGE_ENTRY_LABEL.to_string(), Some(image_base64.clone()), "mac").await;

        tracing::info!("clipboard: local image change detected, pushing to phone ({} bytes)", png_bytes.len());
        let payload = ClipboardImageUpdatePayload {
            image_base64,
            source_device_id: state.identity.device_id.clone(),
            timestamp: now_millis(),
        };
        push_or_park(&state, "clipboard.updateImage", &payload).await;
    }
}

#[cfg(target_os = "macos")]
fn pasteboard_change_count() -> Option<isize> {
    #[allow(unused_unsafe)]
    let count = unsafe { objc2_app_kit::NSPasteboard::generalPasteboard().changeCount() };
    Some(count)
}

#[cfg(not(target_os = "macos"))]
fn pasteboard_change_count() -> Option<isize> {
    None
}

fn now_millis() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as f64)
        .unwrap_or(0.0)
}
