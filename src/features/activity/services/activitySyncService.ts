import { database } from '../../../database';
import Activity from '../../../database/models/Activity';
import activitiesData from '../../../assets/activities.json';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Logger } from '../../../utils/logger';

export const syncActivitiesSilently = async () => {
  try {
    const isSeeded = await AsyncStorage.getItem('@activities_seeded');
    if (isSeeded === 'true') {
      return;
    }

    const activitiesCollection = database.collections.get<Activity>('activities');
    const existingActivities = await activitiesCollection.query().fetch();
    
    // If we already have activities and flag wasn't set, just set the flag and skip
    if (existingActivities.length > 0) {
      await AsyncStorage.setItem('@activities_seeded', 'true');
      return;
    }

    const batchOperations: any[] = [];

    activitiesData.activities.forEach((activity: any) => {
      if (!activity || !activity.id || !activity.name) return;

      batchOperations.push(
        activitiesCollection.prepareCreate((dbActivity: any) => {
          dbActivity.remoteId = activity.id;
          dbActivity.name = activity.name;
          dbActivity.emoji = activity.emoji || '🏃';
          dbActivity.met = activity.met || 3.0;
          dbActivity.category = activity.category || 'cardio';
          dbActivity.searchTerms = JSON.stringify([
            activity.name.toLowerCase(),
            activity.category.toLowerCase()
          ]);
          dbActivity.tags = JSON.stringify(['app_default']);
          dbActivity.isVerified = true;
        }),
      );
    });

    if (batchOperations.length > 0) {
      await database.write(async () => {
        await database.batch(...batchOperations);
      });
      Logger.log(`🚀 Successfully seeded ${batchOperations.length} activities!`);
      await AsyncStorage.setItem('@activities_seeded', 'true');
    }
  } catch (error) {
    Logger.error('🔇 Silent Activity Sync Failed:', error);
  }
};
