import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityItem } from '../services/activityLocalService';

interface ActivityStore {
  recentActivities: ActivityItem[];
  favorites: ActivityItem[];
  activityLogCount: number;
  
  incrementLogCount: () => void;
  addRecentActivity: (activity: ActivityItem) => void;
  removeRecentActivity: (activityId: string) => void;
  
  toggleFavorite: (activity: ActivityItem) => void;
  removeFavoriteActivity: (activityId: string) => void;
  
  clearHistory: () => void;
}

export const useActivityStore = create<ActivityStore>()(
  persist(
    (set, get) => ({
      recentActivities: [],
      favorites: [],
      activityLogCount: 0,

      incrementLogCount: () => {
        set((state) => ({ activityLogCount: state.activityLogCount + 1 }));
      },

      addRecentActivity: (activity) => {
        set((state) => {
          const filtered = state.recentActivities.filter((a) => a.id !== activity.id);
          return { recentActivities: [activity, ...filtered].slice(0, 50) };
        });
      },
      
      removeRecentActivity: (activityId) => {
        set((state) => ({
          recentActivities: state.recentActivities.filter((a) => a.id !== activityId),
        }));
      },

      toggleFavorite: (activity) => {
        set((state) => {
          const isFav = state.favorites.some((a) => a.id === activity.id);
          if (isFav) {
            return { favorites: state.favorites.filter((a) => a.id !== activity.id) };
          } else {
            return { favorites: [activity, ...state.favorites] };
          }
        });
      },
      
      removeFavoriteActivity: (activityId) => {
        set((state) => ({
          favorites: state.favorites.filter((a) => a.id !== activityId),
        }));
      },

      clearHistory: () => set({ recentActivities: [], favorites: [] }),
    }),
    {
      name: 'activity-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
