import { database } from './index';
import Activity from './models/Activity';
import AsyncStorage from '@react-native-async-storage/async-storage';

const REMOTE_ACTIVITIES_JSON_URL =
  'https://raw.githubusercontent.com/suyogshejal2004/caltrack-data/refs/heads/main/activities.json';

const REMOTE_VERSION_KEY = '@activities_remote_version';

export const syncActivitiesSilently = async () => {
  try {
    const timestamp = new Date().getTime();
    const fetchUrl = `${REMOTE_ACTIVITIES_JSON_URL}?t=${timestamp}`;

    const response = await fetch(fetchUrl, {
      headers: {
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const remoteData = await response.json();

    if (!remoteData?.activities || !Array.isArray(remoteData.activities)) {
      console.log('⚠️ Remote activities JSON malformed. Skipping remote sync.');
      return;
    }

    const remoteVersion: number = remoteData.metadata?.version || 0;
    console.log(`[SyncActivities] Fetched remote activities. Version: ${remoteVersion}`);

    if (remoteVersion < 1) {
      console.log('⚠️ Remote activities JSON missing version field. Skipping remote sync to preserve existing data.');
      return;
    }

    const savedVersion = await AsyncStorage.getItem(REMOTE_VERSION_KEY);
    console.log(`[SyncActivities] Local saved version: ${savedVersion}`);

    if (savedVersion && parseInt(savedVersion) >= remoteVersion) {
      console.log(`✅ Remote activities up-to-date (v${remoteVersion})`);
      return;
    }

    const activitiesCollection = database.collections.get<Activity>('activities');
    const localActivities = await activitiesCollection.query().fetch();
    const existingMap = new Map(localActivities.map((a) => [a.remoteId, a]));

    const batchOps: any[] = [];

    const assignActivityFields = (dbActivity: any, activity: any) => {
      dbActivity.name = activity.name;
      dbActivity.emoji = activity.emoji || '🏃'; // Default emoji if missing
      dbActivity.met = activity.met || 1.0;
      dbActivity.category = activity.category || 'other';
      dbActivity.unit = activity.unit || 'min';
      dbActivity.searchTerms = JSON.stringify(activity.searchTerms || []);
      dbActivity.tags = JSON.stringify(activity.tags || []);
      dbActivity.isVerified = !!activity.is_verified || true;
    };

    const processedIds = new Set<string>();

    remoteData.activities.forEach((activity: any) => {
      // Activity JSON uses integer 'id' or string 'id' and sometimes 'slug'
      // We will use stringified 'id' or 'slug'
      const remoteId = String(activity.id || activity.slug);
      if (!remoteId || !activity.name) return;
      
      if (processedIds.has(remoteId)) return;
      processedIds.add(remoteId);

      const existingDbActivity = existingMap.get(remoteId);

      if (existingDbActivity) {
        batchOps.push(
          existingDbActivity.prepareUpdate((dbActivity: any) => {
            assignActivityFields(dbActivity, activity);
          })
        );
      } else {
        batchOps.push(
          activitiesCollection.prepareCreate((dbActivity: any) => {
            dbActivity.remoteId = remoteId;
            assignActivityFields(dbActivity, activity);
          })
        );
      }
    });

    if (batchOps.length > 0) {
      await database.write(async () => {
        await database.batch(...batchOps);
      });
      console.log(`🚀 Synced ${batchOps.length} activities from remote (Updates & Inserts)`);
    } else {
      console.log('✅ No new remote activities to add');
    }

    await AsyncStorage.setItem(REMOTE_VERSION_KEY, remoteVersion.toString());
  } catch (err) {
    console.log('🔇 Remote activities sync failed (offline or error):', err);
  }
};
