import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { syncAppReminders } from '../services/appNotificationService';

export interface NotificationSettings {
  mealReminders: boolean;
  dailySummaries: boolean;
  promotionalOffers: boolean;
  setMealReminders: (val: boolean) => void;
  setDailySummaries: (val: boolean) => void;
  setPromotionalOffers: (val: boolean) => void;
}

export const useNotificationSettingsStore = create<NotificationSettings>()(
  persist(
    (set, get) => ({
      mealReminders: true,
      dailySummaries: true,
      promotionalOffers: false,
      setMealReminders: (val) => {
        set({ mealReminders: val });
        // Auto-sync notifications when toggle changes
        syncAppReminders({ mealReminders: val, dailySummaries: get().dailySummaries }).catch(() => {});
      },
      setDailySummaries: (val) => {
        set({ dailySummaries: val });
        // Auto-sync notifications when toggle changes
        syncAppReminders({ mealReminders: get().mealReminders, dailySummaries: val }).catch(() => {});
      },
      setPromotionalOffers: (val) => set({ promotionalOffers: val }),
    }),
    {
      name: 'notification-settings-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
