// src/theme/darkTheme.ts
import { AppTheme } from './types';
import { baseFonts } from './fonts';

export const darkTheme: AppTheme = {
  colors: {
    primary: '#a1ce50',
    primaryDisabled: '#81a53f',
    secondaryButton: '#1e293b',
    background: '#030712',
    card: '#080f1b', // Matches the input background for sleek elevation
    inputBackground: '#080f1b',
    inputBorder: '#1e293b', // Matches secondary button for harmony
    text: '#ffffff', // Pure white text to pop against the dark background
    subText: '#9ca3af', // Easily readable grey
    success: '#4ADE80',
    error: '#FB7185',

    // ── Premium Insights tokens ──────────────────────────
    cardGradientStart: '#131829', // Deep navy matching reference cards
    cardGradientEnd: '#0d111d',
    surfaceElevated: '#1a1f35', // Lighter navy for segments/elevated areas
    border: '#1e293b',
    shadow: '#000000',
    segmentBg: '#080f1b',
    segmentActive: '#1e293b',
    textMuted: '#64748b',
    insightsHeaderBg: '#080f1b',
    chartGridLine: '#1e293b',
  },
  fonts: baseFonts,
};
