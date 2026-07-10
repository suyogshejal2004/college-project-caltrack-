import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider as StyledProvider } from 'styled-components/native';

// Import the master list of themes we just built!
import { allThemes, ThemeName, AppTheme } from './index';

export type ThemeMode = ThemeName | 'auto';
const THEME_STORAGE_KEY = '@app_theme_mode';
const ACCENT_STORAGE_KEY = '@app_accent_color';

// Map of all available accent colors to their primary hex value
export const ACCENT_COLOR_VALUES: Record<string, string> = {
  ocean: '#3B82F6',
  gold: '#F59E0B',
  orange: '#f97316', // Default CalTrack orange
  purple: '#A855F7',
  mint: '#10B981',
  rose: '#F43F5E',
  cyan: '#06B6D4',
};

interface ThemeContextProps {
  theme: AppTheme;
  currentMode: ThemeMode;
  activeThemeName: ThemeName;
  setThemeMode: (mode: ThemeMode) => void;
  accentColor: string;
  changeAccentColor: (colorId: string) => Promise<void>;
  changeTheme: (mode: ThemeMode) => void; // alias for setThemeMode
  themeMode: ThemeMode; // alias for currentMode
}

const ThemeContext = createContext<ThemeContextProps | null>(null);

export const useAppTheme = () => {
  const context = useContext(ThemeContext);
  if (!context)
    throw new Error('useAppTheme must be used within a ThemeProvider');
  return context;
};

// 🚨 HERE IS YOUR THEME PROVIDER 🚨
export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const systemTheme = useColorScheme();
  const safeSystemTheme: ThemeName = systemTheme === 'dark' ? 'dark' : 'light';

  const [currentMode, setCurrentMode] = useState<ThemeMode>('auto');
  const [accentColor, setAccentColor] = useState<string>('orange'); // default to orange
  const [isLoaded, setIsLoaded] = useState(false);

  // Load saved preference on boot
  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedMode = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (savedMode) setCurrentMode(savedMode as ThemeMode);
        
        const savedAccent = await AsyncStorage.getItem(ACCENT_STORAGE_KEY);
        if (savedAccent) setAccentColor(savedAccent);
      } catch (e) {
        console.error('Failed to load theme', e);
      } finally {
        setIsLoaded(true);
      }
    };
    loadTheme();
  }, []);

  const setThemeMode = async (mode: ThemeMode) => {
    setCurrentMode(mode);
    await AsyncStorage.setItem(THEME_STORAGE_KEY, mode);
  };

  const changeAccentColor = async (colorId: string) => {
    setAccentColor(colorId);
    await AsyncStorage.setItem(ACCENT_STORAGE_KEY, colorId);
  };

  // Determine exactly which theme to paint on the screen
  const activeThemeName: ThemeName =
    currentMode === 'auto' ? safeSystemTheme : (currentMode as ThemeName);

  // Extract the actual color and font object
  const baseTheme = allThemes[activeThemeName];

  // Inject the chosen accent color dynamically!
  const activePrimaryColor = ACCENT_COLOR_VALUES[accentColor] || ACCENT_COLOR_VALUES.orange;
  const theme: AppTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: activePrimaryColor,
    },
  };

  // Prevent a white flash on boot while checking AsyncStorage
  if (!isLoaded) return null;

  return (
    <ThemeContext.Provider
      value={{ 
        theme, 
        currentMode, 
        activeThemeName, 
        setThemeMode,
        accentColor,
        changeAccentColor,
        changeTheme: setThemeMode,
        themeMode: currentMode
      }}
    >
      {/* This styled-components provider wraps your app so styled() components work too! */}
      <StyledProvider theme={theme}>{children}</StyledProvider>
    </ThemeContext.Provider>
  );
};
