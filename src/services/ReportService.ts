import firestore from '@react-native-firebase/firestore';
import storage from '@react-native-firebase/storage';
import auth from '@react-native-firebase/auth';
import DeviceInfo from 'react-native-device-info';
import ImageResizer from '@bam.tech/react-native-image-resizer';
import { Platform } from 'react-native';

export type ReportType = 'bug' | 'feature';

export interface ReportPayload {
  title: string;
  description: string;
  screenshotUri?: string;
  currentScreen?: string;
}

class ReportService {
  /**
   * Compresses an image URI using react-native-image-resizer
   */
  async compressScreenshot(uri: string): Promise<string> {
    try {
      const result = await ImageResizer.createResizedImage(
        uri,
        1080, // max width
        1920, // max height
        'JPEG',
        80, // quality 0-100
        0, // rotation
        undefined, // outputPath
        false, // keepMeta
      );
      return result.uri;
    } catch (error) {
      console.warn('Screenshot compression failed, using original', error);
      return uri; // Fallback to original if compression fails
    }
  }

  /**
   * Uploads an image file to Firebase Storage
   */
  async uploadScreenshot(uri: string, reportId: string): Promise<string> {
    const userId = auth().currentUser?.uid || 'anonymous';
    const filename = `screenshot_${Date.now()}.jpg`;
    // As per user request, store under bug_reports/{reportId}/
    const storagePath = `bug_reports/${reportId}/${filename}`;
    
    const reference = storage().ref(storagePath);
    await reference.putFile(uri);
    
    return await reference.getDownloadURL();
  }

  /**
   * Gathers device and app technical metadata
   */
  getDeviceMetadata() {
    return {
      appVersion: DeviceInfo.getVersion(),
      buildNumber: DeviceInfo.getBuildNumber(),
      deviceModel: DeviceInfo.getModel(),
      osVersion: DeviceInfo.getSystemVersion(),
      platform: Platform.OS,
      timestamp: firestore.FieldValue.serverTimestamp(),
    };
  }

  /**
   * Submits the bug report or feature request to Firestore
   */
  async submitReport(type: ReportType, payload: ReportPayload): Promise<string> {
    const user = auth().currentUser;
    const userId = user?.uid || 'anonymous';
    
    // Create a new document reference to get the ID beforehand (useful for storage path)
    const collectionName = type === 'bug' ? 'bug_reports' : 'feature_requests';
    const docRef = firestore().collection(collectionName).doc();
    const reportId = docRef.id;

    let finalScreenshotUrl: string | null = null;

    if (type === 'bug' && payload.screenshotUri) {
      const compressedUri = await this.compressScreenshot(payload.screenshotUri);
      finalScreenshotUrl = await this.uploadScreenshot(compressedUri, reportId);
    }

    const reportData = {
      reportId,
      userId,
      title: payload.title,
      description: payload.description,
      currentScreen: payload.currentScreen || 'Unknown',
      screenshotUrl: finalScreenshotUrl,
      status: 'open',
      priority: 'normal',
      ...this.getDeviceMetadata(),
    };

    await docRef.set(reportData);
    
    // If it's a bug report, increment the user's submitted bug counter
    if (type === 'bug' && userId !== 'anonymous') {
      await firestore().doc(`users/${userId}`).set({
        bugReportsSubmitted: firestore.FieldValue.increment(1)
      }, { merge: true });
    }
    
    return reportId;
  }
}

export const reportService = new ReportService();
