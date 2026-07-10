/**
 * VoiceService.ts
 *
 * TypeScript wrapper for the native SpeechModule (SpeechModule.kt).
 * Uses Android's built-in SpeechRecognizer — zero extra packages needed.
 *
 * Usage:
 *   const text = await VoiceService.listen();  // resolves with recognized text
 *   VoiceService.stop();                        // stop early (still resolves)
 *   VoiceService.cancel();                      // cancel (rejects)
 *   VoiceService.onPartialResult(cb)            // real-time partial text
 *   VoiceService.onVolumeChanged(cb)            // mic volume 0–10 for waveform
 */

import {
  NativeModules,
  NativeEventEmitter,
  PermissionsAndroid,
  Platform,
} from 'react-native';

const { SpeechModule } = NativeModules;

// ─── Types ────────────────────────────────────────────────────────────────────

type PartialResultCallback = (partial: string) => void;
type VolumeCallback = (rms: number) => void;

// ─── Event emitter ────────────────────────────────────────────────────────────

const emitter = SpeechModule ? new NativeEventEmitter(SpeechModule) : null;

// ─── Permission helper ────────────────────────────────────────────────────────

const requestMicPermission = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') return true; // iOS handles via Info.plist

  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'Microphone Permission',
        message:
          'CalTrack needs microphone access to recognize your meal description via voice.',
        buttonNeutral: 'Ask Me Later',
        buttonNegative: 'Cancel',
        buttonPositive: 'Allow',
      },
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
};

// ─── Public API ───────────────────────────────────────────────────────────────

type EventSub = { remove: () => void } | null;
let _partialSub: EventSub = null;
let _volumeSub: EventSub = null;

const _removeListeners = () => {
  _partialSub?.remove();
  _volumeSub?.remove();
  _partialSub = null;
  _volumeSub = null;
};

export const VoiceService = {
  /**
   * Check if speech recognition is supported on this device.
   */
  isAvailable(): boolean {
    return !!SpeechModule;
  },

  /**
   * Start listening. Returns a Promise that resolves with the full recognized text.
   * @param locale  BCP-47 locale string, e.g. 'en-IN', 'hi-IN'. Defaults to 'en-IN'.
   * @param onPartial  Called with each intermediate result while speaking.
   * @param onVolume   Called with mic volume level (0–10) for waveform animation.
   */
  async listen(
    locale = 'en-IN',
    onPartial?: PartialResultCallback,
    onVolume?: VolumeCallback,
  ): Promise<string> {
    if (!SpeechModule) {
      throw new Error('Speech recognition not available on this platform.');
    }

    const granted = await requestMicPermission();
    if (!granted) {
      throw new Error('permission_denied');
    }

    // Attach event listeners
    _removeListeners();
    if (emitter) {
      if (onPartial) {
        _partialSub = emitter.addListener('onSpeechPartialResult', onPartial);
      }
      if (onVolume) {
        _volumeSub = emitter.addListener('onSpeechVolumeChanged', (rms: number) => {
          // Normalize dBFS to 0–10 range for UI
          onVolume(Math.max(0, Math.min(10, (rms + 2) * 0.9)));
        });
      }
    }

    try {
      const text: string = await SpeechModule.startListening(locale);
      return text;
    } finally {
      _removeListeners();
    }
  },

  /**
   * Stop listening early — the recognizer will finalize results and resolve the promise.
   */
  stop(): Promise<void> {
    return SpeechModule?.stopListening() ?? Promise.resolve();
  },

  /**
   * Cancel recognition — the promise will reject.
   */
  cancel(): Promise<void> {
    _removeListeners();
    return SpeechModule?.cancel() ?? Promise.resolve();
  },
};

export default VoiceService;
