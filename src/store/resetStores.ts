/**
 * resetStores.ts
 *
 * Central reset point for all user-scoped Zustand stores.
 * Called on logout to clear UI state without touching WatermelonDB.
 *
 * Pattern: each store exports a `reset()` action that restores defaults.
 * Add any new user-scoped store's reset here.
 */
import { useWaterSettingsStore } from '../features/home/tracker/store/useWaterSettingsStore';

export function resetAllUserStores(): void {
  useWaterSettingsStore.getState().reset();
  // Add future user-scoped store resets here, e.g.:
  // useSomeOtherStore.getState().reset();
}
