import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, SafeAreaView, ActivityIndicator } from 'react-native';
import firestore, { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import { useNavigation } from '@react-navigation/native';
import { ChevronLeft, Send } from 'lucide-react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { ChatMessage, supportChatService } from '../../../../services/SupportChatService';

const PAGE_SIZE = 20;

export const SupportChatScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation();
  const C = theme.colors;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  
  const lastDocRef = useRef<FirebaseFirestoreTypes.DocumentSnapshot | null>(null);
  const hasMoreRef = useRef(true);
  const flatListRef = useRef<FlatList>(null);
  
  const user = auth().currentUser;

  // Real-time listener for the latest PAGE_SIZE messages
  useEffect(() => {
    if (!user) return;
    
    // Cost optimization: Attach listener only on mount, detach on unmount
    const unsubscribe = firestore()
      .collection('support_conversations')
      .doc(user.uid)
      .collection('messages')
      .orderBy('createdAt', 'desc')
      .limit(PAGE_SIZE)
      .onSnapshot(
        (snapshot) => {
          if (!snapshot) return;

          const newMessages = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
              id: doc.id,
              text: data.text,
              createdAt: data.createdAt ? data.createdAt.toMillis() : Date.now(),
              senderType: data.senderType,
            } as ChatMessage;
          });

          setMessages(prev => {
            // Merge logic to handle pagination + realtime updates smoothly
            // In a simple case, we just replace the first PAGE_SIZE items if we haven't paginated,
            // or prepend new ones. For a robust production chat, we'd use a more complex state merger.
            // Since this is a lightweight cost-optimized version:
            if (prev.length <= PAGE_SIZE) {
               lastDocRef.current = snapshot.docs[snapshot.docs.length - 1] || null;
               hasMoreRef.current = snapshot.docs.length === PAGE_SIZE;
               return newMessages;
            }
            
            // If we have paginated data, we only update the top newly arrived messages
            // by filtering out the ones we already have and appending the rest of our state.
            const existingIds = new Set(prev.map(m => m.id));
            const distinctNew = newMessages.filter(m => !existingIds.has(m.id));
            return [...distinctNew, ...prev].sort((a, b) => b.createdAt - a.createdAt);
          });
          
          setLoading(false);
        },
        (error) => {
          console.warn('Chat listener error:', error);
          setLoading(false);
        }
      );

    return () => unsubscribe();
  }, [user]);

  const loadMoreMessages = async () => {
    if (!user || loadingMore || !hasMoreRef.current || !lastDocRef.current) return;
    setLoadingMore(true);

    try {
      // One-time fetch for pagination (cheaper than extending the listener limit)
      const snapshot = await firestore()
        .collection('support_conversations')
        .doc(user.uid)
        .collection('messages')
        .orderBy('createdAt', 'desc')
        .startAfter(lastDocRef.current)
        .limit(PAGE_SIZE)
        .get();

      if (snapshot.empty) {
        hasMoreRef.current = false;
        return;
      }

      lastDocRef.current = snapshot.docs[snapshot.docs.length - 1];
      hasMoreRef.current = snapshot.docs.length === PAGE_SIZE;

      const olderMessages = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          text: data.text,
          createdAt: data.createdAt ? data.createdAt.toMillis() : Date.now(),
          senderType: data.senderType,
        } as ChatMessage;
      });

      setMessages(prev => [...prev, ...olderMessages]);
    } catch (e) {
      console.warn('Failed to load older messages', e);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleSend = async () => {
    if (!inputText.trim()) return;
    
    const textToSend = inputText.trim();
    setInputText(''); // Optimistic clear
    setSending(true);

    try {
      const isFirstMessage = messages.length === 0;
      await supportChatService.sendMessage(textToSend, isFirstMessage);
    } catch (error: any) {
      alert(error.message || 'Failed to send message.');
      setInputText(textToSend); // Restore on fail
    } finally {
      setSending(false);
    }
  };

  const formatTime = (ms: number) => {
    const d = new Date(ms);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.senderType === 'user';
    const isSystem = item.senderType === 'system';

    return (
      <View style={[styles.messageRow, isUser ? styles.messageRowUser : styles.messageRowSupport]}>
        <View style={[
          styles.messageBubble, 
          isUser ? [styles.messageBubbleUser, { backgroundColor: C.primary }] : [styles.messageBubbleSupport, { backgroundColor: C.card }]
        ]}>
          {isSystem && <Text style={[styles.systemLabel, { color: C.primary }]}>System Auto-Reply</Text>}
          <Text style={[styles.messageText, { color: isUser ? '#FFFFFF' : C.text }]}>{item.text}</Text>
          <Text style={[styles.messageTime, { color: isUser ? 'rgba(255,255,255,0.7)' : C.subText }]}>{formatTime(item.createdAt)}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: C.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{top:10, bottom:10, left:10, right:10}}>
          <ChevronLeft size={wp('6.5%')} color={C.text} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>Support Chat</Text>
          <Text style={[styles.headerSubtitle, { color: C.subText }]}>Typically replies within 24 hours</Text>
        </View>
      </View>

      <KeyboardAvoidingView 
        style={styles.container} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={C.primary} />
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.centerContainer}>
            <Text style={[styles.emptyText, { color: C.subText }]}>No messages yet.</Text>
            <Text style={[styles.emptySubtext, { color: C.subText }]}>Send a message to start a conversation with our support team.</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={item => item.id}
            renderItem={renderMessage}
            inverted // Messages flow from bottom to top automatically
            contentContainerStyle={styles.listContent}
            onEndReached={loadMoreMessages}
            onEndReachedThreshold={0.5}
            ListFooterComponent={loadingMore ? <ActivityIndicator color={C.primary} style={{ marginVertical: 20 }}/> : null}
          />
        )}

        <View style={[styles.inputContainer, { backgroundColor: C.background, borderTopColor: C.border }]}>
          <TextInput
            style={[styles.input, { backgroundColor: C.card, color: C.text, borderColor: C.inputBorder }]}
            placeholder="Type a message..."
            placeholderTextColor={C.subText}
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity 
            style={[styles.sendBtn, { backgroundColor: inputText.trim() ? C.primary : C.card }]} 
            onPress={handleSend}
            disabled={!inputText.trim() || sending}
          >
            {sending ? <ActivityIndicator size="small" color="#fff" /> : <Send size={20} color={inputText.trim() ? '#fff' : C.subText} />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1.5%'),
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(150,150,150,0.1)',
  },
  backBtn: { marginRight: wp('3%') },
  headerTitleContainer: { flex: 1 },
  headerTitle: { fontSize: wp('4.5%'), fontWeight: '600' },
  headerSubtitle: { fontSize: wp('3%'), marginTop: 2 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: wp('10%') },
  emptyText: { fontSize: wp('4.5%'), fontWeight: '600', marginBottom: 8 },
  emptySubtext: { fontSize: wp('3.5%'), textAlign: 'center', opacity: 0.8 },
  listContent: { paddingHorizontal: wp('4%'), paddingBottom: hp('2%') },
  
  messageRow: { width: '100%', marginBottom: hp('1.5%'), flexDirection: 'row' },
  messageRowUser: { justifyContent: 'flex-end' },
  messageRowSupport: { justifyContent: 'flex-start' },
  messageBubble: { maxWidth: '80%', padding: wp('3.5%'), borderRadius: wp('4%') },
  messageBubbleUser: { borderBottomRightRadius: 4 },
  messageBubbleSupport: { borderBottomLeftRadius: 4 },
  messageText: { fontSize: wp('4%'), lineHeight: wp('5.5%') },
  messageTime: { fontSize: wp('2.8%'), alignSelf: 'flex-end', marginTop: 4 },
  systemLabel: { fontSize: wp('3%'), fontWeight: 'bold', marginBottom: 4 },

  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1.5%'),
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: wp('5%'),
    paddingHorizontal: wp('4%'),
    paddingTop: Platform.OS === 'ios' ? hp('1.5%') : hp('1.5%'),
    paddingBottom: hp('1.5%'),
    maxHeight: hp('15%'),
    minHeight: hp('5%'),
    fontSize: wp('4%'),
  },
  sendBtn: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: wp('2%'),
    marginBottom: hp('0.5%'),
  },
});

export default SupportChatScreen;
