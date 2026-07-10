import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RemoteConfigService from './RemoteConfigService';

export interface ChatMessage {
  id: string;
  text: string;
  createdAt: number;
  senderType: 'user' | 'support' | 'system';
}

const RATE_LIMIT_KEY = '@support_chat_rate_limit';

class SupportChatService {
  /**
   * Checks if the user is allowed to send another message today.
   */
  async canSendMessage(): Promise<boolean> {
    const maxMessages = RemoteConfigService.getSupportMaxMessagesPerDay();
    const today = new Date().toISOString().split('T')[0];
    
    try {
      const storedData = await AsyncStorage.getItem(RATE_LIMIT_KEY);
      if (storedData) {
        const parsed = JSON.parse(storedData);
        if (parsed.date === today) {
          return parsed.count < maxMessages;
        }
      }
    } catch (e) {
      console.warn('Failed to read rate limit', e);
    }
    return true; // If parsing fails or no data, allow.
  }

  /**
   * Increments the daily message count.
   */
  async incrementMessageCount(): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    try {
      const storedData = await AsyncStorage.getItem(RATE_LIMIT_KEY);
      let count = 0;
      if (storedData) {
        const parsed = JSON.parse(storedData);
        if (parsed.date === today) {
          count = parsed.count;
        }
      }
      await AsyncStorage.setItem(RATE_LIMIT_KEY, JSON.stringify({ date: today, count: count + 1 }));
    } catch (e) {
      console.warn('Failed to increment rate limit', e);
    }
  }

  /**
   * Sends a message and optionally generates an auto-reply if it's the first message.
   * Uses a Firestore Batch to optimize network requests and cost.
   */
  async sendMessage(text: string, isFirstMessage: boolean): Promise<void> {
    const user = auth().currentUser;
    if (!user) throw new Error('User not authenticated');
    
    const canSend = await this.canSendMessage();
    if (!canSend) {
      throw new Error('Daily message limit reached. Please try again tomorrow.');
    }

    const conversationRef = firestore().collection('support_conversations').doc(user.uid);
    const messagesRef = conversationRef.collection('messages');
    
    const batch = firestore().batch();
    const now = firestore.FieldValue.serverTimestamp();

    // 1. User Message
    const userMessageRef = messagesRef.doc();
    batch.set(userMessageRef, {
      text,
      createdAt: now,
      senderType: 'user',
    });

    // 2. Parent Document Update
    batch.set(conversationRef, {
      userId: user.uid,
      status: 'open',
      lastMessage: text,
      updatedAt: now,
      unreadAdmin: true,
    }, { merge: true });

    // 3. Auto-Reply (Client-Side, $0 cost!)
    if (isFirstMessage && RemoteConfigService.isSupportAutoReplyEnabled()) {
      const autoReplyRef = messagesRef.doc();
      batch.set(autoReplyRef, {
        text: 'Thank you for contacting CalTrack Support.\n\nWe have received your message and typically respond within 24 hours.',
        // Add a slight 1ms delay visually for sorting if server timestamp is exact
        createdAt: firestore.FieldValue.serverTimestamp(),
        senderType: 'system',
      });
      // The parent lastMessage/updatedAt stays as the user's message since it's what the admin needs to see
    }

    await batch.commit();
    await this.incrementMessageCount();
  }
}

export const supportChatService = new SupportChatService();
