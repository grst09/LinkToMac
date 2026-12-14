package com.linktomac.ui

import com.linktomac.ui.components.rememberPressScale
import androidx.compose.material.icons.filled.PhoneAndroid
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.clickable
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.EaseOutQuint
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.AnimatedVisibilityScope
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.filled.Notes
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ContentPaste
import androidx.compose.material.icons.filled.Contacts
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.Laptop
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Photo
import androidx.compose.material.icons.filled.QrCodeScanner
import androidx.compose.material.icons.filled.TouchApp
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import kotlinx.coroutines.delay
import com.linktomac.R
import com.linktomac.net.ConnectionState
import com.linktomac.service.SyncForegroundService
import com.linktomac.storage.SyncCategory
import com.linktomac.ui.components.InfoCard
import com.linktomac.ui.components.LinkCard
import com.linktomac.ui.components.ListItemCard
import com.linktomac.ui.components.PillButton
import com.linktomac.ui.components.PillOutlinedButton

@Composable
fun PairingScreen(
    isNotificationAccessGranted: () -> Boolean,
    onRequestNotificationAccess: () -> Unit,
    isCallsAndMessagesAccessGranted: () -> Boolean,
    onRequestCallsAndMessagesAccess: () -> Unit,
    isPhotoAccessGranted: () -> Boolean,
    onRequestPhotoAccess: () -> Unit,
    isAccessibilityServiceEnabled: () -> Boolean,
    onRequestAccessibilityAccess: () -> Unit,
    isFileAccessGranted: () -> Boolean,
    onRequestFileAccess: () -> Unit,
    isPaired: () -> Boolean,
    pairedMacName: () -> String?,
    onReconnect: () -> Unit,
    onDisconnect: () -> Unit,
    onForgetDevice: () -> Unit,
    onScanRequested: () -> Unit,
    onStartService: () -> Unit,
    syncOptions: () -> Map<SyncCategory, Boolean>,
    onSyncOptionChanged: (SyncCategory, Boolean) -> Unit
) {
    var notificationAccessGranted by remember { mutableStateOf(isNotificationAccessGranted()) }
    var callsAndMessagesAccessGranted by remember { mutableStateOf(isCallsAndMessagesAccessGranted()) }
    var photoAccessGranted by remember { mutableStateOf(isPhotoAccessGranted()) }
    var accessibilityServiceEnabled by remember { mutableStateOf(isAccessibilityServiceEnabled()) }
    var fileAccessGranted by remember { mutableStateOf(isFileAccessGranted()) }
    var paired by remember { mutableStateOf(isPaired()) }
    var macName by remember { mutableStateOf(pairedMacName()) }
    var connectionState by remember { mutableStateOf<ConnectionState>(ConnectionState.Idle) }
    var showSyncOptions by remember { mutableStateOf(false) }

    // Otherwise the system Back button falls through to the Activity and closes the app instead
    // of returning from Sync Options to the main Device screen — same reasoning as NotesScreen's
    // BackHandler. Only active while the sub-screen is actually showing, so back behaves normally
    // (exits, same as always) everywhere else on this screen.
    BackHandler(enabled = showSyncOptions) { showSyncOptions = false }

    LaunchedEffect(Unit) {
        // Only proactively start the foreground service (and its persistent "Waiting to pair"
        // notification) when there's an existing pairing to reconnect to. For a never-paired
        // install, starting it here would put that notification up the moment this screen opens
        // even though there's nothing to reconnect to yet — the service starts itself instead,
        // right when the user actually scans a QR code (see `onScanRequested` /
        // `SyncForegroundService.pair`), so the notification only appears once pairing is
        // genuinely in progress.
        if (paired) onStartService()
        // A companion-level flow that outlives any single service instance — see its doc
        // comment. Collecting it directly (rather than reaching into a specific instance's own
        // `connection.state`) means this stays correct even if the service gets killed and
        // recreated later (e.g. after dropping out of the foreground state while disconnected —
        // see SyncForegroundService's notification handling), without needing to notice or
        // re-subscribe when that happens.
        SyncForegroundService.connectionStateFlow.collect { newState ->
            connectionState = newState
            // `macName` otherwise only re-reads the paired-device store on this screen's
            // ON_RESUME (see the DisposableEffect below) — a live reconnect that completes while
            // the screen stays open and foregrounded never fires that, so a Mac's display name
            // changing (e.g. its Computer Name, or a rename) wouldn't show up here until the next
            // time the app was backgrounded and reopened. `handleHelloAck` on the Android side
            // already persists the fresh name to the store the moment a handshake completes, but
            // this Composable had no way to notice — updating from the same event that store
            // write reacts to keeps the two in sync immediately instead of on a stale delay.
            if (newState is ConnectionState.Connected) {
                macName = newState.macDeviceName
            }
        }
    }

    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                notificationAccessGranted = isNotificationAccessGranted()
                callsAndMessagesAccessGranted = isCallsAndMessagesAccessGranted()
                photoAccessGranted = isPhotoAccessGranted()
                accessibilityServiceEnabled = isAccessibilityServiceEnabled()
                fileAccessGranted = isFileAccessGranted()
                paired = isPaired()
                macName = pairedMacName()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    AnimatedContent(
        targetState = showSyncOptions,
        label = "deviceScreen",
        transitionSpec = {
            if (targetState) {
                (slideInHorizontally(tween(220)) { it } + fadeIn(tween(220)))
                    .togetherWith(fadeOut(tween(140)))
            } else {
                fadeIn(tween(220))
                    .togetherWith(slideOutHorizontally(tween(220)) { it } + fadeOut(tween(140)))
            }
        }
    ) { optionsVisible ->
        if (optionsVisible) {
            DeviceSyncOptionsView(
                macName = macName ?: "Paired Mac",
                initialOptions = syncOptions(),
                onToggle = onSyncOptionChanged,
                onBack = { showSyncOptions = false }
            )
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp, vertical = 16.dp)
            ) {
                GreetingHeader(onScanRequested = onScanRequested)

                Spacer(Modifier.height(18.dp))

                HeroCard(
                    paired = paired,
                    macName = macName,
                    connectionState = connectionState,
                    onScanRequested = onScanRequested,
                    onReconnect = onReconnect,
                    onOpenSyncOptions = { showSyncOptions = true },
                )

                if (paired) {
                    Spacer(Modifier.height(14.dp))
                    StaggeredEntrance(delayMillis = 60) {
                        SyncTilesRow(options = syncOptions(), onOpen = { showSyncOptions = true })
                    }
                }

                Spacer(Modifier.height(24.dp))

                StaggeredEntrance(delayMillis = 90) {
                    Column {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text("Paired device", style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
                            if (paired) {
                                Text(
                                    "Manage",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(50))
                                        .clickable { showSyncOptions = true }
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }
                        Spacer(Modifier.height(12.dp))

                        if (paired) {
                            PairedDeviceRow(
                                macName = macName ?: "Paired Mac",
                                connectionState = connectionState,
                                onReconnect = onReconnect,
                                onDisconnect = onDisconnect,
                                onForget = {
                                    paired = false
                                    onForgetDevice()
                                },
                                onOpenSyncOptions = { showSyncOptions = true }
                            )
                        } else {
                            LinkCard(modifier = Modifier.fillMaxWidth()) {
                                Column(Modifier.padding(16.dp)) {
                                    Text(
                                        "No Mac paired yet. Scan a QR code from your Mac to get started.",
                                        style = MaterialTheme.typography.bodyMedium
                                    )
                                    if (connectionState is ConnectionState.Failed) {
                                        Spacer(Modifier.height(8.dp))
                                        Text(
                                            "Couldn't pair: ${(connectionState as ConnectionState.Failed).message}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.error
                                        )
                                    } else if (connectionState is ConnectionState.Connecting) {
                                        Spacer(Modifier.height(8.dp))
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            CircularProgressIndicator(modifier = Modifier.size(16.dp))
                                            Spacer(Modifier.width(8.dp))
                                            Text("Connecting…", style = MaterialTheme.typography.bodySmall)
                                        }
                                    }
                                    Spacer(Modifier.height(12.dp))
                                    PillButton(onClick = onScanRequested) {
                                        Icon(Icons.Filled.QrCodeScanner, contentDescription = null, modifier = Modifier.size(18.dp))
                                        Spacer(Modifier.width(8.dp))
                                        Text("Scan Pairing Code")
                                    }
                                }
                            }
                        }
                    }
                }

                val anyPermissionMissing = !notificationAccessGranted || !callsAndMessagesAccessGranted ||
                    !photoAccessGranted || !accessibilityServiceEnabled || !fileAccessGranted

                StaggeredEntrance(delayMillis = 170) {
                    Column {
                        AnimatedVisibility(visible = anyPermissionMissing) {
                            Column {
                                Spacer(Modifier.height(24.dp))
                                Text("Setup", style = MaterialTheme.typography.titleLarge)
                                Spacer(Modifier.height(12.dp))
                            }
                        }

                        // No `animateContentSize()` here — each PermissionCard below already
                        // animates its own enter/exit independently, and layering this Column's
                        // *own* height animation on top of that fights it: the container
                        // interpolates toward a target height it computes before the next card's
                        // independent grow-in has actually reached its full size, so that card
                        // gets clipped down to a thin sliver of its rounded top edge for the
                        // remainder of the transition — a hard, flat-topped strip that doesn't
                        // fade or blend the way the rest of the transition does. Plain layout
                        // recomputed each frame from whatever height the children currently
                        // report avoids the conflict entirely.
                        Column {
                    PermissionCard(
                        visible = !notificationAccessGranted,
                        icon = Icons.Filled.Notifications,
                        title = "Notification access needed",
                        bullets = listOf(
                            "Reads incoming notifications.",
                            "Mirrors them to your Mac in real time.",
                        ),
                        actionLabel = "Open Settings",
                        onAction = onRequestNotificationAccess
                    )
                    PermissionCard(
                        visible = !callsAndMessagesAccessGranted,
                        icon = Icons.Filled.Call,
                        title = "Call & message access needed",
                        bullets = listOf(
                            "Reads your call log and messages.",
                            "Shows them on your Mac.",
                            "Sends texts on your behalf when you reply there.",
                        ),
                        actionLabel = "Grant Access",
                        onAction = onRequestCallsAndMessagesAccess
                    )
                    PermissionCard(
                        visible = !photoAccessGranted,
                        icon = Icons.Filled.Photo,
                        title = "Photo access needed",
                        bullets = listOf(
                            "Reads your photos.",
                            "Lets you browse them from your Mac.",
                        ),
                        actionLabel = "Grant Access",
                        onAction = onRequestPhotoAccess
                    )
                    PermissionCard(
                        visible = !accessibilityServiceEnabled,
                        icon = Icons.Filled.TouchApp,
                        title = "Screen mirroring access needed",
                        bullets = listOf(
                            "Needs Accessibility access to work.",
                            "Lets your Mac tap, swipe, and type on your phone during mirroring.",
                            "Find LinkToMac in the list and turn it on.",
                        ),
                        actionLabel = "Open Settings",
                        onAction = onRequestAccessibilityAccess
                    )
                    PermissionCard(
                        visible = !fileAccessGranted,
                        icon = Icons.Filled.Folder,
                        title = "File access needed",
                        bullets = listOf(
                            "Accesses your phone's storage.",
                            "Lets you browse and transfer files from your Mac.",
                        ),
                        actionLabel = "Grant Access",
                        onAction = onRequestFileAccess
                    )
                        }
                        Spacer(Modifier.height(8.dp))
                    }
                }
            }
        }
    }
}

/** Fades and slides a section up into place, once, the first time this screen composes — used
 *  for every top-level section (hero, Paired Device, Setup) so the whole screen reads as one
 *  cascading entrance rather than a single animated hero above a static rest of the page.
 *  `delayMillis` staggers each section slightly behind the one above it. Runs once per process
 *  launch, not once per screen visit — this is only ever entered from the Column in
 *  [PairingScreen], never re-entered while the app stays alive — so flipping between tabs doesn't
 *  replay it. */
@Composable
private fun StaggeredEntrance(delayMillis: Int = 0, content: @Composable AnimatedVisibilityScope.() -> Unit) {
    var visible by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        delay(delayMillis.toLong())
        visible = true
    }
    AnimatedVisibility(
        visible = visible,
        // Short and decelerating: content should feel like it settles into place, not drift in.
        enter = fadeIn(tween(260, easing = EaseOutQuint)) +
            slideInVertically(tween(320, easing = EaseOutQuint)) { 24 },
        // Explicit, non-size-based exit — `visible` above only ever goes false→true, so this
        // never actually plays, but AnimatedVisibility shares one SizeTransform across *both*
        // directions, and its default exit (shrinkOut()) is size-based. Left implicit, that alone
        // was enough to put the enter side into size-interpolation too: content got measured at
        // full size but drawn clipped to an animated (growing) height, so the card rendered as a
        // flat-topped sliver of itself through most of the entrance before snapping open — read as
        // the card's corners abruptly cutting off instead of blending in. A plain fadeOut() never
        // establishes a SizeTransform, so nothing here clips either way.
        exit = fadeOut(),
        content = content,
    )
}

/** "Hello, Tega"-style top row: app icon as the avatar, a greeting, and a round scan button. */
@Composable
private fun GreetingHeader(onScanRequested: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
        // The launcher icon is an adaptive icon, which painterResource can't load — its
        // foreground layer is drawn over the same background color instead (scaled 1.5x to
        // cancel the adaptive-icon safe-zone inset).
        Box(
            modifier = Modifier
                .size(48.dp)
                .clip(CircleShape)
                .background(Color(0xFF0A0A0A)), // ic_launcher_background.xml
            contentAlignment = Alignment.Center,
        ) {
            Image(
                painter = painterResource(R.mipmap.ic_launcher_foreground),
                contentDescription = "LinkToMac",
                modifier = Modifier.size(48.dp).scale(1.5f),
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text("Hello there", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.onBackground)
            Text(
                "Your phone, on your Mac",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        val interactionSource = remember { MutableInteractionSource() }
        val scale = rememberPressScale(interactionSource, pressedScale = 0.92f)
        Box(
            modifier = Modifier
                .size(48.dp)
                .graphicsLayer { scaleX = scale; scaleY = scale }
                .clip(CircleShape)
                .background(MaterialTheme.colorScheme.surface)
                .clickable(interactionSource = interactionSource, indication = null, onClick = onScanRequested),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                Icons.Filled.QrCodeScanner,
                contentDescription = "Scan pairing code",
                tint = MaterialTheme.colorScheme.onSurface,
                modifier = Modifier.size(22.dp),
            )
        }
    }
}

/** Mint banner — the reference's "Free delivery on refills" card: headline + one pill CTA on
 *  the left, a static device illustration on the right. Static on purpose: the only motion is
 *  the status text cross-fading when the connection actually changes. */
@Composable
private fun HeroCard(
    paired: Boolean,
    macName: String?,
    connectionState: ConnectionState,
    onScanRequested: () -> Unit,
    onReconnect: () -> Unit,
    onOpenSyncOptions: () -> Unit,
) {
    val connected = connectionState is ConnectionState.Connected
    val container by animateColorAsState(
        targetValue = if (connected) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface,
        animationSpec = tween(300, easing = EaseOutQuint),
        label = "heroContainer",
    )
    StaggeredEntrance {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(28.dp))
                .background(container)
                .padding(22.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(
                        when {
                            connected -> "Linked to"
                            paired -> "Paired with"
                            else -> "Get started"
                        },
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        if (paired) (macName ?: "Your Mac") else "Link your Mac",
                        style = MaterialTheme.typography.headlineSmall,
                        color = if (connected) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurface,
                        maxLines = 2,
                    )
                    Spacer(Modifier.height(10.dp))
                    StatusPill(paired = paired, connectionState = connectionState)
                    Spacer(Modifier.height(16.dp))
                    when {
                        !paired -> PillButton(onClick = onScanRequested) { Text("Scan code") }
                        connected -> PillButton(onClick = onOpenSyncOptions) { Text("Sync options") }
                        connectionState is ConnectionState.Connecting -> {}
                        else -> PillButton(onClick = onReconnect) { Text("Reconnect") }
                    }
                }
                Spacer(Modifier.width(12.dp))
                DevicesIllustration(connected = connected)
            }
        }
    }
}

@Composable
private fun DevicesIllustration(connected: Boolean) {
    val tint = if (connected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
    val tile = if (connected) MaterialTheme.colorScheme.surface else MaterialTheme.colorScheme.surfaceVariant
    Box(Modifier.size(width = 112.dp, height = 104.dp)) {
        Box(
            modifier = Modifier
                .align(Alignment.TopStart)
                .size(width = 88.dp, height = 64.dp)
                .shadow(2.dp, RoundedCornerShape(16.dp))
                .clip(RoundedCornerShape(16.dp))
                .background(tile),
            contentAlignment = Alignment.Center,
        ) { Icon(Icons.Filled.Laptop, contentDescription = null, tint = tint, modifier = Modifier.size(30.dp)) }
        Box(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .size(width = 44.dp, height = 72.dp)
                .shadow(6.dp, RoundedCornerShape(14.dp))
                .clip(RoundedCornerShape(14.dp))
                .background(tile),
            contentAlignment = Alignment.Center,
        ) { Icon(Icons.Filled.PhoneAndroid, contentDescription = null, tint = tint, modifier = Modifier.size(22.dp)) }
    }
}

/** The reference's category row (Refills / Vitamins / Pain / First aid), applied to what this
 *  app actually syncs. A tile is mint when that category is on, plain when it's off. */
@Composable
private fun SyncTilesRow(options: Map<SyncCategory, Boolean>, onOpen: () -> Unit) {
    val shown = listOf(SyncCategory.NOTIFICATIONS, SyncCategory.CALLS_AND_MESSAGES, SyncCategory.PHOTOS, SyncCategory.CLIPBOARD)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(28.dp))
            .background(MaterialTheme.colorScheme.surface)
            .padding(horizontal = 8.dp, vertical = 14.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
    ) {
        shown.forEach { category ->
            val (icon, label, _) = syncCategoryDisplay(category)
            val on = options[category] ?: true
            val interactionSource = remember { MutableInteractionSource() }
            val scale = rememberPressScale(interactionSource, pressedScale = 0.94f)
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .graphicsLayer { scaleX = scale; scaleY = scale }
                    .clickable(interactionSource = interactionSource, indication = null, onClick = onOpen)
                    .padding(4.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(60.dp)
                        .clip(RoundedCornerShape(20.dp))
                        .background(if (on) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        icon,
                        contentDescription = null,
                        tint = if (on) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(24.dp),
                    )
                }
                Spacer(Modifier.height(8.dp))
                Text(
                    if (category == SyncCategory.CALLS_AND_MESSAGES) "Messages" else label,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                )
            }
        }
    }
}

@Composable
private fun StatusPill(paired: Boolean, connectionState: ConnectionState) {
    val colors = MaterialTheme.colorScheme
    val (text, dotColor) = when {
        !paired && connectionState is ConnectionState.Connecting -> "Connecting…" to colors.onSurfaceVariant
        !paired && connectionState is ConnectionState.Failed -> "Not Connected" to colors.error
        !paired -> "Not Paired" to colors.onSurfaceVariant
        connectionState is ConnectionState.Connected -> "Connected to ${connectionState.macDeviceName}" to colors.primary
        connectionState is ConnectionState.Connecting -> "Connecting…" to colors.onSurfaceVariant
        // A paired device's background reconnect attempt failing reads the same as just being
        // at rest, not connected — see pairedStatusText's doc comment.
        else -> "Not Connected" to colors.onSurfaceVariant
    }
    val pulsing = connectionState is ConnectionState.Connecting
    val infiniteTransition = rememberInfiniteTransition(label = "statusPulse")
    val pulseAlpha by infiniteTransition.animateFloat(
        initialValue = 0.35f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(900, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "statusPulseAlpha"
    )

    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(colors.surface.copy(alpha = 0.75f))
            .padding(horizontal = 12.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(8.dp)
                .clip(CircleShape)
                .background(dotColor.copy(alpha = if (pulsing) pulseAlpha else 1f))
        )
        Spacer(Modifier.width(8.dp))
        AnimatedContent(
            targetState = if (text.startsWith("Connected to")) "Connected" else text,
            transitionSpec = { fadeIn(tween(180)).togetherWith(fadeOut(tween(100))) },
            label = "statusText",
        ) { label ->
            Text(label, style = MaterialTheme.typography.labelMedium, color = colors.onSurface)
        }
    }
}

@Composable
private fun PairedDeviceRow(
    macName: String,
    connectionState: ConnectionState,
    onReconnect: () -> Unit,
    onDisconnect: () -> Unit,
    onForget: () -> Unit,
    onOpenSyncOptions: () -> Unit
) {
    val connected = connectionState is ConnectionState.Connected
    val busy = connectionState is ConnectionState.Connected || connectionState is ConnectionState.Connecting
    ListItemCard(
        onClick = onOpenSyncOptions,
        leading = {
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(
                        if (connected) MaterialTheme.colorScheme.primaryContainer
                        else MaterialTheme.colorScheme.surfaceVariant
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    if (connected) Icons.Filled.Check else Icons.Filled.Laptop,
                    contentDescription = null,
                    tint = if (connected) MaterialTheme.colorScheme.onPrimaryContainer
                    else MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        },
        title = macName,
        subtitle = pairedStatusText(connectionState),
        subtitleColor = pairedStatusColor(connectionState, MaterialTheme.colorScheme),
        trailingTop = {
            Icon(
                Icons.AutoMirrored.Filled.KeyboardArrowRight,
                contentDescription = "Sync options",
                tint = MaterialTheme.colorScheme.onSurfaceVariant
            )
        },
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            // Reconnect lives on the banner above (its primary action when disconnected), so
            // this row only offers it while a connection is up — to drop it.
            if (busy) {
                PillOutlinedButton(onClick = onDisconnect) { Text("Disconnect") }
            }
            PillOutlinedButton(
                onClick = onForget,
                colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
            ) {
                Text("Forget This Mac")
            }
        }
    }
}

@Composable
private fun DeviceSyncOptionsView(
    macName: String,
    initialOptions: Map<SyncCategory, Boolean>,
    onToggle: (SyncCategory, Boolean) -> Unit,
    onBack: () -> Unit
) {
    var options by remember { mutableStateOf(initialOptions) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 12.dp, vertical = 16.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
            }
            Spacer(Modifier.width(4.dp))
            Column {
                Text("Sync Options", style = MaterialTheme.typography.titleLarge)
                Text(macName, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Spacer(Modifier.height(20.dp))

        Column(
            modifier = Modifier.padding(horizontal = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            SyncCategory.entries.forEach { category ->
                SyncOptionRow(
                    category = category,
                    enabled = options[category] ?: true,
                    onToggle = { newValue ->
                        options = options + (category to newValue)
                        onToggle(category, newValue)
                    }
                )
            }
        }
    }
}

@Composable
private fun SyncOptionRow(category: SyncCategory, enabled: Boolean, onToggle: (Boolean) -> Unit) {
    val (icon, label, description) = syncCategoryDisplay(category)
    ListItemCard(
        leading = {
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(MaterialTheme.colorScheme.surfaceVariant),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        },
        title = label,
        subtitle = description,
        trailingTop = { Switch(checked = enabled, onCheckedChange = onToggle) },
    )
}

private data class SyncCategoryDisplay(val icon: ImageVector, val label: String, val description: String)

private fun syncCategoryDisplay(category: SyncCategory): SyncCategoryDisplay = when (category) {
    SyncCategory.NOTIFICATIONS -> SyncCategoryDisplay(
        Icons.Filled.Notifications, "Notifications", "Mirror phone notifications to your Mac."
    )
    SyncCategory.CALLS_AND_MESSAGES -> SyncCategoryDisplay(
        Icons.Filled.Call, "Calls & Messages", "Show your call log and texts on your Mac."
    )
    SyncCategory.CONTACTS -> SyncCategoryDisplay(
        Icons.Filled.Contacts, "Contacts", "Keep contacts in sync with your Mac."
    )
    SyncCategory.PHOTOS -> SyncCategoryDisplay(
        Icons.Filled.Photo, "Photos", "Let your Mac browse new photos as they're taken."
    )
    SyncCategory.NOTES -> SyncCategoryDisplay(
        Icons.AutoMirrored.Filled.Notes, "Notes", "Sync notes between this phone and your Mac."
    )
    SyncCategory.CLIPBOARD -> SyncCategoryDisplay(
        Icons.Filled.ContentPaste, "Clipboard", "Share copied text with your Mac, and apply text copied there."
    )
}

@Composable
private fun PermissionCard(
    visible: Boolean,
    icon: ImageVector,
    title: String,
    bullets: List<String>,
    actionLabel: String,
    onAction: () -> Unit
) {
    AnimatedVisibility(
        visible = visible,
        enter = fadeIn() + slideInVertically(initialOffsetY = { -it / 4 }),
        // Not shrinkVertically() — mixing a size-based transition into *either* direction of an
        // AnimatedVisibility puts the whole thing into size-interpolation mode, both ways, since
        // enter/exit share one underlying SizeTransform. That meant the *grow-in* was also being
        // clipped to an animated height even though its own spec (slideInVertically) never asked
        // for that — measured at full size but drawn/clipped to a shrunken container, so the card
        // rendered as a flat-topped sliver of itself for most of the entrance before finally
        // snapping open. A matching slide-out keeps this a pure translate+fade in both directions,
        // so nothing here ever triggers that shared size transform.
        exit = fadeOut() + slideOutVertically(targetOffsetY = { -it / 4 })
    ) {
        Column {
            InfoCard(
                icon = icon,
                title = title,
                bullets = bullets,
                footer = { PillButton(onClick = onAction) { Text(actionLabel) } },
            )
            Spacer(Modifier.height(16.dp))
        }
    }
}

/** A background reconnect attempt that didn't pan out reads the same as never having connected —
 *  see `SyncForegroundService`'s `connection.state.onEach` handler, which stops retrying the
 *  moment this happens rather than treating it as an ongoing error to keep surfacing. */
private fun pairedStatusText(state: ConnectionState): String = when (state) {
    is ConnectionState.Connected -> "Connected"
    ConnectionState.Connecting -> "Connecting…"
    is ConnectionState.Failed, ConnectionState.Idle -> "Not connected"
}

private fun pairedStatusColor(state: ConnectionState, colors: ColorScheme): Color = when (state) {
    is ConnectionState.Connected -> colors.primary
    ConnectionState.Connecting -> colors.onSurfaceVariant
    is ConnectionState.Failed, ConnectionState.Idle -> colors.onSurfaceVariant
}
