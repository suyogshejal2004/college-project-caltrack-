import messaging from '@react-native-firebase/messaging';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import notifee, { AndroidImportance } from '@notifee/react-native';
import { Logger } from '../utils/logger';
import { Platform } from 'react-native';

class NotificationService {
  /**
   * Request push notification permissions from the user.
   */
  async requestUserPermission(): Promise<boolean> {
    try {
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (enabled) {
        Logger.log('Notification permission granted.');
      } else {
        Logger.log('Notification permission denied.');
      }
      return enabled;
    } catch (error) {
      Logger.error('Error requesting notification permission', error);
      return false;
    }
  }

  /**
   * Get the FCM device token and save it to the current user's Firestore document.
   */
  async getFCMToken(): Promise<string | null> {
    try {
      const token = await messaging().getToken();
      console.log('FCM TOKEN:', token);
      if (token) {
        await this.saveTokenToFirestore(token);
        return token;
      }
      return null;
    } catch (error) {
      Logger.error('Failed to get FCM token', error);
      return null;
    }
  }

  /**
   * Save the FCM token to Firestore.
   */
  private async saveTokenToFirestore(token: string) {
    const uid = auth().currentUser?.uid;
    if (!uid) return;

    try {
      await firestore()
        .collection('users')
        .doc(uid)
        .set(
          {
            fcmToken: token,
            fcmTokenUpdatedAt: firestore.FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
      Logger.log('FCM Token saved to Firestore');
    } catch (error) {
      Logger.error('Failed to save FCM token to Firestore', error);
    }
  }

  /**
   * Sets up listeners for token refresh and foreground messages.
   * Returns an unsubscribe function to clean up listeners.
   */
  setupListeners(): () => void {
    // 1. Listen for token refreshes
    const unsubscribeTokenRefresh = messaging().onTokenRefresh(token => {
      this.saveTokenToFirestore(token);
    });

    // 2. Listen for foreground messages
    const unsubscribeForeground = messaging().onMessage(async remoteMessage => {
      Logger.log('A new FCM message arrived in foreground!', remoteMessage);
      
      // Use Notifee to display a local notification for foreground messages
      if (remoteMessage.notification) {
        try {
          const channelId = await notifee.createChannel({
            id: 'default_fcm',
            name: 'Default App Notifications',
            importance: AndroidImportance.HIGH,
          });

          await notifee.displayNotification({
            title: remoteMessage.notification.title,
            body: remoteMessage.notification.body,
            android: {
              channelId,
              importance: AndroidImportance.HIGH,
              // Add a small icon if available, otherwise it uses app default
              smallIcon: 'ic_launcher',
              pressAction: {
                id: 'default',
              },
            },
            data: remoteMessage.data,
          });
        } catch (error) {
          Logger.error('Failed to display foreground notification', error);
        }
      }
    });

    return () => {
      unsubscribeTokenRefresh();
      unsubscribeForeground();
    };
  }
}

export const notificationService = new NotificationService();
