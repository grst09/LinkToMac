//! The Mac sidebar's quick controls: read the phone's last-pushed state, and send the three
//! actions it offers (Do Not Disturb, media transport, media volume) back to the phone.

use std::sync::Arc;

use crate::net::server::{send_to_active, AppState};
use crate::protocol::envelope::{MediaCommandPayload, PhoneControlsPayload, SetDndPayload, SetVolumePayload};

#[tauri::command]
pub async fn get_phone_controls(state: tauri::State<'_, Arc<AppState>>) -> Result<Option<PhoneControlsPayload>, String> {
    Ok(state.phone_controls.lock().await.clone())
}

#[tauri::command]
pub async fn set_phone_dnd(state: tauri::State<'_, Arc<AppState>>, enabled: bool) -> Result<(), String> {
    tracing::info!("controls: set DND {enabled}");
    send_to_active(&state, "controls.setDnd", &SetDndPayload { enabled })
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn phone_media_command(state: tauri::State<'_, Arc<AppState>>, action: String) -> Result<(), String> {
    if !matches!(action.as_str(), "playPause" | "next" | "previous") {
        return Err(format!("unknown media action: {action}"));
    }
    tracing::info!("controls: media {action}");
    send_to_active(&state, "media.command", &MediaCommandPayload { action })
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn set_phone_volume(state: tauri::State<'_, Arc<AppState>>, volume: i64) -> Result<(), String> {
    tracing::info!("controls: volume {volume}");
    send_to_active(&state, "media.setVolume", &SetVolumePayload { volume })
        .await
        .map_err(|e| e.to_string())
}
