package com.linktomac.data

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.database.ContentObserver
import android.graphics.Bitmap
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Base64
import android.util.Log
import com.linktomac.net.NowPlayingPayload
import com.linktomac.net.PhoneControlsPayload
import com.linktomac.service.PhoneNotificationListenerService
import java.io.ByteArrayOutputStream

/**
 * The phone-side state behind the Mac sidebar's quick controls: Do Not Disturb, which headphones
 * are connected, what's playing, and media volume. Calls [onChange] whenever any of it changes;
 * the caller debounces and sends [snapshot].
 *
 * Media sessions and DND both ride on the notification-listener grant the app already asks for:
 * `getActiveSessions` accepts the listener's component as proof of access, and Android grants DND
 * policy access to enabled listeners. Without that grant, media is simply absent and DND is
 * reported as unavailable — nothing here throws.
 */
class PhoneControlsRepository(private val context: Context, private val onChange: () -> Unit) {
    private val handler = Handler(Looper.getMainLooper())
    private val audioManager = context.getSystemService(AudioManager::class.java)
    private val notificationManager = context.getSystemService(NotificationManager::class.java)
    private val sessionManager = context.getSystemService(MediaSessionManager::class.java)
    private val listenerComponent = ComponentName(context, PhoneNotificationListenerService::class.java)

    private var controller: MediaController? = null
    private var sessionsListenerRegistered = false
    private var started = false

    // Album art is re-encoded only when the track changes, not on every state push.
    private var artKey: String? = null
    private var artBase64: String? = null

    private val controllerCallback = object : MediaController.Callback() {
        override fun onPlaybackStateChanged(state: PlaybackState?) = onChange()
        override fun onMetadataChanged(metadata: MediaMetadata?) = onChange()
        override fun onSessionDestroyed() {
            refreshSessions(null)
        }
    }

    private val sessionsListener = MediaSessionManager.OnActiveSessionsChangedListener { refreshSessions(it) }

    private val dndReceiver = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context, intent: Intent) = onChange()
    }

    private val audioDeviceCallback = object : AudioDeviceCallback() {
        override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>?) = onChange()
        override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>?) = onChange()
    }

    // Volume changes have no public broadcast; Settings.System is updated on every change.
    private val volumeObserver = object : ContentObserver(handler) {
        override fun onChange(selfChange: Boolean) = this@PhoneControlsRepository.onChange()
    }

    fun start() {
        if (!started) {
            started = true
            context.registerReceiver(dndReceiver, IntentFilter(NotificationManager.ACTION_INTERRUPTION_FILTER_CHANGED))
            audioManager.registerAudioDeviceCallback(audioDeviceCallback, handler)
            context.contentResolver.registerContentObserver(Settings.System.CONTENT_URI, true, volumeObserver)
        }
        // Retried on every start(): notification access may have been granted since last time.
        if (!sessionsListenerRegistered) {
            try {
                sessionManager.addOnActiveSessionsChangedListener(sessionsListener, listenerComponent, handler)
                sessionsListenerRegistered = true
                refreshSessions(null)
            } catch (e: SecurityException) {
                Log.d(TAG, "media sessions unavailable until notification access is granted")
            }
        }
    }

    fun stop() {
        if (started) {
            runCatching { context.unregisterReceiver(dndReceiver) }
            audioManager.unregisterAudioDeviceCallback(audioDeviceCallback)
            context.contentResolver.unregisterContentObserver(volumeObserver)
            started = false
        }
        if (sessionsListenerRegistered) {
            sessionManager.removeOnActiveSessionsChangedListener(sessionsListener)
            sessionsListenerRegistered = false
        }
        controller?.unregisterCallback(controllerCallback)
        controller = null
    }

    /** Prefers whichever session is actually playing; falls back to the most recent one. */
    private fun refreshSessions(sessions: List<MediaController>?) {
        val list = sessions ?: try {
            sessionManager.getActiveSessions(listenerComponent)
        } catch (e: SecurityException) {
            emptyList()
        }
        val next = list.firstOrNull { it.playbackState?.state == PlaybackState.STATE_PLAYING } ?: list.firstOrNull()
        if (next?.sessionToken != controller?.sessionToken) {
            controller?.unregisterCallback(controllerCallback)
            controller = next
            next?.registerCallback(controllerCallback, handler)
        }
        onChange()
    }

    fun snapshot(): PhoneControlsPayload {
        val filter = notificationManager.currentInterruptionFilter
        return PhoneControlsPayload(
            dndEnabled = filter != NotificationManager.INTERRUPTION_FILTER_ALL &&
                filter != NotificationManager.INTERRUPTION_FILTER_UNKNOWN,
            dndAvailable = notificationManager.isNotificationPolicyAccessGranted ||
                PhoneNotificationListenerService.instance != null,
            audioDevice = connectedAudioDeviceName(),
            media = nowPlaying(),
            volume = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC),
            maxVolume = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC),
        )
    }

    fun setDnd(enabled: Boolean) {
        Log.i(TAG, "setDnd($enabled) policyAccess=${notificationManager.isNotificationPolicyAccessGranted} listener=${PhoneNotificationListenerService.instance != null}")
        val filter = if (enabled) NotificationManager.INTERRUPTION_FILTER_PRIORITY else NotificationManager.INTERRUPTION_FILTER_ALL
        if (notificationManager.isNotificationPolicyAccessGranted) {
            notificationManager.setInterruptionFilter(filter)
        } else {
            PhoneNotificationListenerService.instance?.requestInterruptionFilter(filter)
        }
    }

    fun mediaCommand(action: String) {
        Log.i(TAG, "mediaCommand($action) session=${controller?.packageName}")
        val controls = controller?.transportControls ?: return
        when (action) {
            "playPause" -> if (controller?.playbackState?.state == PlaybackState.STATE_PLAYING) controls.pause() else controls.play()
            "next" -> controls.skipToNext()
            "previous" -> controls.skipToPrevious()
        }
    }

    fun setVolume(volume: Int) {
        Log.i(TAG, "setVolume($volume)")
        val max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
        audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, volume.coerceIn(0, max), 0)
    }

    private fun connectedAudioDeviceName(): String? {
        val headphoneTypes = buildSet {
            add(AudioDeviceInfo.TYPE_BLUETOOTH_A2DP)
            add(AudioDeviceInfo.TYPE_WIRED_HEADPHONES)
            add(AudioDeviceInfo.TYPE_WIRED_HEADSET)
            add(AudioDeviceInfo.TYPE_USB_HEADSET)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                add(AudioDeviceInfo.TYPE_BLE_HEADSET)
                add(AudioDeviceInfo.TYPE_BLE_SPEAKER)
            }
        }
        val device = audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS).firstOrNull { it.type in headphoneTypes }
            ?: return null
        val name = device.productName?.toString()?.takeIf { it.isNotBlank() }
        return name ?: when (device.type) {
            AudioDeviceInfo.TYPE_WIRED_HEADPHONES, AudioDeviceInfo.TYPE_WIRED_HEADSET -> "Wired headphones"
            AudioDeviceInfo.TYPE_USB_HEADSET -> "USB headset"
            else -> "Bluetooth headphones"
        }
    }

    private fun nowPlaying(): NowPlayingPayload? {
        val c = controller ?: return null
        val metadata = c.metadata
        val title = metadata?.getString(MediaMetadata.METADATA_KEY_TITLE)
            ?: metadata?.getString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE)
        val artist = metadata?.getString(MediaMetadata.METADATA_KEY_ARTIST)
            ?: metadata?.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST)
        if (title == null && c.playbackState == null) return null
        val appName = runCatching {
            val pm = context.packageManager
            pm.getApplicationLabel(pm.getApplicationInfo(c.packageName, 0)).toString()
        }.getOrDefault(c.packageName)

        val key = "${c.packageName}|$title|$artist"
        if (key != artKey) {
            artKey = key
            artBase64 = metadata?.let { m ->
                (m.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART) ?: m.getBitmap(MediaMetadata.METADATA_KEY_ART)
                    ?: m.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON))?.let(::encodeArt)
            }
        }
        return NowPlayingPayload(
            appName = appName,
            title = title,
            artist = artist,
            isPlaying = c.playbackState?.state == PlaybackState.STATE_PLAYING,
            albumArtBase64 = artBase64,
        )
    }

    /** A small JPEG thumbnail — the sidebar shows art at ~40pt, so 128px covers retina. */
    private fun encodeArt(bitmap: Bitmap): String? = runCatching {
        val scaled = Bitmap.createScaledBitmap(bitmap, 128, 128 * bitmap.height / bitmap.width.coerceAtLeast(1), true)
        val out = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 80, out)
        Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    }.getOrNull()

    companion object {
        private const val TAG = "PhoneControls"
    }
}
