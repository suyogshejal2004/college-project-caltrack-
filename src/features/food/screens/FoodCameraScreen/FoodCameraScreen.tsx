import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  StatusBar,
  Dimensions,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useNavigation, useRoute, useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { X, Images, ScanLine, Camera as CameraIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import {
  launchImageLibrary,
  ImageLibraryOptions,
} from 'react-native-image-picker';
import Toast from 'react-native-toast-message';
import { Logger } from '../../../../utils/logger';

import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
  CommonResolutions,
} from 'react-native-vision-camera';
// @ts-ignore
import ImageResizer from '@bam.tech/react-native-image-resizer';
import RNFS from 'react-native-fs';

import { database } from '../../../../database';
import { SubscriptionHelper } from '../../../../utils/SubscriptionHelper';
import RemoteConfigService from '../../../../services/RemoteConfigService';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';
import { Q } from '@nozbe/watermelondb';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

// Gallery picker options — NO maxWidth/maxHeight here.
// Those options in react-native-image-picker crop the image to fit
// a square bounding box, which distorts portrait/landscape photos.
// We handle resizing ourselves after picking via ImageResizer (mode:'contain').
const GALLERY_OPTIONS = {
  mediaType: 'photo' as const,
  includeBase64: false,   // we'll read base64 ourselves after resizing
  quality: 1.0 as const,  // keep full quality; ImageResizer will compress
};

const CORNER_SIZE = wp('7%');
const CORNER_THICKNESS = 3;

const FoodCameraScreen = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const { mealName, selectedDateStr } = route.params || {};

  const isFocused = useIsFocused();
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  // Prevent state updates after navigation tears down the component
  const isMounted = useRef(true);
  // Track whether a capture is currently in progress to block duplicate taps
  const isCapturing = useRef(false);

  // Unmount guard
  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    const checkAiLimits = async () => {
      try {
        const access = await RemoteConfigService.checkAiLimitAccess();
        if (!access.allowed) {
          if (access.reason === 'disabled') {
            Toast.show({ type: 'info', text1: t('Home.aiDisabled', 'AI scanning is temporarily disabled.') });
            navigation.goBack();
          } else if (access.reason === 'limit_reached') {
            if (!SubscriptionHelper.isPro() && access.showModal) {
              Toast.show({ type: 'error', text1: t('Home.aiScansDesc', 'Unlock unlimited AI food scanning with CalTrack Pro.') });
              navigation.replace(ScreenNames.BillingSubscriptionsScreen);
            } else {
              Toast.show({ type: 'error', text1: t('Home.aiLimitReached', 'You have reached your AI scan limit.') });
              navigation.goBack();
            }
          }
        }
      } catch (e) {
        Logger.error('Failed to check limits', e);
      }
    };
    if (isFocused) {
      checkAiLimits();
    }
  }, [isFocused, navigation, t]);

  // Activate camera shortly after screen focus to avoid Android initialization freezes
  useEffect(() => {
    if (isFocused) {
      const timer = setTimeout(() => {
        if (isMounted.current) setIsCameraActive(true);
      }, 300);
      return () => clearTimeout(timer);
    } else {
      // Only deactivate if NOT mid-capture — deactivating during capture causes "Camera is closed"
      if (!isCapturing.current && isMounted.current) {
        setIsCameraActive(false);
      }
    }
  }, [isFocused]);

  // Vision Camera
  const device = useCameraDevice('back');
  const { hasPermission, requestPermission } = useCameraPermission();
  const photoOutput = usePhotoOutput({
    // Use a standard 16:9 format (FHD) to match modern phone screens
    // Custom non-standard sizes can cause "Camera is closed" crashes on Android devices
    targetResolution: CommonResolutions.FHD_16_9,
  });
  const camera = useRef<any>(null);

  // Animated viewfinder scan line
  const scanAnim = useRef(new Animated.Value(0)).current;
  // Corner pulse
  const pulseAnim = useRef(new Animated.Value(0.85)).current;

  // Handle permissions on mount
  useEffect(() => {
    if (!hasPermission) {
      requestPermission();
    }
  }, [hasPermission, requestPermission]);

  useEffect(() => {
    // Scan line loop
    Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: 1,
          duration: 2200,
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: 2200,
          useNativeDriver: true,
        }),
      ]),
    ).start();

    // Corner pulse loop
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.85,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, [scanAnim, pulseAnim]);

  const navigateToScanner = (uri: string, base64: string) => {
    navigation.replace('AiScannerScreen', {
      imageUri: uri,
      imageBase64: base64,
      mealName,
      selectedDateStr,
    });
  };

  const handleCapture = async () => {
    // Limits are now strictly enforced on focus (checkAiLimits), 
    // which automatically redirects the user out if they run out of scans or AI is disabled.
    // Block if camera not active, already capturing, or no camera ref
    if (!camera.current || isCapturing.current || !isCameraActive) return;

    isCapturing.current = true;
    if (isMounted.current) setIsProcessing(true);

    try {
      // Take high-res photo using photoOutput (v5 architecture)
      const photoFile = await photoOutput.capturePhotoToFile(
        {
          flashMode: 'off',
          enableShutterSound: true,
        },
        {},
      );

      // Compress and resize for AI payload
      const imagePath = `file://${photoFile.filePath}`;
      const resizedImage = await ImageResizer.createResizedImage(
        imagePath,
        1024,
        1024,
        'JPEG',
        50, // 50% quality
        0,
        undefined,
        false,
        { mode: 'contain', onlyScaleDown: true },
      );

      // Read to base64
      const base64 = await RNFS.readFile(resizedImage.uri, 'base64');

      // Small delay lets Vision Camera finish file I/O before the lifecycle is torn down
      await new Promise(resolve => setTimeout(resolve, 80));
      navigateToScanner(resizedImage.uri, base64);
    } catch (err: any) {
      // "Camera is closed" fires when the lifecycle shuts down mid-capture
      // (e.g. double-tap, back navigation). Treat it as a benign cancellation.
      const msg: string = err?.message || '';
      if (msg.toLowerCase().includes('camera is closed') ||
          msg.toLowerCase().includes('imagecaptureexception')) {
        Logger.warn('[FoodCamera] Capture aborted — camera closed (benign).');
      } else {
        Logger.error('[FoodCamera] Capture error:', err);
        Toast.show({ type: 'error', text1: t('FoodCamera.cameraError') });
      }
      if (isMounted.current) setIsProcessing(false);
    } finally {
      isCapturing.current = false;
    }
  };

  const handleGallery = async () => {
    // Limits are enforced strictly on focus.
    if (isProcessing) return;
    try {
      const response = await launchImageLibrary(
        GALLERY_OPTIONS as ImageLibraryOptions,
      );
      if (response.didCancel) return;
      if (response.errorCode) {
        Toast.show({
          type: 'error',
          text1: t('FoodCamera.galleryError'),
          text2: response.errorMessage,
        });
        return;
      }
      const asset = response.assets?.[0];
      if (!asset?.uri) return;

      if (isMounted.current) setIsProcessing(true);

      // Resize proportionally (contain, never crop) — same pipeline as camera capture
      const resized = await ImageResizer.createResizedImage(
        asset.uri,
        1024,
        1024,
        'JPEG',
        50,           // 50% quality, same as camera
        0,            // no rotation
        undefined,
        false,
        { mode: 'contain', onlyScaleDown: true },  // preserves aspect ratio
      );

      const base64 = await RNFS.readFile(resized.uri, 'base64');
      navigateToScanner(resized.uri, base64);
    } catch (err) {
      Logger.error('[FoodCamera] Gallery error:', err);
      Toast.show({ type: 'error', text1: t('FoodCamera.galleryError') });
      if (isMounted.current) setIsProcessing(false);
    }
  };

  // Scan line translateY — moves from top to bottom of viewfinder
  const VFINDER_H = SCREEN_W * 0.72;
  const scanTranslateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, VFINDER_H - 2],
  });

  // Bypass strict JSX types for Vision Camera
  const VisionCamera = Camera as any;

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />

      {/* ── Live Camera Preview ──────────────────────────────────────────────── */}
      {hasPermission && device != null ? (
        <VisionCamera
          ref={camera}
          resizeMode="cover"
          style={StyleSheet.absoluteFill}
          device={device}
          outputs={[photoOutput]}
          isActive={isCameraActive}
          enableZoomGesture={true}
        />
      ) : (
        <View style={styles.bg}>
          {!hasPermission && (
            <View style={styles.permissionContainer}>
              <CameraIcon color="rgba(255,255,255,0.4)" size={wp('12%')} />
              <Text style={styles.permissionText}>
                Camera permission is required.
              </Text>
              <TouchableOpacity
                style={styles.permissionBtn}
                onPress={() => Linking.openSettings()}
              >
                <Text style={styles.permissionBtnText}>Open Settings</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* ── Dark overlay to ensure UI visibility (optional tint) ───────────── */}
      <View style={styles.overlayTint} />

      {/* ── Close button ───────────────────────────────────────────────────── */}
      <TouchableOpacity
        style={[styles.closeBtn, { top: insets.top + hp('1.5%') }]}
        onPress={() => navigation.goBack()}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        activeOpacity={0.8}
        disabled={isProcessing}
      >
        <X color="#FFF" size={wp('5.5%')} />
      </TouchableOpacity>

      {/* ── Title ──────────────────────────────────────────────────────────── */}
      <View style={[styles.headerArea, { marginTop: insets.top + hp('7%') }]}>
        <Text style={styles.headerTitle}>{t('FoodCamera.title')}</Text>
        <Text style={styles.headerSubtitle}>{t('FoodCamera.subtitle')}</Text>
      </View>

      {/* ── Viewfinder ─────────────────────────────────────────────────────── */}
      <Animated.View
        style={[
          styles.viewfinderWrapper,
          { transform: [{ scale: pulseAnim }] },
        ]}
      >
        <View style={[styles.corner, styles.cornerTL]} />
        <View style={[styles.corner, styles.cornerTR]} />
        <View style={[styles.corner, styles.cornerBL]} />
        <View style={[styles.corner, styles.cornerBR]} />

        <Animated.View
          style={[
            styles.scanLine,
            { transform: [{ translateY: scanTranslateY }] },
          ]}
        />

        <View style={styles.viewfinderCenter}>
          <ScanLine color="rgba(255,255,255,0.25)" size={wp('16%')} />
        </View>
      </Animated.View>

      {/* ── Hint label ─────────────────────────────────────────────────────── */}
      <View style={styles.hintBadge}>
        <Text style={styles.hintText}>{t('FoodCamera.hint')}</Text>
      </View>

      {/* ── Bottom controls ────────────────────────────────────────────────── */}
      <View
        style={[styles.bottomBar, { paddingBottom: insets.bottom + hp('2%') }]}
      >
        {/* Gallery */}
        <TouchableOpacity
          style={styles.sideBtn}
          onPress={handleGallery}
          activeOpacity={0.75}
          disabled={isProcessing}
        >
          <View style={styles.sideBtnInner}>
            <Images color="#FFF" size={wp('6%')} />
          </View>
          <Text style={styles.sideBtnLabel}>{t('FoodCamera.gallery')}</Text>
        </TouchableOpacity>

        {/* Shutter */}
        <TouchableOpacity
          style={[styles.shutterOuter, isProcessing && { opacity: 0.5 }]}
          onPress={handleCapture}
          activeOpacity={0.85}
          disabled={isProcessing || !hasPermission || device == null}
        >
          {isProcessing ? (
            <ActivityIndicator size="small" color="#FFF" />
          ) : (
            <View style={styles.shutterInner} />
          )}
        </TouchableOpacity>

        {/* Placeholder to balance layout */}
        <View style={[styles.sideBtn, { opacity: 0 }]} />
      </View>
    </View>
  );
};

const VFINDER_SIZE = SCREEN_W * 0.9;
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
    alignItems: 'center',
  },
  bg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#0a0a0f',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayTint: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.2)', // Slight darkening to make white text readable
    pointerEvents: 'none',
  },

  permissionContainer: {
    alignItems: 'center',
    gap: hp('2%'),
  },
  permissionText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: wp('4%'),
  },
  permissionBtn: {
    paddingHorizontal: wp('6%'),
    paddingVertical: hp('1.5%'),
    backgroundColor: '#8b5cf6',
    borderRadius: wp('2%'),
  },
  permissionBtnText: {
    color: '#FFF',
    fontWeight: 'bold',
  },

  // Close
  closeBtn: {
    position: 'absolute',
    right: wp('5%'),
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },

  // Header
  headerArea: {
    alignItems: 'center',
    marginBottom: hp('3%'),
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  headerTitle: {
    color: '#FFF',
    fontSize: wp('5.5%'),
    fontWeight: '800',
    letterSpacing: 0.3,
    marginBottom: hp('0.5%'),
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: wp('3.8%'),
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },

  // Viewfinder
  viewfinderWrapper: {
    width: VFINDER_SIZE,
    height: VFINDER_SIZE,
    borderRadius: wp('4%'),
    overflow: 'hidden',
    backgroundColor: 'transparent',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: '#8b5cf6',
    zIndex: 5,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderTopLeftRadius: wp('2.5%'),
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderTopRightRadius: wp('2.5%'),
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderBottomLeftRadius: wp('2.5%'),
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderBottomRightRadius: wp('2.5%'),
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#8b5cf6',
    shadowColor: '#8b5cf6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 4,
    zIndex: 4,
  },
  viewfinderCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Hint badge
  hintBadge: {
    marginTop: hp('3%'),
    paddingHorizontal: wp('6%'),
    paddingVertical: hp('1.2%'),
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 100,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  hintText: {
    color: '#FFF',
    fontSize: wp('4%'),
    fontWeight: '600',
    textAlign: 'center',
  },

  // Bottom bar
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('10%'),
    paddingTop: hp('3%'),
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  sideBtn: {
    alignItems: 'center',
    gap: hp('0.8%'),
    width: wp('16%'),
  },
  sideBtnInner: {
    width: wp('13%'),
    height: wp('13%'),
    borderRadius: wp('6.5%'),
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  sideBtnLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: wp('3%'),
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },

  // Shutter
  shutterOuter: {
    width: wp('20%'),
    height: wp('20%'),
    borderRadius: wp('10%'),
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  shutterInner: {
    width: wp('14%'),
    height: wp('14%'),
    borderRadius: wp('7%'),
    backgroundColor: '#FFF',
  },
});

export default FoodCameraScreen;
