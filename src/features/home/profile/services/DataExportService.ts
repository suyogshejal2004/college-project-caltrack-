import { database } from '../../../../database';
import { Platform } from 'react-native';
import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import { pick, types, isErrorWithCode, errorCodes, saveDocuments } from '@react-native-documents/picker';
import { Logger } from '../../../../utils/logger';

export class DataExportService {
  /**
   * Exports all user data into a single JSON file and opens the native Share Sheet.
   */
  static async exportData(userId: string): Promise<boolean> {
    try {
      const collections = [
        'daily_logs',
        'food_logs',
        'water_logs',
        'weight_logs',
        'step_logs',
        'activity_logs',
        'custom_foods',
      ];

      const exportData: Record<string, any[]> = {};

      for (const table of collections) {
        const collection = database.collections.get(table);
        // We only fetch records belonging to the current user (if user_id exists on the table)
        // Note: daily_logs, weight_logs, step_logs, custom_foods definitely have user_id.
        // food_logs, water_logs, activity_logs have user_id too (added in v17).
        const records = await collection.query().fetch();
        
        // Filter by userId in JS to be safe, in case the query builder is complex
        const userRecords = records.filter((r: any) => r.userId === userId || r.user_id === userId);
        
        // Convert to plain JS objects, preserving the ID
        exportData[table] = userRecords.map((r: any) => ({
          ...r._raw,
        }));
      }

      exportData.metadata = [
        {
          version: 1,
          exportedAt: Date.now(),
          userId,
        },
      ];

      const jsonString = JSON.stringify(exportData, null, 2);
      
      // Write to temp file in Caches directory
      const fileName = `CalTrack_Backup_${Date.now()}`;
      const path = `${RNFS.CachesDirectoryPath}/${fileName}.json`;
      await RNFS.writeFile(path, jsonString, 'utf8');



      if (Platform.OS === 'android') {
        // Use native Document Picker's "save file" intent on Android, totally bypassing Share bugs
        await saveDocuments({
          sourceUris: [`file://${path}`],
          mimeType: 'application/json',
          fileName: `${fileName}.json`,
        });
      } else {
        // Share sheet on iOS is excellent
        await Share.open({
          url: `file://${path}`,
          type: 'application/json',
          title: 'Export CalTrack Data',
          failOnCancel: false,
        });
      }

      return true;
    } catch (error: any) {
      Logger.error('Export failed', error);
      throw new Error(error.message || 'Failed to export data');
    }
  }

  /**
   * Prompts the user to pick a JSON file, parses it, and inserts missing records.
   */
  static async importData(userId: string): Promise<number> {
    try {
      const results = await pick({
        type: [types.allFiles],
        copyTo: 'cachesDirectory',
      });

      if (!results || results.length === 0 || !results[0].uri) {
        throw new Error('No file selected');
      }

      const result = results[0];

      // Read file content
      // On some platforms, decode URI might be needed for RNFS
      let fileUri = result.uri;
      if (!fileUri.startsWith('file://') && !fileUri.startsWith('content://')) {
        fileUri = `file://${fileUri}`;
      }
        
      const fileContent = await RNFS.readFile(fileUri, 'utf8');
      const parsedData = JSON.parse(fileContent);

      if (!parsedData.metadata || parsedData.metadata[0].userId !== userId) {
        throw new Error('This backup file belongs to a different account or is invalid.');
      }

      const collections = [
        'daily_logs',
        'food_logs',
        'water_logs',
        'weight_logs',
        'step_logs',
        'activity_logs',
        'custom_foods',
      ];

      const batchOps: any[] = [];
      let importedCount = 0;

      for (const table of collections) {
        if (!parsedData[table] || !Array.isArray(parsedData[table])) continue;

        const collection = database.collections.get(table);
        const existingRecords = await collection.query().fetch();
        const existingIds = new Set(existingRecords.map((r: any) => r.id));

        for (const item of parsedData[table]) {
          if (!existingIds.has(item.id)) {
            batchOps.push(
              collection.prepareCreate((record: any) => {
                // By copying the entire _raw object, we perfectly restore
                // the record, including its original 'id' and syncing status.
                Object.assign(record._raw, item);
                // Ensure it gets synced if you use sync
                record._raw._status = 'created'; 
              })
            );
            importedCount++;
          }
        }
      }

      if (batchOps.length > 0) {
        await database.write(async () => {
          await database.batch(...batchOps);
        });
      }

      return importedCount;
    } catch (error: any) {
      if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) {
        return 0; // User cancelled
      }
      Logger.error('Import failed', error);
      throw new Error(error.message || 'Failed to import data');
    }
  }
}
