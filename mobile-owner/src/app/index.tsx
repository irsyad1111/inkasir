import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';

export default function EntryPointIndex() {
  const router = useRouter();
  const { token, user, loading } = useAuthStore();

  useEffect(() => {
    if (loading) return;

    if (!token) {
      router.replace('/login');
    } else if (user) {
      const isOwnerOrAdmin = user.role?.toLowerCase() === 'admin' || 
                             user.role?.toLowerCase() === 'owner' || 
                             (Array.isArray(user.roles) && (user.roles.includes('admin') || user.roles.includes('owner') || user.roles.includes('super_admin')));

      const hasDashboardAccess = isOwnerOrAdmin || (user.permissions && Array.isArray(user.permissions) && user.permissions.some((p: any) => p !== 'pos_access'));
      const isPureKasir = !hasDashboardAccess;

      if (isPureKasir) {
        router.replace('/(pos)/register-check');
      } else {
        router.replace('/(tabs)');
      }
    }
  }, [token, user, loading]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FDFCFB' }}>
      <ActivityIndicator size="large" color="#f06209" />
    </View>
  );
}
