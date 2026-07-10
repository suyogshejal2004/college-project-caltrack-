import { database } from '../../../database';
import Activity from '../../../database/models/Activity';
import ActivityLog from '../../../database/models/ActivityLog';
import DailyLog from '../../../database/models/DailyLog';
import { Q } from '@nozbe/watermelondb';
import { Logger } from '../../../utils/logger';
import auth from '@react-native-firebase/auth';

export interface ActivityItem {
  id: string;
  name: string;
  emoji: string;
  met: number;
  category: string;
  searchTerms?: string[];
  tags?: string[];
  is_verified: boolean;
}

export const activityLocalService = {
  searchLocalActivities: async (query: string, limit = 15, page = 0): Promise<ActivityItem[]> => {
    if (!query) return [];

    try {
      const activitiesCollection = database.collections.get<Activity>('activities');
      const lowerQuery = query.toLowerCase();

      const results = await activitiesCollection
        .query(
          Q.where('name', Q.like(`%${lowerQuery}%`)),
          Q.take(limit),
          Q.skip(page * limit)
        )
        .fetch();

      return results.map(activityLocalService.mapDbToActivityItem);
    } catch (error) {
      Logger.error('Error searching local activities', error);
      return [];
    }
  },

  getPersonalActivities: async (limit = 15, page = 0): Promise<ActivityItem[]> => {
    try {
      const activitiesCollection = database.collections.get<Activity>('activities');
      const results = await activitiesCollection
        .query(
          Q.where('tags', Q.like('%"custom_activity"%')),
          Q.take(limit),
          Q.skip(page * limit)
        )
        .fetch();

      return results.map(activityLocalService.mapDbToActivityItem);
    } catch (error) {
      Logger.error('Error fetching personal activities', error);
      return [];
    }
  },

  saveActivityToLocalDB: async (activity: ActivityItem) => {
    try {
      const activitiesCollection = database.collections.get<Activity>('activities');

      await database.write(async () => {
        const existing = await activitiesCollection
          .query(Q.where('remote_id', activity.id))
          .fetch();
        
        if (existing.length > 0) return;

        await activitiesCollection.create((dbActivity: any) => {
          dbActivity.remoteId = activity.id;
          dbActivity.name = activity.name;
          dbActivity.emoji = activity.emoji;
          dbActivity.met = activity.met;
          dbActivity.category = activity.category;
          dbActivity.searchTerms = JSON.stringify(activity.searchTerms || []);
          dbActivity.tags = JSON.stringify(activity.tags || []);
          dbActivity.isVerified = activity.is_verified;
        });
      });
    } catch (error) {
      Logger.error('Error saving activity to local DB', error);
    }
  },

  logSingleActivity: async (
    activity: ActivityItem,
    durationMinutes: number,
    caloriesBurned: number,
    selectedDateStr: string,
  ): Promise<void> => {
    await database.write(async () => {
      const uid = auth().currentUser?.uid;
      if (!uid) return;

      // Get or create the DailyLog for the selected date
      const dailyLogsCollection = database.collections.get<DailyLog>('daily_logs');
      const existingLogs = await dailyLogsCollection
        .query(Q.where('user_id', uid), Q.where('date', selectedDateStr))
        .fetch();

      let dailyLog = existingLogs[0];
      if (!dailyLog) {
        dailyLog = await dailyLogsCollection.create((log: any) => {
          log.userId = uid;
          log.date = selectedDateStr;
          log.totalCalories = 0;
          log.totalProtein = 0;
          log.totalCarbs = 0;
          log.totalFat = 0;
        });
      }

      // Create the ActivityLog entry linked to the daily log
      const activityLogsCollection = database.collections.get<ActivityLog>('activity_logs');
      await activityLogsCollection.create((entry: any) => {
        entry.userId = uid;
        entry.dailyLogId = dailyLog.id;
        entry.activityId = activity.id;
        entry.name = activity.name;
        entry.emoji = activity.emoji;
        entry.durationMinutes = durationMinutes;
        entry.caloriesBurned = caloriesBurned;
      });
    });
  },

  updateActivityInLocalDB: async (activity: ActivityItem) => {
    try {
      const activitiesCollection = database.collections.get<Activity>('activities');
      await database.write(async () => {
        const existing = await activitiesCollection
          .query(Q.where('remote_id', activity.id))
          .fetch();
        
        if (existing.length > 0) {
          const itemToUpdate = existing[0];
          await itemToUpdate.update((dbActivity: any) => {
            dbActivity.name = activity.name;
            dbActivity.emoji = activity.emoji;
            dbActivity.met = activity.met;
            dbActivity.category = activity.category;
            dbActivity.searchTerms = JSON.stringify(activity.searchTerms || []);
            dbActivity.tags = JSON.stringify(activity.tags || ['custom_activity']);
          });
        }
      });
    } catch (error) {
      Logger.error('Error updating activity in local DB', error);
    }
  },

  mapDbToActivityItem: (dbActivity: Activity): ActivityItem => {
    let searchTerms = [];
    let tags = [];
    try {
      searchTerms = dbActivity.searchTerms ? JSON.parse(dbActivity.searchTerms) : [];
    } catch (e) { console.log('Error parsing searchTerms', e); }
    try {
      tags = dbActivity.tags ? JSON.parse(dbActivity.tags) : [];
    } catch (e) { console.log('Error parsing tags', e); }

    return {
      id: dbActivity.remoteId,
      name: dbActivity.name,
      emoji: dbActivity.emoji,
      met: dbActivity.met,
      category: dbActivity.category,
      searchTerms,
      tags,
      is_verified: dbActivity.isVerified,
    };
  },

  deleteActivityLog: async (logId: string): Promise<void> => {
    try {
      const activityLogsCollection = database.collections.get<ActivityLog>('activity_logs');
      await database.write(async () => {
        const logToDestroy = await activityLogsCollection.find(logId);
        await logToDestroy.destroyPermanently();
      });
    } catch (error) {
      Logger.error('Error deleting activity log', error);
    }
  },

  updateActivityLog: async (logId: string, durationMinutes: number, caloriesBurned: number): Promise<void> => {
    try {
      const activityLogsCollection = database.collections.get<ActivityLog>('activity_logs');
      await database.write(async () => {
        const logToUpdate = await activityLogsCollection.find(logId);
        await logToUpdate.update((log: any) => {
          log.durationMinutes = durationMinutes;
          log.caloriesBurned = caloriesBurned;
        });
      });
    } catch (error) {
      Logger.error('Error updating activity log', error);
    }
  },
};
