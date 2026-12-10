import 'package:flutter/material.dart';

class DeepSeaColors {
  static const Color primary = Color(0xFF0D1321);
  static const Color primaryContainer = Color(0xFF1F2B42);
  static const Color secondary = Color(0xFF405A74);
  static const Color secondaryCobalt = secondary;
  static const Color secondaryContainer = Color(0xFFD6DFEB);
  static const Color tertiaryContainer = primary;
  static const Color accent = Color(0xFFEEEBDA);
  static const Color glacialBlue = Color(0xFF768AA7);
  static const Color border = Color(0xFFD4DCE7);
  static const Color surface = Color(0xFFF7F5EB);
  static const Color surfaceLow = Color(0xFFF1F4F8);
  static const Color surfaceHigh = Color(0xFFE7ECF2);
  static const Color warmBorder = Color(0xFFE1D9C9);
  static const Color copper = Color(0xFF934625);
  static const Color clay = Color(0xFFEFB48C);
  static const Color onSurface = primary;
  static const Color onSurfaceVariant = Color(0xFF52647D);
  static const Color success = Color(0xFF17634E);
  static const Color successSurface = Color(0xFFE9F6EF);
  static const Color alert = Color(0xFF9F5C31);
  static const Color alertSurface = Color(0xFFF9EFD9);
  static const Color error = Color(0xFF993D30);
  static const Color errorSurface = Color(0xFFFBE9E6);
}

ThemeData buildDeepSeaTheme() {
  final corner = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(13),
  );
  final fieldRadius = BorderRadius.circular(13);
  const buttonText = TextStyle(fontWeight: FontWeight.w700, fontSize: 14);
  return ThemeData(
    useMaterial3: true,
    scaffoldBackgroundColor: DeepSeaColors.surface,
    colorScheme: const ColorScheme.light(
      primary: DeepSeaColors.primaryContainer,
      onPrimary: DeepSeaColors.accent,
      primaryContainer: DeepSeaColors.accent,
      onPrimaryContainer: DeepSeaColors.primary,
      secondary: DeepSeaColors.secondary,
      onSecondary: Colors.white,
      secondaryContainer: DeepSeaColors.secondaryContainer,
      onSecondaryContainer: DeepSeaColors.primary,
      tertiary: DeepSeaColors.copper,
      onTertiary: Colors.white,
      surface: DeepSeaColors.surface,
      onSurface: DeepSeaColors.onSurface,
      onSurfaceVariant: DeepSeaColors.onSurfaceVariant,
      outline: DeepSeaColors.glacialBlue,
      outlineVariant: DeepSeaColors.border,
      error: DeepSeaColors.error,
      errorContainer: DeepSeaColors.errorSurface,
      onErrorContainer: DeepSeaColors.error,
    ),
    textTheme: const TextTheme(
      headlineMedium: TextStyle(
        fontSize: 34,
        height: 1.05,
        letterSpacing: -1.15,
        fontWeight: FontWeight.w800,
      ),
      headlineSmall: TextStyle(
        fontSize: 26,
        height: 1.13,
        letterSpacing: -.65,
        fontWeight: FontWeight.w800,
      ),
      titleLarge: TextStyle(fontWeight: FontWeight.w800, letterSpacing: -.4),
      titleMedium: TextStyle(fontWeight: FontWeight.w700, letterSpacing: -.12),
      titleSmall: TextStyle(fontWeight: FontWeight.w700),
      bodyMedium: TextStyle(height: 1.4),
      bodyLarge: TextStyle(height: 1.45),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: DeepSeaColors.primary,
      foregroundColor: DeepSeaColors.accent,
      elevation: 0,
      scrolledUnderElevation: 0,
      toolbarHeight: 64,
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      indicatorColor: DeepSeaColors.accent,
      elevation: 1,
      height: 68,
      labelTextStyle: WidgetStateProperty.resolveWith(
        (states) => TextStyle(
          fontSize: 12,
          fontWeight: states.contains(WidgetState.selected)
              ? FontWeight.w700
              : FontWeight.w500,
          color: states.contains(WidgetState.selected)
              ? DeepSeaColors.primary
              : DeepSeaColors.onSurfaceVariant,
        ),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: DeepSeaColors.surfaceLow,
      prefixIconColor: DeepSeaColors.secondary,
      contentPadding: const EdgeInsets.symmetric(horizontal: 15, vertical: 16),
      labelStyle: const TextStyle(color: DeepSeaColors.onSurfaceVariant),
      enabledBorder: OutlineInputBorder(
        borderRadius: fieldRadius,
        borderSide: const BorderSide(color: DeepSeaColors.glacialBlue),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: fieldRadius,
        borderSide: const BorderSide(color: DeepSeaColors.secondary, width: 2),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: fieldRadius,
        borderSide: const BorderSide(color: DeepSeaColors.error),
      ),
      focusedErrorBorder: OutlineInputBorder(
        borderRadius: fieldRadius,
        borderSide: const BorderSide(color: DeepSeaColors.error, width: 2),
      ),
      border: OutlineInputBorder(borderRadius: fieldRadius),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: DeepSeaColors.border),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(0, 48),
        shape: corner,
        textStyle: buttonText,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: DeepSeaColors.primaryContainer,
        minimumSize: const Size(0, 48),
        shape: corner,
        side: const BorderSide(color: DeepSeaColors.glacialBlue),
        textStyle: buttonText,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: DeepSeaColors.primaryContainer,
        foregroundColor: DeepSeaColors.accent,
        elevation: 0,
        minimumSize: const Size(0, 50),
        shape: corner,
        textStyle: buttonText,
      ),
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(
      color: DeepSeaColors.copper,
      linearTrackColor: DeepSeaColors.surfaceHigh,
    ),
    chipTheme: ChipThemeData(
      selectedColor: DeepSeaColors.accent,
      backgroundColor: Colors.white,
      checkmarkColor: DeepSeaColors.copper,
      side: const BorderSide(color: DeepSeaColors.border),
      shape: corner,
    ),
  );
}
