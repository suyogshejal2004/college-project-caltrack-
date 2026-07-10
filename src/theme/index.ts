// src/theme/index.ts
import { lightTheme } from './lightTheme';
import { darkTheme } from './darkTheme';

export const allThemes = {
  light: lightTheme,
  dark: darkTheme,
};

export type ThemeName = keyof typeof allThemes;
export * from './types'; // Exports AppTheme and ThemeColors so other files can use them
