package com.linktomac.ui.theme

import androidx.compose.ui.graphics.Color

// ── Soft-green design system ────────────────────────────────────────────────────────────────
// Shared with the Mac app (desktop-app/src/index.css): a forest-green primary, a mint highlight,
// white panels floating on a faintly green-gray canvas, and neutrals tinted toward the same green
// so nothing in the UI reads as a cold pure gray.

// Brand — light theme uses the deep forest green (white text on it); dark theme flips to a soft
// mint-green with near-black text, which reads better than a dark green on a dark canvas.
val ForestGreen = Color(0xFF17804A)
val ForestGreenPressed = Color(0xFF116B3D)
val MintGreen = Color(0xFF4CC184)
val OnMintGreen = Color(0xFF04210F)

// Mint highlight surfaces (banners, selected rows, icon tiles in an active state).
val MintLight = Color(0xFFCDF3D9)
val OnMintLight = Color(0xFF0B3D23)
val MintDark = Color(0xFF15372A)
val OnMintDark = Color(0xFFC9F3D8)

// Light neutrals
val CanvasLight = Color(0xFFE9EDEB) // page background
val PanelLight = Color(0xFFFFFFFF) // cards
val TileLight = Color(0xFFF1F3F2) // icon tiles, search field, chips
val InkLight = Color(0xFF111614)
val InkMutedLight = Color(0xFF5E6662)
val HairlineLight = Color(0xFFE1E5E3)
val OutlineLight = Color(0xFFC9D0CC)

// Dark neutrals
val CanvasDark = Color(0xFF0A0D0C)
val PanelDark = Color(0xFF141917)
val TileDark = Color(0xFF1C2220)
val InkDark = Color(0xFFEEF2F0)
val InkMutedDark = Color(0xFF9AA39F)
val HairlineDark = Color(0xFF232A27)
val OutlineDark = Color(0xFF39413D)

val ErrorLight = Color(0xFFC62828)
val OnErrorLight = Color(0xFFFFFFFF)
val ErrorContainerLight = Color(0xFFFFDAD4)
val OnErrorContainerLight = Color(0xFF410001)

val ErrorDark = Color(0xFFFF8A7A)
val OnErrorDark = Color(0xFF3A0A05)
val ErrorContainerDark = Color(0xFF5C2019)
val OnErrorContainerDark = Color(0xFFFFDAD4)

// Material3's scheme builders otherwise derive every surfaceContainer* role from a baked-in
// purple seed — set every one explicitly so nothing picks up a lavender tint.
val SurfaceContainerLowestLight = Color(0xFFFFFFFF)
val SurfaceContainerLowLight = Color(0xFFF7F9F8)
val SurfaceContainerLight = Color(0xFFF1F3F2)
val SurfaceContainerHighLight = Color(0xFFEAEEEC)
val SurfaceContainerHighestLight = Color(0xFFE2E7E4)
val SurfaceDimLight = Color(0xFFDDE2DF)
val SurfaceBrightLight = Color(0xFFFFFFFF)

val SurfaceContainerLowestDark = Color(0xFF070908)
val SurfaceContainerLowDark = Color(0xFF111614)
val SurfaceContainerDark = Color(0xFF1C2220)
val SurfaceContainerHighDark = Color(0xFF232A27)
val SurfaceContainerHighestDark = Color(0xFF2B3330)
val SurfaceDimDark = Color(0xFF0A0D0C)
val SurfaceBrightDark = Color(0xFF2B3330)
