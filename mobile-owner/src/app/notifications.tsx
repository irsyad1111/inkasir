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

const BRAND = '#FF750F';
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
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* ── WHITE HEADER ── */}
      <View style={styles.header}>
        <View style={{ width: 80, alignItems: 'flex-start' }}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
            <MaterialCommunityIcons name="arrow-left" size={24} color="#2A1C15" />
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
                  style={[styles.notifCard, isUnread && styles.unreadCard]}
                  onPress={() => handleMarkAsRead(item)}
                  activeOpacity={0.8}
                >
                  <View style={styles.cardHeader}>
                    <View style={[styles.iconBadge, isUnread && styles.unreadIconBadge]}>
                      <MaterialCommunityIcons
                        name={isUnread ? 'bell-ring-outline' : 'bell-outline'}
                        size={20}
                        color={isUnread ? BRAND : '#8A7A71'}
                      />
                    </View>
                    <View style={styles.headerText}>
                      <Text style={[styles.notifTitle, isUnread && styles.unreadTitle]}>
                        {item.title}
                      </Text>
                      <Text style={styles.notifTime}>{formatRelativeTime(item.created_at)}</Text>
                    </View>
                    {isUnread && <View style={styles.unreadDot} />}
                  </View>
                  <Text style={[styles.notifBody, isUnread && styles.unreadBody]}>
                    {item.body}
                  </Text>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
  },
  header: {
    height: Platform.OS === 'ios' ? 90 : 64,
    paddingTop: Platform.OS === 'ios' ? 44 : 12,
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
    color: '#2A1C15',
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
  notifCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F2EBE5',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  unreadCard: {
    backgroundColor: '#FFF9F5',
    borderColor: '#FFE3D1',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FAF8F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  unreadIconBadge: {
    backgroundColor: '#FFF0E6',
  },
  headerText: {
    flex: 1,
  },
  notifTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#5C4A41',
  },
  unreadTitle: {
    color: '#2A1C15',
    fontWeight: '800',
  },
  notifTime: {
    fontSize: 11,
    color: '#8A7A71',
    marginTop: 2,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: BRAND,
    marginLeft: 8,
  },
  notifBody: {
    fontSize: 13,
    color: '#8A7A71',
    lineHeight: 20,
    paddingLeft: 48,
  },
  unreadBody: {
    color: '#5C4A41',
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
