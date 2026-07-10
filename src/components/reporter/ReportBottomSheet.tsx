import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TouchableWithoutFeedback, Platform } from 'react-native';
import { useAppTheme } from '../../theme/ThemeContext';

interface ReportBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (option: 'bug' | 'feature' | 'screenshot' | 'support') => void;
}

const ReportBottomSheet: React.FC<ReportBottomSheetProps> = ({ visible, onClose, onSelect }) => {
  const { theme } = useAppTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={() => {}}>
            <View style={[styles.sheet, { backgroundColor: theme.colors.card }]}>
              
              <View style={styles.handle} />
              
              <Text style={[styles.title, { color: theme.colors.text }]}>
                How can we help?
              </Text>

              <TouchableOpacity style={styles.option} onPress={() => onSelect('bug')}>
                <Text style={styles.icon}>🐞</Text>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>Report Bug</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.option} onPress={() => onSelect('feature')}>
                <Text style={styles.icon}>💡</Text>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>Suggest Feature</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.option} onPress={() => onSelect('screenshot')}>
                <Text style={styles.icon}>📸</Text>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>Report With Screenshot</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.option} onPress={() => onSelect('support')}>
                <Text style={styles.icon}>📞</Text>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>Contact Support</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.option, styles.cancelOption]} onPress={onClose}>
                <Text style={styles.icon}>❌</Text>
                <Text style={[styles.optionText, { color: '#FF453A' }]}>Cancel</Text>
              </TouchableOpacity>

            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  handle: {
    width: 40,
    height: 5,
    backgroundColor: '#888',
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 20,
    opacity: 0.5,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(150,150,150,0.1)',
  },
  cancelOption: {
    borderBottomWidth: 0,
    marginTop: 8,
  },
  icon: {
    fontSize: 22,
    marginRight: 16,
  },
  optionText: {
    fontSize: 17,
    fontWeight: '500',
  },
});

export default ReportBottomSheet;
