/**
 * useCustomCups.ts
 * Persists user-created custom cup sizes to AsyncStorage.
 */
import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@water:custom_cups';

export interface CustomCup {
  id: string;
  emoji: string;
  label: string;
  ml: number;
}

export function useCustomCups() {
  const [customCups, setCustomCups] = useState<CustomCup[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (raw) {
        try { setCustomCups(JSON.parse(raw)); } catch {}
      }
    });
  }, []);

  const save = useCallback(async (cups: CustomCup[]) => {
    setCustomCups(cups);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cups));
  }, []);

  const addCup = useCallback(async (cup: Omit<CustomCup, 'id'>) => {
    const newCup: CustomCup = { ...cup, id: `custom_${Date.now()}` };
    const updated = [...customCups, newCup];
    await save(updated);
    return newCup;
  }, [customCups, save]);

  const removeCup = useCallback(async (id: string) => {
    const updated = customCups.filter(c => c.id !== id);
    await save(updated);
  }, [customCups, save]);

  return { customCups, addCup, removeCup };
}
