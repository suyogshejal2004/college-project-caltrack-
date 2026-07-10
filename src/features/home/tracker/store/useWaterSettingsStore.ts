import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { WaterUnit } from '../../../utils/waterUnitConverter';
import { syncWaterReminders } from '../services/waterNotificationService';

export type CupUnit = WaterUnit;
export type ReminderMode = 'static' | 'interval';
export type RepeatMode = 'everyday' | 'weekdays';
export type Ringtone = 'default' | 'waterdrop' | 'waterdrop2' | 'waterdrop3' | 'waterdroppop';

export interface WaterSettings {
  cupUnit: CupUnit;
  remindersEnabled: boolean;
  repeatMode: RepeatMode;
  reminderMode: ReminderMode;
  intervalMinutes: number;
  staticTimes: string[]; // e.g. ['08:00', '12:00']
  ringtone: Ringtone;
  vibrate: boolean;
  stopWhenGoalReached: boolean;
  customTitle: string;
  customMessage: string;

  setCupUnit: (unit: CupUnit) => void;
  setRemindersEnabled: (enabled: boolean) => void;
  setRepeatMode: (mode: RepeatMode) => void;
  setReminderMode: (mode: ReminderMode) => void;
  setIntervalMinutes: (mins: number) => void;
  setStaticTimes: (times: string[]) => void;
  setRingtone: (ringtone: Ringtone) => void;
  setVibrate: (vibrate: boolean) => void;
  setStopWhenGoalReached: (stop: boolean) => void;
  /** Resets all settings to defaults. Called on logout. */
  reset: () => void;
}

export const useWaterSettingsStore = create<WaterSettings>()(
  persist(
    (set, get) => ({
      cupUnit: 'ml',
      remindersEnabled: false,
      repeatMode: 'everyday',
      reminderMode: 'interval',
      intervalMinutes: 60,
      staticTimes: ['08:00', '12:00', '16:00', '20:00'],
      ringtone: 'default',
      vibrate: true,
      stopWhenGoalReached: true,
      customTitle: '',
      customMessage: '',

      setCupUnit: (cupUnit) => set({ cupUnit }),
      setRemindersEnabled: (remindersEnabled) => { set({ remindersEnabled }); syncWaterReminders(get()); },
      setRepeatMode: (repeatMode) => { set({ repeatMode }); syncWaterReminders(get()); },
      setReminderMode: (reminderMode) => { set({ reminderMode }); syncWaterReminders(get()); },
      setIntervalMinutes: (intervalMinutes) => { set({ intervalMinutes }); syncWaterReminders(get()); },
      setStaticTimes: (staticTimes) => { set({ staticTimes }); syncWaterReminders(get()); },
      setRingtone: (ringtone) => { set({ ringtone }); syncWaterReminders(get()); },
      setVibrate: (vibrate) => { set({ vibrate }); syncWaterReminders(get()); },
      setStopWhenGoalReached: (stopWhenGoalReached) => { set({ stopWhenGoalReached }); syncWaterReminders(get()); },
      setCustomTitle: (customTitle) => { set({ customTitle }); syncWaterReminders(get()); },
      setCustomMessage: (customMessage) => { set({ customMessage }); syncWaterReminders(get()); },

      // Resets all user-scoped settings to defaults on logout
      reset: () => set({
        cupUnit: 'ml',
        remindersEnabled: false,
        repeatMode: 'everyday',
        reminderMode: 'interval',
        intervalMinutes: 60,
        staticTimes: ['08:00', '12:00', '16:00', '20:00'],
        ringtone: 'default',
        vibrate: true,
        stopWhenGoalReached: true,
        customTitle: '',
        customMessage: '',
      }),
    }),
    {
      name: 'water-settings-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
