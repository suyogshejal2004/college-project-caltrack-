/**
 * animations.ts
 * Reusable Reanimated 4 animation presets.
 * All easing uses Easing.bezier() which is worklet-safe in Reanimated 4.
 */

import { withTiming, withSpring, withDelay, Easing, SharedValue } from 'react-native-reanimated';

// ─── Worklet-safe bezier easings ─────────────────────────────────────────────
// Use Easing.bezier() — always worklet-serializable in Reanimated 4.
// Do NOT use Easing.out(Easing.exp) etc — the combinator closures are not worklets.

/** Expo ease-out  ~cubic-bezier(0.16, 1, 0.3, 1) */
export const EASE_OUT_EXPO  = Easing.bezier(0.16, 1, 0.3, 1);
/** Cubic ease-in-out */
export const EASE_IN_OUT    = Easing.bezier(0.65, 0, 0.35, 1);
/** Quart ease-out — snappy deceleration */
export const EASE_OUT_QUART = Easing.bezier(0.25, 1, 0.5, 1);

// ─── Spring configs ───────────────────────────────────────────────────────────

export const SPRING_SNAPPY = { damping: 18, stiffness: 280, mass: 0.8 };
export const SPRING_BOUNCY = { damping: 12, stiffness: 200, mass: 0.9 };
export const SPRING_GENTLE = { damping: 24, stiffness: 160 };

// ─── Entrance helpers ─────────────────────────────────────────────────────────

export const fadeSlideIn = (
  opacity: SharedValue<number>,
  translateY: SharedValue<number>,
  delay = 0,
  duration = 420,
) => {
  opacity.value    = withDelay(delay, withTiming(1, { duration, easing: EASE_OUT_EXPO }));
  translateY.value = withDelay(delay, withSpring(0, SPRING_SNAPPY));
};

export const animateProgress = (
  progress: SharedValue<number>,
  target: number,
  delay = 0,
  duration = 700,
) => {
  progress.value = withDelay(delay, withTiming(target, { duration, easing: EASE_OUT_EXPO }));
};
