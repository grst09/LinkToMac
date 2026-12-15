//! Wire-protocol structs, ported 1:1 from `mac-app/Sources/LinkToMac/Models/Envelope.swift`.
//! See `docs/PROTOCOL.md` for the authoritative spec. `serde_json::Value` stands in for the
//! Swift app's hand-rolled `JSONValue` enum — it does the same job natively in Rust.

use serde::{Deserialize, Serialize};

/// Outer wire frame once a session key exists. Before pairing completes, `Message` is sent
/// as plain JSON with no `EncryptedFrame` wrapper.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EncryptedFrame {
    pub nonce: String,
    pub ciphertext: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Message {
    #[serde(rename = "type")]
    pub message_type: String,
    pub payload: serde_json::Value,
}

// MARK: - Handshake payloads

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HelloPayload {
    pub android_public_key: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pairing_token: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device_token: Option<String>,
    pub device_id: String,
    pub device_name: String,
    pub protocol_version: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HelloAckPayload {
    /// "paired" | "rejected"
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device_token: Option<String>,
    pub mac_device_name: String,
}

/// Sent unencrypted, immediately on every new connection (both first pairing and reconnect) —
/// see docs/PROTOCOL.md. Trust is established by the pairing token (first pairing) or by
/// pinning against the previously learned key (reconnect).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerHelloPayload {
    pub mac_public_key: String,
    pub mac_device_id: String,
    pub mac_device_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EmptyPayload {}

/// The pairing QR's contents — deliberately doesn't include the Mac's public key (see
/// `serverHello`'s doc comment for why); ported from `PairingQRPayload` in
/// `ConnectionServer.swift`. Not part of the encrypted-envelope wire protocol itself, but sent
/// to the frontend so it can render the QR code and to Android by scanning it.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PairingQrPayload {
    pub host: String,
    pub port: u16,
    #[serde(rename = "pairingToken")]
    pub pairing_token: String,
    #[serde(rename = "macDeviceId")]
    pub mac_device_id: String,
}

// MARK: - Notification payloads

// Missing `rename_all = "camelCase"` here (unlike every other payload struct in this file,
// including its own parent `NotificationPostedPayload` right below) meant this expected a literal
// `action_id` key, but Android's kotlinx.serialization sends `actionId` (the Kotlin property name
// as-is, no `@SerialName` override) — so any notification actually carrying action buttons failed
// deserialization outright with "missing field `action_id`", live `notification.posted` included.
// It just never surfaced: most notifications have no actions, and the ones that do failed
// silently (a dropped message, not a crash) until a bulk `notifications.sync` made it far more
// likely at least one included notification had one.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationAction {
    pub title: String,
    pub action_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationPostedPayload {
    pub id: String,
    pub package_name: String,
    pub app_name: String,
    pub title: String,
    pub text: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sub_text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub category: Option<String>,
    pub posted_at: f64,
    pub actions: Vec<NotificationAction>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon_base64: Option<String>,
    // Android's FLAG_ONGOING_EVENT / FLAG_NO_CLEAR — the OS refuses to let a NotificationListenerService
    // cancel these (car-key/foreground-service style notifications), so dismissing is not offered for them.
    #[serde(default)]
    pub ongoing: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotificationRemovedPayload {
    pub id: String,
}

/// Full-snapshot replace of every notification currently showing on the phone — requested
/// on-demand via `refresh_notifications` (see commands/notifications.rs) to recover from any
/// `notification.posted`/`notification.removed` missed while disconnected, the same way
/// `NotesSyncPayload` recovers a note list.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotificationsSyncPayload {
    pub notifications: Vec<NotificationPostedPayload>,
}

// MARK: - Call log + SMS payloads (Phase 2)

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CallLogEntry {
    pub id: String,
    pub number: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub contact_name: Option<String>,
    /// incoming | outgoing | missed | rejected | blocked | voicemail | unknown
    #[serde(rename = "type")]
    pub call_type: String,
    pub date: f64,
    pub duration_seconds: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CallLogSyncPayload {
    pub calls: Vec<CallLogEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SmsMessage {
    pub id: String,
    pub address: String,
    pub body: String,
    pub date: f64,
    pub is_outgoing: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SmsThread {
    pub thread_id: String,
    pub address: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub contact_name: Option<String>,
    pub messages: Vec<SmsMessage>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SmsSyncPayload {
    pub threads: Vec<SmsThread>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SmsSendPayload {
    pub address: String,
    pub body: String,
}

// MARK: - Contacts (Phase 7)

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContactEntry {
    pub id: String,
    pub name: String,
    pub phone_number: String,
    pub is_starred: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub email: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub organization: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContactsSyncPayload {
    pub contacts: Vec<ContactEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContactsDialPayload {
    pub phone_number: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContactUpdatePayload {
    pub id: String,
    pub name: String,
    pub phone_number: String,
    pub is_starred: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub email: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub organization: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContactUpdateResultPayload {
    pub id: String,
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContactCreatePayload {
    pub name: String,
    pub phone_number: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub email: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub organization: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContactCreateResultPayload {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContactDeletePayload {
    pub id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContactDeleteResultPayload {
    pub id: String,
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

// MARK: - Photo + device status payloads (Phase 3)

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhotoThumbnail {
    pub id: String,
    pub taken_at: f64,
    pub thumbnail_base64: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PhotoPageRequestPayload {
    pub offset: i64,
    pub limit: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhotoPagePayload {
    pub photos: Vec<PhotoThumbnail>,
    pub has_more: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PhotoFullRequestPayload {
    pub id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhotoFullPayload {
    pub id: String,
    pub data_base64: String,
    pub mime_type: String,
}

/// No response payload — whatever actually gets deleted (the phone's consent dialog lets the
/// user cancel or partially approve a batch) is picked up by the phone's own `PhotoRepository`
/// content observer, which already drives a `photo.libraryChanged` reset-and-re-page. See
/// `dispatch/photos.rs`'s `library_changed`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PhotoDeleteRequestPayload {
    pub ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceStatusPayload {
    pub battery_percent: i64,
    pub is_charging: bool,
}

// MARK: - Sidebar quick controls (DND, headphones, now playing, media volume)

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NowPlayingPayload {
    pub app_name: String,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub artist: Option<String>,
    pub is_playing: bool,
    #[serde(default)]
    pub album_art_base64: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhoneControlsPayload {
    pub dnd_enabled: bool,
    pub dnd_available: bool,
    #[serde(default)]
    pub audio_device: Option<String>,
    #[serde(default)]
    pub media: Option<NowPlayingPayload>,
    pub volume: i64,
    pub max_volume: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetDndPayload {
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaCommandPayload {
    pub action: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetVolumePayload {
    pub volume: i64,
}

// MARK: - Screen mirroring payloads (Phase 4)

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MirrorConfigPayload {
    pub width: i64,
    pub height: i64,
    pub fps: i64,
    pub sps_base64: String,
    pub pps_base64: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MirrorStoppedPayload {
    /// requested | permission_denied | error
    pub reason: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MirrorTapPayload {
    /// normalized 0.0-1.0
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MirrorSwipePayload {
    pub start_x: f64,
    pub start_y: f64,
    pub end_x: f64,
    pub end_y: f64,
    pub duration_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MirrorKeyPayload {
    /// back | home | recents
    pub action: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MirrorTextInputPayload {
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub package_name: String,
    pub app_name: String,
    pub icon_base64: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppsListPayload {
    pub apps: Vec<AppInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LaunchAppPayload {
    pub package_name: String,
}

// MARK: - Shared clipboard (Phase 5)

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClipboardUpdatePayload {
    pub text: String,
    pub source_device_id: String,
    pub timestamp: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClipboardImageUpdatePayload {
    pub image_base64: String,
    pub source_device_id: String,
    pub timestamp: f64,
}

// MARK: - File browsing (Phase 6)

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub name: String,
    pub is_directory: bool,
    pub size_bytes: f64,
    pub modified_at: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilesListRequestPayload {
    pub path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilesListResultPayload {
    pub path: String,
    pub entries: Vec<FileEntry>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilesDownloadRequestPayload {
    pub path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilesDownloadResultPayload {
    pub path: String,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data_base64: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mime_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilesUploadPayload {
    /// destination directory
    pub path: String,
    pub name: String,
    pub data_base64: String,
    pub mime_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilesUploadResultPayload {
    pub path: String,
    pub name: String,
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilesCreateFolderPayload {
    /// parent directory
    pub path: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilesCreateFolderResultPayload {
    pub path: String,
    pub name: String,
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilesRenamePayload {
    pub path: String,
    pub new_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilesRenameResultPayload {
    pub path: String,
    pub new_name: String,
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilesDeletePayload {
    pub path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilesDeleteResultPayload {
    pub path: String,
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

/// Shared by files.copy/files.move — both take a source item and a destination directory.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilesTransferPayload {
    pub source_path: String,
    pub destination_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilesTransferResultPayload {
    pub source_path: String,
    pub destination_path: String,
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

// MARK: - Notes (Phase 8)

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteEntry {
    pub id: String,
    pub title: String,
    pub body: String,
    pub created_at: f64,
    pub updated_at: f64,
    #[serde(default)]
    pub is_pinned: bool,
    /// A single cover image, already resized/compressed client-side before it ever reaches here
    /// — see `NoteEditPanel`'s image handling in the frontend. Data-URI-free base64 (no
    /// `data:image/jpeg;base64,` prefix); the frontend adds that back for display. `#[serde(default)]`
    /// so older persisted notes / a phone running an older build that never sends this field
    /// still decode fine.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub image_base64: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotesSyncPayload {
    pub notes: Vec<NoteEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteCreatePayload {
    pub title: String,
    pub body: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub image_base64: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteCreateResultPayload {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteUpdatePayload {
    pub id: String,
    pub title: String,
    pub body: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub image_base64: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteUpdateResultPayload {
    pub id: String,
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteDeletePayload {
    pub id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteDeleteResultPayload {
    pub id: String,
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteSetPinnedPayload {
    pub id: String,
    pub is_pinned: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteSetPinnedResultPayload {
    pub id: String,
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

// MARK: - Sync settings (per-device sync toggles)

/// The phone's current per-category sync toggles (`SyncCategory` on the Android side), pushed
/// proactively on every connect and whenever a toggle changes — lets the Mac know *before*
/// attempting a write whether it'll be accepted, rather than discovering it via a rejected
/// note/contact/message result. Defaults (via `Default`) assume everything's on, matching
/// behavior before this message type existed and covering the gap before the first push arrives.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncSettingsPayload {
    pub notifications_enabled: bool,
    pub calls_and_messages_enabled: bool,
    pub contacts_enabled: bool,
    pub photos_enabled: bool,
    pub notes_enabled: bool,
    pub clipboard_enabled: bool,
}

impl Default for SyncSettingsPayload {
    fn default() -> Self {
        Self {
            notifications_enabled: true,
            calls_and_messages_enabled: true,
            contacts_enabled: true,
            photos_enabled: true,
            notes_enabled: true,
            clipboard_enabled: true,
        }
    }
}
