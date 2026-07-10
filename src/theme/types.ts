// src/theme/types.ts

export type ThemeFonts = {
  regular: string;
  medium: string;
  bold: string;
  black: string;
};

export type ThemeColors = {
  primary: string;
  background: string;
  inputBackground: string; // 👈 Your specific text input backgrounds
  secondaryButton: string; // 👈 For secondary actions
  primaryDisabled: string; // 👈 For the inactive Sign Up button
  card: string;
  text: string;
  subText: string;
  inputBorder: string;
  success: string;
  error: string;
  // Add your macro colors here too! (calorie, protein, etc.)

  // ── Premium Insights tokens ──────────────────────────
  cardGradientStart: string;
  cardGradientEnd: string;
  surfaceElevated: string;
  border: string;
  shadow: string;
  segmentBg: string;
  segmentActive: string;
  textMuted: string;
  insightsHeaderBg: string;
  chartGridLine: string;
};

export type AppTheme = {
  colors: ThemeColors;
  fonts: ThemeFonts;
};
