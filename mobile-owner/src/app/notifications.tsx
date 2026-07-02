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
} from 'react-native';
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
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
};

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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
          <View style={{ width: 80, alignItems: 'flex-start' }}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
            </TouchableOpacity>
          </View>
          <Text style={styles.headerTitle}>Notifikasi</Text>
          <View style={{ width: 80, alignItems: 'flex-end' }}>
            {hasUnread && (
              <TouchableOpacity onPress={handleMarkAllAsRead} activeOpacity={0.7} style={styles.readAllBtn}>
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
                    onPress={() => handleMarkAsRead(item)}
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
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
  },
  header: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F2EBE5',
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#FDFCFB',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: BRAND,
    fontFamily: Platform.OS === 'ios' ? 'System' : 'normal',
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#8A7A71',
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
    flexGrow: 1,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    marginTop: 64,
  },
  emptyIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FAF8F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#F2EBE5',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 14,
    color: '#8A7A71',
    textAlign: 'center',
    lineHeight: 22,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    marginBottom: 8,
    backgroundColor: 'transparent',
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  unreadIconBadge: {
    backgroundColor: BRAND,
    shadowColor: BRAND,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  readIconBadge: {
    backgroundColor: '#FAF0E6',
  },
  textContent: {
    flex: 1,
    justifyContent: 'center',
  },
  messageFlow: {
    lineHeight: 18,
    marginBottom: 4,
  },
  notifTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#5C4A41',
  },
  unreadTitle: {
    color: '#2A1C15',
    fontWeight: '850' as any,
  },
  notifTime: {
    fontSize: 11,
    color: '#A39288',
    fontWeight: '600',
  },
  notifBody: {
    fontSize: 13.5,
    color: '#8A7A71',
    fontWeight: '500',
  },
  unreadBody: {
    color: '#473A33',
    fontWeight: '600',
  },
  readAllBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  readAllText: {
    color: BRAND,
    fontSize: 13,
    fontWeight: '800',
  },
});
