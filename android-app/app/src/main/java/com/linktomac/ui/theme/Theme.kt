package com.linktomac.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val LinkToMacDarkColors = darkColorScheme(
    primary = MintGreen,
    onPrimary = OnMintGreen,
    primaryContainer = MintDark,
    onPrimaryContainer = OnMintDark,
    secondary = InkDark,
    onSecondary = CanvasDark,
    secondaryContainer = TileDark,
    onSecondaryContainer = InkDark,
    tertiary = MintGreen,
    onTertiary = OnMintGreen,
    background = CanvasDark,
    onBackground = InkDark,
    surface = PanelDark,
    onSurface = InkDark,
    surfaceVariant = TileDark,
    onSurfaceVariant = InkMutedDark,
    outline = OutlineDark,
    outlineVariant = HairlineDark,
    error = ErrorDark,
    onError = OnErrorDark,
    errorContainer = ErrorContainerDark,
    onErrorContainer = OnErrorContainerDark,
    surfaceTint = Color.Transparent,
    surfaceContainerLowest = SurfaceContainerLowestDark,
    surfaceContainerLow = SurfaceContainerLowDark,
    surfaceContainer = SurfaceContainerDark,
    surfaceContainerHigh = SurfaceContainerHighDark,
    surfaceContainerHighest = SurfaceContainerHighestDark,
    surfaceDim = SurfaceDimDark,
    surfaceBright = SurfaceBrightDark,
    inverseSurface = InkDark,
    inverseOnSurface = CanvasDark,
    inversePrimary = ForestGreen,
)

private val LinkToMacLightColors = lightColorScheme(
    primary = ForestGreen,
    onPrimary = Color.White,
    primaryContainer = MintLight,
    onPrimaryContainer = OnMintLight,
    secondary = InkLight,
    onSecondary = Color.White,
    secondaryContainer = TileLight,
    onSecondaryContainer = InkLight,
    tertiary = ForestGreen,
    onTertiary = Color.White,
    background = CanvasLight,
    onBackground = InkLight,
    surface = PanelLight,
    onSurface = InkLight,
    surfaceVariant = TileLight,
    onSurfaceVariant = InkMutedLight,
    outline = OutlineLight,
    outlineVariant = HairlineLight,
    error = ErrorLight,
    onError = OnErrorLight,
    errorContainer = ErrorContainerLight,
    onErrorContainer = OnErrorContainerLight,
    // Transparent: tonal elevation shouldn't tint white panels at all — depth comes from the
    // canvas/panel contrast and soft shadows, like the design reference.
    surfaceTint = Color.Transparent,
    surfaceContainerLowest = SurfaceContainerLowestLight,
    surfaceContainerLow = SurfaceContainerLowLight,
    surfaceContainer = SurfaceContainerLight,
    surfaceContainerHigh = SurfaceContainerHighLight,
    surfaceContainerHighest = SurfaceContainerHighestLight,
    surfaceDim = SurfaceDimLight,
    surfaceBright = SurfaceBrightLight,
    inverseSurface = InkLight,
    inverseOnSurface = CanvasLight,
    inversePrimary = MintGreen,
)

enum class ThemeMode { SYSTEM, LIGHT, DARK }

/** Resolves a user-selected [ThemeMode] against the current system setting — SYSTEM defers to
 *  [isSystemInDarkTheme], LIGHT/DARK pin it regardless of the device setting. */
@Composable
fun resolveDarkTheme(mode: ThemeMode): Boolean = when (mode) {
    ThemeMode.SYSTEM -> isSystemInDarkTheme()
    ThemeMode.LIGHT -> false
    ThemeMode.DARK -> true
}

/** App-wide soft-green theme — see Color.kt. */
@Composable
fun LinkToMacTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) LinkToMacDarkColors else LinkToMacLightColors,
        shapes = LinkToMacShapes,
        typography = LinkToMacTypography,
        content = content
    )
}
