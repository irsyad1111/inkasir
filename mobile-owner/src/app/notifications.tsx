import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Platform,
  Modal } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import api from '../services/api';
import { SafeAreaView } from 'react-native-safe-area-context';

const BRAND = '#f06209';
const BG = '#FDFCFB';

const formatRelativeTime = (isoString: string) => {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 1000 / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Baru saja';
    if (diffMins < 60) return `${diffMins} menit yang lalu`;
    if (diffHours < 24) return `${diffHours} jam yang lalu`;
    if (diffDays === 1) return 'Kemarin';
    if (diffDays < 7) return `${diffDays} hari yang lalu`;

    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit' });
  } catch {
    return isoString;
  }
};

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<any | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  const fetchNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(Array.isArray(data) ? data : []);
    } catch (error) {
      console.warn('Failed to fetch notifications history:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchNotifications();
    setRefreshing(false);
  };

  const handleMarkAsRead = async (item: any) => {
    if (item.read_at) return; // Already read

    // Optimistic UI update
    setNotifications((prev) =>
      prev.map((notif) =>
        notif.id === item.id ? { ...notif, read_at: new Date().toISOString() } : notif
      )
    );

    try {
      await api.post(`/notifications/${item.id}/read`);
    } catch (error) {
      console.warn('Failed to mark notification as read:', error);
      // Revert if API fails
      fetchNotifications();
    }
  };

  const handleOpenNotif = (item: any) => {
    handleMarkAsRead(item);
    setSelectedNotif(item);
    setDetailModalVisible(true);
  };

  const handleMarkAllAsRead = async () => {
    // Optimistic UI update
    setNotifications((prev) =>
      prev.map((notif) => ({ ...notif, read_at: new Date().toISOString() }))
    );

    try {
      await api.post('/notifications/read-all');
    } catch (error) {
      console.warn('Failed to mark all notifications as read:', error);
      // Revert if API fails
      fetchNotifications();
    }
  };

  const hasUnread = notifications.some((item) => !item.read_at);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <View style={styles.container}>
        <StatusBar style="dark" />

        {/* ── WHITE HEADER ── */}
        <View style={styles.header}>
          <View style={{ width: 50, alignItems: 'flex-start' }}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
            </TouchableOpacity>
          </View>
          <Text style={styles.headerTitle}>Notifikasi</Text>
          <View style={{ width: 110, alignItems: 'flex-end' }}>
            {hasUnread && (
              <TouchableOpacity onPress={handleMarkAllAsRead} activeOpacity={0.7} style={styles.readAllBtn}>
                <MaterialCommunityIcons name="check-all" size={14} color={BRAND} />
                <Text style={styles.readAllText}>Baca Semua</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={BRAND} />
            <Text style={styles.loadingText}>Memuat pesan...</Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                colors={[BRAND]}
                tintColor={BRAND}
              />
            }
            showsVerticalScrollIndicator={false}
          >
            {notifications.length === 0 ? (
              <View style={styles.emptyWrap}>
                <View style={styles.emptyIconCircle}>
                  <MaterialCommunityIcons name="bell-outline" size={48} color="#C4B5AC" />
                </View>
                <Text style={styles.emptyTitle}>Belum Ada Notifikasi</Text>
                <Text style={styles.emptyDesc}>
                  Semua kabar terbaru, update sistem, dan informasi promosi akan muncul di sini.
                </Text>
              </View>
            ) : (
              notifications.map((item) => {
                const isUnread = !item.read_at;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.notifRow}
                    onPress={() => handleOpenNotif(item)}
                    activeOpacity={0.7}
                  >
                    <View style={[
                      styles.iconBadge,
                      isUnread ? styles.unreadIconBadge : styles.readIconBadge
                    ]}>
                      <MaterialCommunityIcons
                        name={isUnread ? 'bell-ring' : 'bell-outline'}
                        size={22}
                        color={isUnread ? '#ffffff' : BRAND}
                      />
                    </View>
                    <View style={styles.textContent}>
                      <Text style={styles.messageFlow} numberOfLines={3}>
                        <Text style={[styles.notifTitle, isUnread && styles.unreadTitle]}>
                          {item.title}:{' '}
                        </Text>
                        <Text style={[styles.notifBody, isUnread && styles.unreadBody]}>
                          {item.body}
                        </Text>
                      </Text>
                      <Text style={styles.notifTime}>
                        {formatRelativeTime(item.created_at)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        )}

        {/* ── DETAIL NOTIFIKASI MODAL ── */}
        {selectedNotif && (
          <Modal
            visible={detailModalVisible}
            transparent={true}
            animationType="fade"
            onRequestClose={() => setDetailModalVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContentCard}>
                {/* Header */}
                <View style={styles.modalHeaderRow}>
                  <View style={styles.modalHeaderIconContainer}>
                    <MaterialCommunityIcons name="bell-ring-outline" size={20} color={BRAND} />
                  </View>
                  <Text style={styles.modalTitleText}>Detail Notifikasi</Text>
                </View>

                {/* Content */}
                <ScrollView style={styles.modalScrollBody} showsVerticalScrollIndicator={false}>
                  <Text style={styles.modalNotifTitle}>{selectedNotif.title}</Text>
                  <Text style={styles.modalNotifDate}>
                    {formatRelativeTime(selectedNotif.created_at)}
                  </Text>
                  <View style={styles.modalDivider} />
                  <Text style={styles.modalNotifBody}>{selectedNotif.body}</Text>
                </ScrollView>

                {/* Close Button */}
                <TouchableOpacity
                  style={styles.modalCloseButton}
                  onPress={() => setDetailModalVisible(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.modalCloseButtonText}>Tutup</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG },
  header: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F2EBE5' },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#FDFCFB' },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: BRAND,
    fontFamily: Platform.OS === 'ios' ? 'System' : 'normal' },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center' },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#8A7A71',
    fontWeight: '600' },
  scrollContent: {
    padding: 16,
    flexGrow: 1 },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    marginTop: 64 },
  emptyIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FAF8F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#F2EBE5' },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 8 },
  emptyDesc: {
    fontSize: 14,
    color: '#8A7A71',
    textAlign: 'center',
    lineHeight: 22 },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    marginBottom: 8,
    backgroundColor: 'transparent' },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16 },
  unreadIconBadge: {
    backgroundColor: BRAND },
  readIconBadge: {
    backgroundColor: '#FAF0E6' },
  textContent: {
    flex: 1,
    justifyContent: 'center' },
  messageFlow: {
    lineHeight: 18,
    marginBottom: 4 },
  notifTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#5C4A41' },
  unreadTitle: {
    color: '#2A1C15',
    fontWeight: '850' as any },
  notifTime: {
    fontSize: 11,
    color: '#A39288',
    fontWeight: '600' },
  notifBody: {
    fontSize: 13.5,
    color: '#8A7A71',
    fontWeight: '500' },
  unreadBody: {
    color: '#473A33',
    fontWeight: '600' },
  readAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF0E6',
    borderRadius: 12,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#FFE0CC' },
  readAllText: {
    color: BRAND,
    fontSize: 11,
    fontWeight: '850' as any },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24 },
  modalContentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: '100%',
    maxHeight: '80%',
    padding: 24,
    borderWidth: 1,
    borderColor: '#EFE5DD',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOpacity: 0.1,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
      },
      android: {
        elevation: 6,
      }
    }) },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16 },
  modalHeaderIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFF0E6',
    alignItems: 'center',
    justifyContent: 'center' },
  modalTitleText: {
    fontSize: 16,
    fontWeight: '800',
    color: BRAND },
  modalScrollBody: {
    marginBottom: 20 },
  modalNotifTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 6,
    lineHeight: 24 },
  modalNotifDate: {
    fontSize: 12,
    color: '#A39288',
    fontWeight: '600' },
  modalDivider: {
    height: 1,
    backgroundColor: '#F0ECE8',
    marginVertical: 16 },
  modalNotifBody: {
    fontSize: 14.5,
    color: '#473A33',
    lineHeight: 22,
    fontWeight: '500' },
  modalCloseButton: {
    backgroundColor: BRAND,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center' },
  modalCloseButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800' } });
