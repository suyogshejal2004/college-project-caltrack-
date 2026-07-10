import { database } from './index';
import Food from './models/Food';
import AsyncStorage from '@react-native-async-storage/async-storage';
import localFoodsData from '../assets/foods.json';

const REMOTE_JSON_URL =
  'https://raw.githubusercontent.com/suyogshejal2004/caltrack-data/main/foods.json';

const LOCAL_SEED_KEY = '@local_foods_seeded_v2';
const REMOTE_VERSION_KEY = '@foods_remote_version';

// ─── Seed from bundled JSON (runs once, guaranteed even offline) ──────────────

export const seedLocalFoodsIfNeeded = async () => {
  try {
    const alreadySeeded = await AsyncStorage.getItem(LOCAL_SEED_KEY);
    if (alreadySeeded) return;

    const foods = (localFoodsData as any).foods;
    if (!foods || !Array.isArray(foods) || foods.length === 0) return;

    const foodsCollection = database.collections.get<Food>('foods');
    const existing = await foodsCollection.query().fetch();
    const existingIds = new Set(existing.map((f) => f.remoteId));

    const batchOps: any[] = [];
    const processedIds = new Set<string>();

    foods.forEach((food: any) => {
      if (!food?.id || !food?.name) return;
      if (existingIds.has(food.id)) return;
      if (processedIds.has(food.id)) return;
      processedIds.add(food.id);

      batchOps.push(
        foodsCollection.prepareCreate((dbFood: any) => {
          dbFood.remoteId = food.id;
          dbFood.name = food.name;
          dbFood.category = food.category || 'other';
          dbFood.emoji = food.emoji || '🍽️';
          dbFood.baseUnit = food.base?.unit || 'g';
          dbFood.baseQty = food.base?.qty || 100;
          dbFood.calories = food.nutrition?.calories || 0;
          dbFood.protein = food.nutrition?.protein || 0;
          dbFood.carbs = food.nutrition?.carbs || 0;
          dbFood.fat = food.nutrition?.fat || 0;
          dbFood.cholesterol = food.micros?.cholesterol || 0;
          dbFood.sodium = food.micros?.sodium || 0;
          dbFood.calcium = food.micros?.calcium || 0;
          dbFood.iron = food.micros?.iron || 0;
          dbFood.potassium = food.micros?.potassium || 0;
          dbFood.servingName = food.default_serving?.name || '1 serving';
          dbFood.servingGrams = food.default_serving?.grams || 100;
          dbFood.searchTerms = JSON.stringify(food.searchTerms || []);
          dbFood.tags = JSON.stringify(food.tags || []);
          dbFood.regions = JSON.stringify(food.regions || []);
          dbFood.isVerified = !!food.is_verified;
        }),
      );
    });

    if (batchOps.length > 0) {
      await database.write(async () => {
        await database.batch(...batchOps);
      });
      console.log(`🌱 Seeded ${batchOps.length} foods from bundled JSON`);
    }

    await AsyncStorage.setItem(LOCAL_SEED_KEY, 'true');
  } catch (err) {
    console.log('⚠️ Local seed failed:', err);
  }
};

// ─── Sync from remote GitHub JSON (requires internet, adds more foods) ────────

export const syncFoodsSilently = async () => {
  // Always seed from local bundle first (no-op if already done)
  await seedLocalFoodsIfNeeded();

  try {
    const timestamp = new Date().getTime();
    const fetchUrl = `${REMOTE_JSON_URL}?t=${timestamp}`;

    const response = await fetch(fetchUrl, {
      headers: {
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const remoteData = await response.json();

    if (!remoteData?.foods || !Array.isArray(remoteData.foods)) {
      console.log('⚠️ Remote JSON malformed. Skipping remote sync.');
      return;
    }

    const remoteVersion: number = remoteData.version || 0;

    // Safety guard: if remote JSON has no valid version, skip update entirely.
    // This prevents accidentally resetting the stored version on malformed data.
    if (remoteVersion < 1) {
      console.log('⚠️ Remote JSON missing version field. Skipping remote sync to preserve existing data.');
      return;
    }

    const savedVersion = await AsyncStorage.getItem(REMOTE_VERSION_KEY);

    if (savedVersion && parseInt(savedVersion) >= remoteVersion) {
      console.log(`✅ Remote foods up-to-date (v${remoteVersion})`);
      return;
    }

    const foodsCollection = database.collections.get<Food>('foods');
    const localFoods = await foodsCollection.query().fetch();
    console.log(`[SyncFoods] Local foods count before sync: ${localFoods.length}`);

    const existingMap = new Map(localFoods.map((f) => [f.remoteId, f]));

    const batchOps: any[] = [];

    const assignFoodFields = (dbFood: any, food: any) => {
      dbFood.name = food.name;
      dbFood.category = food.category || 'other';
      dbFood.emoji = food.emoji || '🍽️';
      dbFood.baseUnit = food.base?.unit || 'g';
      dbFood.baseQty = food.base?.qty || 100;
      dbFood.calories = food.nutrition?.calories || 0;
      dbFood.protein = food.nutrition?.protein || 0;
      dbFood.carbs = food.nutrition?.carbs || 0;
      dbFood.fat = food.nutrition?.fat || 0;
      dbFood.cholesterol = food.micros?.cholesterol || 0;
      dbFood.sodium = food.micros?.sodium || 0;
      dbFood.calcium = food.micros?.calcium || 0;
      dbFood.iron = food.micros?.iron || 0;
      dbFood.potassium = food.micros?.potassium || 0;
      dbFood.servingName = food.default_serving?.name || '1 serving';
      dbFood.servingGrams = food.default_serving?.grams || 100;
      dbFood.searchTerms = JSON.stringify(food.searchTerms || []);
      dbFood.tags = JSON.stringify(food.tags || []);
      dbFood.regions = JSON.stringify(food.regions || []);
      dbFood.isVerified = !!food.is_verified;
    };

    const processedIds = new Set<string>();

    remoteData.foods.forEach((food: any) => {
      if (!food?.id || !food?.name) return;
      if (processedIds.has(food.id)) return;
      processedIds.add(food.id);

      const existingDbFood = existingMap.get(food.id);

      if (existingDbFood) {
        batchOps.push(
          existingDbFood.prepareUpdate((dbFood: any) => {
            assignFoodFields(dbFood, food);
          })
        );
      } else {
        batchOps.push(
          foodsCollection.prepareCreate((dbFood: any) => {
            dbFood.remoteId = food.id;
            assignFoodFields(dbFood, food);
          })
        );
      }
    });

    if (batchOps.length > 0) {
      await database.write(async () => {
        await database.batch(...batchOps);
      });
      console.log(`🚀 Synced ${batchOps.length} foods from remote (Updates & Inserts)`);
    } else {
      console.log('✅ No new remote foods to add');
    }

    await AsyncStorage.setItem(REMOTE_VERSION_KEY, remoteVersion.toString());
  } catch (err) {
    console.log('🔇 Remote sync failed (offline or error):', err);
  }
};
