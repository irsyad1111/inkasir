import React, { useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAlertStore, AlertType } from '../store/alertStore';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ── Config per tipe alert ──
const TYPE_CONFIG: Record<AlertType, {
  icon: string;
  iconColor: string;
  iconBg: string;
  accentColor: string;
  titleColor: string;
  confirmBg: string;
  confirmText: string;
}> = {
  success: {
    icon: 'check-circle',
    iconColor: '#10B981',
    iconBg: '#ECFDF5',
    accentColor: '#10B981',
    titleColor: '#065F46',
    confirmBg: '#10B981',
    confirmText: '#ffffff',
  },
  error: {
    icon: 'close-circle',
    iconColor: '#EF4444',
    iconBg: '#FEF2F2',
    accentColor: '#EF4444',
    titleColor: '#991B1B',
    confirmBg: '#EF4444',
    confirmText: '#ffffff',
  },
  warning: {
    icon: 'alert-circle',
    iconColor: '#F59E0B',
    iconBg: '#FFFBEB',
    accentColor: '#F59E0B',
    titleColor: '#92400E',
    confirmBg: '#F59E0B',
    confirmText: '#ffffff',
  },
  info: {
    icon: 'information',
    iconColor: '#3B82F6',
    iconBg: '#EFF6FF',
    accentColor: '#3B82F6',
    titleColor: '#1E40AF',
    confirmBg: '#3B82F6',
    confirmText: '#ffffff',
  },
  confirm: {
    icon: 'help-circle',
    iconColor: '#8B5CF6',
    iconBg: '#F5F3FF',
    accentColor: '#8B5CF6',
    titleColor: '#5B21B6',
    confirmBg: '#8B5CF6',
    confirmText: '#ffffff',
  },
};

export default function CustomAlert() {
  const { visible, type, title, message, buttons, hideAlert } = useAlertStore();
  const config = TYPE_CONFIG[type];

  // Animation values
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          damping: 18,
          stiffness: 280,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scaleAnim.setValue(0.85);
      opacityAnim.setValue(0);
    }
  }, [visible]);

  const handleButtonPress = (onPress?: () => void) => {
    hideAlert();
    setTimeout(() => {
      onPress?.();
    }, 100);
  };

  // Pisahkan tombol cancel dan non-cancel
  const cancelButtons = buttons.filter(b => b.style === 'cancel');
  const actionButtons = buttons.filter(b => b.style !== 'cancel');

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => {
        const cancelBtn = buttons.find(b => b.style === 'cancel');
        handleButtonPress(cancelBtn?.onPress);
      }}
    >
      {/* Backdrop */}
      <Animated.View style={[styles.backdrop, { opacity: opacityAnim }]}>
        <TouchableOpacity
          style={StyleSheet.absoluteFillObject}
          activeOpacity={1}
          onPress={() => {
            const cancelBtn = buttons.find(b => b.style === 'cancel');
            if (cancelBtn) handleButtonPress(cancelBtn.onPress);
          }}
        />
      </Animated.View>

      {/* Card */}
      <View style={styles.centeredView} pointerEvents="box-none">
        <Animated.View
          style={[
            styles.card,
            {
              transform: [{ scale: scaleAnim }],
              opacity: opacityAnim,
            },
          ]}
        >
          {/* Accent top bar */}
          <View style={[styles.accentBar, { backgroundColor: config.accentColor }]} />

          {/* Icon */}
          <View style={[styles.iconWrapper, { backgroundColor: config.iconBg }]}>
            <MaterialCommunityIcons
              name={config.icon as any}
              size={38}
              color={config.iconColor}
            />
          </View>

          {/* Title */}
          <Text style={[styles.title, { color: config.titleColor }]}>{title}</Text>

          {/* Message */}
          {!!message && (
            <Text style={styles.message}>{message}</Text>
          )}

          {/* Buttons */}
          <View style={styles.buttonsContainer}>
            {cancelButtons.length > 0 && actionButtons.length > 0 ? (
              /* ── Mode konfirmasi: Batal + Aksi dalam satu baris, lebar sama ── */
              <View style={styles.actionButtonsRow}>
                {cancelButtons.map((btn, idx) => (
                  <TouchableOpacity
                    key={`cancel-${idx}`}
                    style={[styles.cancelButton, { flex: 1 }]}
                    onPress={() => handleButtonPress(btn.onPress)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cancelButtonText}>{btn.text}</Text>
                  </TouchableOpacity>
                ))}
                {actionButtons.map((btn, idx) => {
                  const isDestructive = btn.style === 'destructive';
                  return (
                    <TouchableOpacity
                      key={idx}
                      style={[
                        styles.actionButton,
                        { flex: 1, backgroundColor: isDestructive ? '#EF4444' : config.confirmBg },
                      ]}
                      onPress={() => handleButtonPress(btn.onPress)}
                      activeOpacity={0.82}
                    >
                      <Text style={[styles.actionButtonText, { color: config.confirmText }]}>
                        {btn.text}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              /* ── Mode info/single: tombol penuh di bawah ── */
              <>
                {actionButtons.length > 0 && (
                  <View style={[
                    styles.actionButtonsRow,
                    actionButtons.length === 1 && { justifyContent: 'center' }
                  ]}>
                    {actionButtons.map((btn, idx) => {
                      const isDestructive = btn.style === 'destructive';
                      return (
                        <TouchableOpacity
                          key={idx}
                          style={[
                            styles.actionButton,
                            {
                              backgroundColor: isDestructive ? '#EF4444' : config.confirmBg,
                              flex: actionButtons.length > 1 ? 1 : undefined,
                              minWidth: actionButtons.length === 1 ? 180 : undefined,
                            },
                          ]}
                          onPress={() => handleButtonPress(btn.onPress)}
                          activeOpacity={0.82}
                        >
                          <Text style={[styles.actionButtonText, { color: config.confirmText }]}>
                            {btn.text}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
                {cancelButtons.map((btn, idx) => (
                  <TouchableOpacity
                    key={`cancel-${idx}`}
                    style={[styles.cancelButton]}
                    onPress={() => handleButtonPress(btn.onPress)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cancelButtonText}>{btn.text}</Text>
                  </TouchableOpacity>
                ))}
              </>
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    // Shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.18,
    shadowRadius: 40,
    elevation: 20,
  },
  accentBar: {
    height: 5,
    width: '100%',
  },
  iconWrapper: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 28,
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    paddingHorizontal: 24,
    letterSpacing: -0.3,
  },
  message: {
    fontSize: 14,
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 24,
    marginTop: 8,
    lineHeight: 20,
  },
  buttonsContainer: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
    gap: 10,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  cancelButton: {
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
});
