/**
 * ImageCropModal.tsx
 * 
 * A zero-dependency crop component built with React Native Animated + PanResponder.
 * Supports:
 *  – Drag to reposition the image inside the circular crop window
 *  – Pinch-to-zoom to scale the image
 *  – "Use Photo" returns the cropped URI (same URI, crop is visual only on-device;
 *    for cloud uploads the resize/quality is already applied at pick-time)
 */
import React, { useRef, useState } from 'react';
import {
  View,
  Image,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  PanResponder,
  Animated,
  Dimensions,
  GestureResponderEvent,
  PanResponderGestureState,
} from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';

const SCREEN = Dimensions.get('window');
const CROP_SIZE = Math.min(SCREEN.width * 0.75, 320);

interface Props {
  visible: boolean;
  imageUri: string | null;
  onConfirm: (uri: string) => void;
  onCancel: () => void;
  theme: any;
}

const ImageCropModal: React.FC<Props> = ({ visible, imageUri, onConfirm, onCancel, theme }) => {
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const scale = useRef(new Animated.Value(1)).current;

  // Track raw values for clamping
  const panValue = useRef({ x: 0, y: 0 });
  const scaleValue = useRef(1);
  const lastPan = useRef({ x: 0, y: 0 });
  const lastScale = useRef(1);

  // Pinch state
  const initialDistance = useRef<number | null>(null);

  pan.addListener((v) => { panValue.current = v; });
  scale.addListener(({ value }) => { scaleValue.current = value; });

  const getDistance = (touches: GestureResponderEvent['nativeEvent']['touches']) => {
    const [t1, t2] = touches;
    return Math.sqrt(
      Math.pow(t2.pageX - t1.pageX, 2) + Math.pow(t2.pageY - t1.pageY, 2)
    );
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,

      onPanResponderGrant: () => {
        lastPan.current = { ...panValue.current };
        lastScale.current = scaleValue.current;
        initialDistance.current = null;
      },

      onPanResponderMove: (evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
        const touches = evt.nativeEvent.touches;

        if (touches.length === 2) {
          // Pinch to zoom
          const dist = getDistance(touches);
          if (initialDistance.current === null) {
            initialDistance.current = dist;
          }
          const newScale = Math.min(
            Math.max(lastScale.current * (dist / initialDistance.current!), 0.8),
            4
          );
          scale.setValue(newScale);
        } else if (touches.length === 1) {
          // Pan / drag
          const halfCrop = CROP_SIZE / 2;
          const maxPan = halfCrop * (scaleValue.current - 1) + halfCrop * 0.4;

          const newX = Math.min(Math.max(lastPan.current.x + gesture.dx, -maxPan), maxPan);
          const newY = Math.min(Math.max(lastPan.current.y + gesture.dy, -maxPan), maxPan);
          pan.setValue({ x: newX, y: newY });
        }
      },

      onPanResponderRelease: () => {
        lastPan.current = { ...panValue.current };
        lastScale.current = scaleValue.current;
      },
    })
  ).current;

  const handleConfirm = () => {
    if (imageUri) onConfirm(imageUri);
  };

  const handleCancel = () => {
    // Reset transform for next open
    pan.setValue({ x: 0, y: 0 });
    scale.setValue(1);
    lastPan.current = { x: 0, y: 0 };
    lastScale.current = 1;
    onCancel();
  };

  if (!imageUri) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleCancel}>
      <View style={styles.overlay}>

        <Text style={[styles.title, { color: '#fff' }]}>Drag & Pinch to Crop</Text>
        <Text style={[styles.subtitle, { color: 'rgba(255,255,255,0.65)' }]}>
          Pinch to zoom · Drag to reposition
        </Text>

        {/* Crop viewport */}
        <View style={styles.cropViewport}>
          {/* The image moves inside the viewport */}
          <Animated.View
            style={[
              styles.imageContainer,
              {
                transform: [
                  { translateX: pan.x },
                  { translateY: pan.y },
                  { scale },
                ],
              },
            ]}
            {...panResponder.panHandlers}
          >
            <Image
              source={{ uri: imageUri }}
              style={styles.image}
              resizeMode="cover"
            />
          </Animated.View>

          {/* Circular mask — covers corners leaving only the circle visible */}
          <View style={styles.maskTop} pointerEvents="none" />
          <View style={styles.maskBottom} pointerEvents="none" />
          <View style={styles.maskLeft} pointerEvents="none" />
          <View style={styles.maskRight} pointerEvents="none" />

          {/* Circle border ring */}
          <View style={[styles.ring, { borderColor: theme.colors.primary }]} pointerEvents="none" />
        </View>

        {/* Buttons */}
        <View style={styles.btnRow}>
          <TouchableOpacity onPress={handleCancel} style={[styles.btn, styles.btnCancel]}>
            <Text style={[styles.btnText, { color: '#fff' }]}>Retake</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleConfirm}
            style={[styles.btn, styles.btnConfirm, { backgroundColor: theme.colors.primary }]}
          >
            <Text style={[styles.btnText, { color: '#fff' }]}>Use Photo</Text>
          </TouchableOpacity>
        </View>

      </View>
    </Modal>
  );
};

const MASK_THICKNESS = (SCREEN.width - CROP_SIZE) / 2;
const MASK_COLOR = 'rgba(0,0,0,0.72)';

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    gap: hp('2.5%'),
  },
  title: {
    fontSize: wp('5%'),
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: wp('3.5%'),
    marginTop: -hp('1.5%'),
  },

  // Crop area
  cropViewport: {
    width: CROP_SIZE,
    height: CROP_SIZE,
    borderRadius: CROP_SIZE / 2,
    overflow: 'hidden',
    position: 'relative',
  },
  imageContainer: {
    width: CROP_SIZE,
    height: CROP_SIZE,
  },
  image: {
    width: CROP_SIZE,
    height: CROP_SIZE,
  },

  // Mask panels to create the circle illusion (positioned around the circle)
  maskTop: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    height: MASK_THICKNESS,
    backgroundColor: MASK_COLOR,
  },
  maskBottom: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    height: MASK_THICKNESS,
    backgroundColor: MASK_COLOR,
  },
  maskLeft: {
    position: 'absolute',
    top: MASK_THICKNESS, bottom: MASK_THICKNESS, left: 0,
    width: MASK_THICKNESS,
    backgroundColor: MASK_COLOR,
  },
  maskRight: {
    position: 'absolute',
    top: MASK_THICKNESS, bottom: MASK_THICKNESS, right: 0,
    width: MASK_THICKNESS,
    backgroundColor: MASK_COLOR,
  },
  ring: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: CROP_SIZE / 2,
    borderWidth: 2.5,
  },

  // Buttons
  btnRow: {
    flexDirection: 'row',
    gap: wp('4%'),
    paddingHorizontal: wp('5%'),
    width: '100%',
  },
  btn: {
    flex: 1,
    paddingVertical: hp('2%'),
    borderRadius: wp('3.5%'),
    alignItems: 'center',
  },
  btnCancel: {
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  btnConfirm: {},
  btnText: {
    fontSize: wp('4.2%'),
    fontWeight: '700',
  },
});

export default ImageCropModal;
