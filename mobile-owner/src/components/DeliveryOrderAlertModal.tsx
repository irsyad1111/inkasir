import React, { useEffect, useState, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Vibration,
  Platform,
  Animated,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import * as Notifications from 'expo-notifications';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';

export default function DeliveryOrderAlertModal() {
  const { token, user } = useAuthStore();
  const [pendingOrders, setPendingOrders] = useState<any[]>([]);
  const [activeOrder, setActiveOrder] = useState<any | null>(null);
  const [loadingAction, setLoadingAction] = useState(false);
  const seenOrderIds = useRef<Set<number>>(new Set());
  const soundRef = useRef<Audio.Sound | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Pulse animation for alert icon
  useEffect(() => {
    if (activeOrder) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ).start();
    }
  }, [activeOrder]);

  const playAlertSound = async () => {
    try {
      Vibration.vibrate([0, 500, 200, 500, 200, 500]);

      // Schedule instant local notification with sound
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '🛵 Orderan Delivery Baru Masuk!',
          body: `Order ${activeOrder?.delivery_order_number || ''} dari ${activeOrder?.delivery_customer_name || 'Pelanggan'} perlu segera diproses.`,
          sound: true,
          priority: Notifications.AndroidNotificationPriority.MAX,
        },
        trigger: null,
      }).catch(() => {});
    } catch (err) {
      console.log('Play sound / vibrate error:', err);
    }
  };

  const fetchPendingOrders = async () => {
    if (!token || !user) return;
    try {
      const res = await api.get('/admin/delivery/orders/pending');
      const orders = res.data?.data || [];
      setPendingOrders(orders);

      // Find any newly arrived 'pending' order that we haven't popped up yet
      const brandNewOrder = orders.find(
        (o: any) => o.delivery_status === 'pending' && !seenOrderIds.current.has(o.id)
      );

      if (brandNewOrder) {
        seenOrderIds.current.add(brandNewOrder.id);
        setActiveOrder(brandNewOrder);
        playAlertSound();
      }
    } catch (err) {
      // Silent error during background poll
    }
  };

  // Poll for incoming orders every 8 seconds when user is logged in
  useEffect(() => {
    if (!token) {
      setActiveOrder(null);
      return;
    }

    fetchPendingOrders();
    const interval = setInterval(fetchPendingOrders, 8000);
    return () => clearInterval(interval);
  }, [token]);

  const handleUpdateStatus = async (status: string) => {
    if (!activeOrder) return;
    try {
      setLoadingAction(true);
      await api.post(`/admin/delivery/orders/${activeOrder.id}/status`, { status });
      setActiveOrder(null);
      fetchPendingOrders();
    } catch (err) {
      console.error('Failed to update delivery order status:', err);
    } finally {
      setLoadingAction(false);
    }
  };

  if (!activeOrder) return null;

  const items = activeOrder.items || [];
  const subtotal = activeOrder.subtotal || activeOrder.total || 0;

  return (
    <Modal visible={!!activeOrder} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header Banner */}
          <View style={styles.header}>
            <Animated.View style={[styles.iconCircle, { transform: [{ scale: pulseAnim }] }]}>
              <MaterialCommunityIcons name="moped" size={32} color="#FFFFFF" />
            </Animated.View>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={styles.headerTitle}>Pesanan Delivery Baru!</Text>
              <Text style={styles.headerSubtitle}>
                No: {activeOrder.delivery_order_number || activeOrder.transaction_code}
              </Text>
            </View>
          </View>

          {/* Body Content */}
          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* Customer Info */}
            <View style={styles.infoCard}>
              <View style={styles.row}>
                <MaterialCommunityIcons name="account" size={18} color="#f06209" />
                <Text style={styles.infoLabel}>Pemesan:</Text>
                <Text style={styles.infoValue} numberOfLines={1}>
                  {activeOrder.delivery_customer_name || 'Pelanggan Delivery'}
                </Text>
              </View>
              {activeOrder.delivery_customer_phone ? (
                <View style={[styles.row, { marginTop: 6 }]}>
                  <MaterialCommunityIcons name="phone" size={18} color="#10B981" />
                  <Text style={styles.infoLabel}>No. HP:</Text>
                  <Text style={styles.infoValue}>{activeOrder.delivery_customer_phone}</Text>
                </View>
              ) : null}
              {activeOrder.notes ? (
                <View style={[styles.row, { marginTop: 6 }]}>
                  <MaterialCommunityIcons name="note-text-outline" size={18} color="#6366F1" />
                  <Text style={styles.infoLabel}>Catatan:</Text>
                  <Text style={styles.infoValue}>{activeOrder.notes}</Text>
                </View>
              ) : null}
            </View>

            {/* Items List */}
            <Text style={styles.sectionTitle}>Daftar Menu Pesanan:</Text>
            <View style={styles.itemsCard}>
              {items.map((item: any, idx: number) => (
                <View
                  key={item.id || idx}
                  style={[styles.itemRow, idx < items.length - 1 && styles.itemBorder]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>{item.product_name || item.product?.name || 'Produk'}</Text>
                    <Text style={styles.itemQty}>
                      {item.quantity}x @ Rp {Number(item.unit_price || 0).toLocaleString('id-ID')}
                    </Text>
                  </View>
                  <Text style={styles.itemPrice}>
                    Rp {Number(item.total || (item.quantity * item.unit_price) || 0).toLocaleString('id-ID')}
                  </Text>
                </View>
              ))}

              <View style={styles.totalDivider} />
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total Makanan</Text>
                <Text style={styles.totalValue}>Rp {Number(subtotal).toLocaleString('id-ID')}</Text>
              </View>
            </View>
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.rejectButton}
              activeOpacity={0.8}
              disabled={loadingAction}
              onPress={() => handleUpdateStatus('rejected')}
            >
              <MaterialCommunityIcons name="close" size={20} color="#EF4444" />
              <Text style={styles.rejectText}>Tolak</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.acceptButton}
              activeOpacity={0.85}
              disabled={loadingAction}
              onPress={() => handleUpdateStatus('preparing')}
            >
              <MaterialCommunityIcons name="chef-hat" size={22} color="#FFFFFF" />
              <Text style={styles.acceptText}>
                {loadingAction ? 'Memproses...' : 'Terima & Masak'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxHeight: '85%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f06209',
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 2,
    fontWeight: '600',
  },
  body: {
    padding: 18,
    maxHeight: 380,
  },
  infoCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    marginLeft: 8,
    marginRight: 6,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    flex: 1,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
  },
  itemsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  itemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  itemQty: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  totalDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 8,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#f06209',
  },
  footer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 12,
  },
  rejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 6,
  },
  rejectText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },
  acceptButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f06209',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#f06209',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  acceptText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
