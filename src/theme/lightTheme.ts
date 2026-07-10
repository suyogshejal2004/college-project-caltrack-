// src/theme/lightTheme.ts
import { AppTheme } from './types';
import { baseFonts } from './fonts';

export const lightTheme: AppTheme = {
  colors: {
    primary: '#a1ce50',
    primaryDisabled: '#81a53f',
    secondaryButton: '#f7fbf1',
    background: '#fafbfc',
    card: '#ffffff',
    inputBackground: '#ffffff',
    inputBorder: '#f1f5f9', // Soft border for light mode inputs
    text: '#212121', // Deep charcoal for high contrast reading
    subText: '#757575', // Smooth grey for secondary text
    success: '#22C55E',
    error: '#EF4444',

    // ── Premium Insights tokens ──────────────────────────
    cardGradientStart: '#ffffff',
    cardGradientEnd: '#f8fafc',
    surfaceElevated: '#ffffff',
    border: '#f1f5f9',
    shadow: '#e2e8f0',
    segmentBg: '#f1f5f9',
    segmentActive: '#ffffff',
    textMuted: '#94a3b8',
    insightsHeaderBg: '#f8fafc',
    chartGridLine: '#e2e8f0',
  },
  fonts: baseFonts,
};
