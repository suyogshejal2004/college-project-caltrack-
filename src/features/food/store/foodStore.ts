import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface FoodItem {
  id: string;
  name: string;
  category: string;
  emoji: string;
  base: { unit: string; qty: number };
  nutrition: { calories: number; protein: number; carbs: number; fat: number };
  micros?: { cholesterol: number; sodium: number; calcium: number; iron: number; potassium: number };
  default_serving: { name: string; grams: number };
  regions?: string[];
  tags?: string[];
  searchTerms?: string[];
  is_verified: boolean;
  updatedAt?: string;
}

export interface BasketItem {
  food: FoodItem;
  quantity: number;
  unit: 'serving' | 'grams';
}

interface FoodState {
  // Data
  recentFoods: FoodItem[];
  favorites: FoodItem[];
  basketFoods: BasketItem[];
  selectedFood: FoodItem | null;
  
  // Premium & Limits
  isProUser: boolean;
  apiUsageCount: number;
  lastApiUsageDate: string | null;

  // Actions
  addRecentFood: (food: FoodItem) => void;
  removeRecentFood: (foodId: string) => void;
  toggleFavorite: (food: FoodItem) => void;
  removeFavoriteFood: (foodId: string) => void;
  addToBasket: (item: BasketItem) => void;
  removeFromBasket: (foodId: string) => void;
  clearBasket: () => void;
  setSelectedFood: (food: FoodItem | null) => void;
  incrementApiUsage: () => void;
  decrementApiUsage: () => void;
  setProUser: (isPro: boolean) => void;
  checkAndResetDailyLimit: () => void;
}

export const useFoodStore = create<FoodState>()(
  persist(
    (set, get) => ({
      recentFoods: [],
      favorites: [],
      basketFoods: [],
      selectedFood: null,
      isProUser: false, // Mocked to false by default (will show ads)
      apiUsageCount: 0,
      lastApiUsageDate: null,

      addRecentFood: (food) => set((state) => {
        const filtered = state.recentFoods.filter((f) => f.id !== food.id);
        const newRecent = [food, ...filtered].slice(0, 20);
        return { recentFoods: newRecent };
      }),

      removeRecentFood: (foodId) => set((state) => ({
        recentFoods: state.recentFoods.filter((f) => f.id !== foodId)
      })),

      toggleFavorite: (food) => set((state) => {
        const isFav = state.favorites.some((f) => f.id === food.id);
        if (isFav) {
          return { favorites: state.favorites.filter((f) => f.id !== food.id) };
        } else {
          return { favorites: [food, ...state.favorites] };
        }
      }),

      removeFavoriteFood: (foodId) => set((state) => ({
        favorites: state.favorites.filter((f) => f.id !== foodId)
      })),

      addToBasket: (item) => set((state) => {
        // If it exists, update it. If not, add it.
        const existingIndex = state.basketFoods.findIndex((b) => b.food.id === item.food.id);
        if (existingIndex >= 0) {
          const newBasket = [...state.basketFoods];
          newBasket[existingIndex] = item;
          return { basketFoods: newBasket };
        }
        return { basketFoods: [...state.basketFoods, item] };
      }),

      removeFromBasket: (foodId) => set((state) => ({
        basketFoods: state.basketFoods.filter((b) => b.food.id !== foodId)
      })),

      clearBasket: () => set({ basketFoods: [] }),

      setSelectedFood: (food) => set({ selectedFood: food }),

      incrementApiUsage: () => set((state) => ({
        apiUsageCount: state.apiUsageCount + 1,
        lastApiUsageDate: new Date().toISOString().split('T')[0],
      })),

      decrementApiUsage: () => set((state) => ({
        apiUsageCount: Math.max(0, state.apiUsageCount - 1),
      })),

      setProUser: (isPro) => set({ isProUser: isPro }),

      checkAndResetDailyLimit: () => {
        const today = new Date().toISOString().split('T')[0];
        const state = get();
        if (state.lastApiUsageDate !== today) {
          set({ apiUsageCount: 0, lastApiUsageDate: today });
        }
      },
    }),
    {
      name: 'food-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ 
        recentFoods: state.recentFoods, 
        favorites: state.favorites,
        isProUser: state.isProUser,
        apiUsageCount: state.apiUsageCount,
        lastApiUsageDate: state.lastApiUsageDate
      }), // only persist these fields
    }
  )
);
