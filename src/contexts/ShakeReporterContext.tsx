import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import RNShake from 'react-native-shake';
import { captureScreen } from 'react-native-view-shot';
import { navigationRef } from '../navigation/NavUtils/NavigationUtils';
import ReportBottomSheet from '../components/reporter/ReportBottomSheet';
import ReportModal from '../components/reporter/ReportModal';

interface ShakeReporterContextData {
  openReporter: () => void;
  closeReporter: () => void;
  openModalDirectly: (type: 'bug' | 'feature') => void;
}

const ShakeReporterContext = createContext<ShakeReporterContextData>({
  openReporter: () => {},
  closeReporter: () => {},
  openModalDirectly: () => {},
});

export const useShakeReporter = () => useContext(ShakeReporterContext);

export const ShakeReporterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isBottomSheetVisible, setBottomSheetVisible] = useState(false);
  const [isReportModalVisible, setReportModalVisible] = useState(false);
  const [reportType, setReportType] = useState<'bug' | 'feature'>('bug');
  const [screenshotUri, setScreenshotUri] = useState<string | null>(null);
  const [currentScreen, setCurrentScreen] = useState<string>('Unknown');
  
  const lastShakeTime = useRef<number>(0);
  const SHAKE_COOLDOWN_MS = 5000;

  const handleShake = async () => {
    const now = Date.now();
    if (now - lastShakeTime.current < SHAKE_COOLDOWN_MS) {
      return; // Debounce
    }
    lastShakeTime.current = now;
    
    await openReporter();
  };

  const openReporter = async () => {
    // 1. Capture screen before showing any UI!
    try {
      const uri = await captureScreen({
        format: 'jpg',
        quality: 0.8,
      });
      setScreenshotUri(uri);
    } catch (e) {
      console.warn('Failed to capture screenshot', e);
      setScreenshotUri(null);
    }

    // 2. Get current screen name
    if (navigationRef.isReady()) {
      setCurrentScreen(navigationRef.getCurrentRoute()?.name || 'Unknown');
    }

    // 3. Show bottom sheet
    setBottomSheetVisible(true);
  };

  const openModalDirectly = async (type: 'bug' | 'feature') => {
    // We capture screenshot only if they do 'bug', though maybe they didn't ask for it.
    // It's safer to not capture a screenshot automatically if they clicked from settings,
    // as it will just capture the Settings screen, which might not be the bug.
    // So we just open the modal with no screenshot.
    setScreenshotUri(null);
    if (navigationRef.isReady()) {
      setCurrentScreen(navigationRef.getCurrentRoute()?.name || 'Unknown');
    }
    setReportType(type);
    setReportModalVisible(true);
  };

  const closeReporter = () => {
    setBottomSheetVisible(false);
    setReportModalVisible(false);
    setScreenshotUri(null);
  };

  useEffect(() => {
    const subscription = RNShake.addListener(handleShake);
    return () => {
      subscription.remove();
    };
  }, []);

  const handleSelectOption = (option: 'bug' | 'feature' | 'screenshot' | 'support') => {
    setBottomSheetVisible(false);
    
    if (option === 'support') {
      import('react-native').then(({ Linking, Platform }) => {
        import('react-native-device-info').then((DeviceInfo) => {
          import('@react-native-firebase/auth').then((authModule) => {
            const uid = authModule.default().currentUser?.uid || 'Not Logged In';
            const version = DeviceInfo.default.getVersion();
            const os = Platform.OS;
            
            const subject = encodeURIComponent('Support Request - CalTrack AI');
            const body = encodeURIComponent(`\n\n\n--- Diagnostic Info ---\nApp Version: ${version}\nOS: ${os}\nUser ID: ${uid}`);
            Linking.openURL(`mailto:aquaalert.app@gmail.com?subject=${subject}&body=${body}`);
          });
        });
      });
      return;
    }

    // Small delay to allow bottom sheet to close smoothly before opening full modal
    setTimeout(() => {
      if (option === 'feature') {
        setReportType('feature');
        setScreenshotUri(null); // No screenshots for features by default
      } else if (option === 'bug') {
        setReportType('bug');
        setScreenshotUri(null); // Clear since they didn't pick "Report with screenshot"
      } else if (option === 'screenshot') {
        setReportType('bug');
        // Keep the existing screenshotUri
      }
      
      setReportModalVisible(true);
    }, 300);
  };

  return (
    <ShakeReporterContext.Provider value={{ openReporter, closeReporter, openModalDirectly }}>
      {children}
      
      <ReportBottomSheet
        visible={isBottomSheetVisible}
        onClose={() => setBottomSheetVisible(false)}
        onSelect={handleSelectOption}
      />

      <ReportModal
        visible={isReportModalVisible}
        onClose={() => setReportModalVisible(false)}
        type={reportType}
        screenshotUri={screenshotUri}
        currentScreen={currentScreen}
      />
    </ShakeReporterContext.Provider>
  );
};
