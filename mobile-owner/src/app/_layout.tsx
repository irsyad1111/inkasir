import React, { useEffect } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import { Provider as PaperProvider, MD3LightTheme } from 'react-native-paper';
import { useFonts } from 'expo-font';
import { useAuthStore } from '../store/authStore';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View, Platform, Image, Text, StyleSheet, Linking, TouchableOpacity, Alert } from 'react-native';
import api from '../services/api';
import Constants from 'expo-constants';
import CustomAlert from '../components/CustomAlert';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const isExpoGo = Constants.appOwnership === 'expo';

function parseVersion(v: string) {
  return v.replace(/[^0-9\.]/g, '').split('.').map(Number);
}

function isVersionOlder(current: string, target: string) {
  const cParts = parseVersion(current);
  const tParts = parseVersion(target);
  for (let i = 0; i < Math.max(cParts.length, tParts.length); i++) {
    const c = cParts[i] || 0;
    const t = tParts[i] || 0;
    if (c < t) return true;
    if (c > t) return false;
  }
  return false;
}

let Notifications: any = null;
let Device: any = null;

if (!isExpoGo) {
  try {
    Notifications = require('expo-notifications');
    Device = require('expo-device');
  } catch (e) {
    console.warn('Failed to load expo-notifications or expo-device', e);
  }
}

// Configure notification behavior for foreground notifications
if (Notifications) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    } as any),
  });
}

// Suppress "Unable to activate keep awake" warning/error on emulators
if (__DEV__) {
  const originalError = console.error;
  console.error = (...args) => {
    const msg = args[0];
    if (msg && (
      (typeof msg === 'string' && msg.includes('keep awake')) ||
      (msg instanceof Error && msg.message.includes('keep awake')) ||
      (msg.message && typeof msg.message === 'string' && msg.message.includes('keep awake'))
    )) {
      return;
    }
    originalError(...args);
  };
}

const customTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#f06209',
    secondary: '#2A2E3D',
    background: '#F8FAFC',
    surface: '#ffffff',
    error: '#b00020',
  },
};

const KASIR_ROLES = ['kasir', 'cashier', 'employee'];

async function registerForPushNotificationsAsync() {
  if (isExpoGo || !Notifications || !Device) {
    console.log('FCM Push notifications bypass on Expo Go.');
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      console.log('Failed to get notification permission for FCM!');
      return null;
    }
    try {
      const tokenData = await Notifications.getDevicePushTokenAsync();
      return tokenData.data;
    } catch (e) {
      console.warn('Failed to get FCM native token. Ensure google-services.json / GoogleService-Info.plist is configured correctly:', e);
      return null;
    }
  } else {
    console.log('Must use physical device for Push Notifications');
    return null;
  }
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    'uicons-solid-rounded': require('../../assets/fonts/uicons-solid-rounded.ttf'),
    'uicons-solid-straight': require('../../assets/fonts/uicons-solid-straight.ttf'),
  });
  const { token, user, loading, loadPersistedAuth } = useAuthStore();
  const [isSplashActive, setIsSplashActive] = React.useState(true);
  const [mustUpdate, setMustUpdate] = React.useState(false);
  const [playStoreUrl, setPlayStoreUrl] = React.useState('https://play.google.com/store/apps/details?id=com.inkasir');
  const [targetVersion, setTargetVersion] = React.useState('1.0.0');
  const segments = useSegments();
  const router = useRouter();

  // Load auth state once at app startup
  useEffect(() => {
    const init = async () => {
      try {
        const { data } = await api.get('/public/system-settings');
        const currentVer = Constants.expoConfig?.version || '1.0.0';
        const serverVer = data?.mobile_app_version || '1.0.0';
        const forceUpdate = data?.mobile_force_update === '1';

        Alert.alert(
          "Debug Update Check",
          `Ponsel: ${currentVer}\nServer: ${serverVer}\nForce Update: ${forceUpdate ? 'AKTIF' : 'NONAKTIF'}\nHarus Update? ${isVersionOlder(currentVer, serverVer) ? 'YA' : 'TIDAK'}`
        );

        if (forceUpdate && isVersionOlder(currentVer, serverVer)) {
          setTargetVersion(serverVer);
          if (data?.mobile_playstore_url) {
            setPlayStoreUrl(data.mobile_playstore_url);
          }
          setMustUpdate(true);
        }
      } catch (err: any) {
        console.warn('Failed to fetch public settings for update check:', err);
        Alert.alert(
          "Debug Update Failed",
          `Gagal cek update: ${err?.message || 'Error tidak dikenal'}`
        );
      }

      await loadPersistedAuth();
      setTimeout(() => {
        setIsSplashActive(false);
      }, 1000);
    };
    init();
  }, []);

  // Register FCM push token when user is logged in
  useEffect(() => {
    if (token && user) {
      registerForPushNotificationsAsync().then(deviceToken => {
        if (deviceToken) {
          api.post('/user/fcm-token', { fcm_token: deviceToken })
            .then(() => console.log('FCM Token registered successfully on backend.'))
            .catch(err => console.log('Error registering FCM token:', err));
        }
      });
    }
  }, [token, user]);

  // Request foreground location permissions and post coordinates to backend when user is logged in
  useEffect(() => {
    if (token && user) {
      const requestLocationAndUpload = async () => {
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status !== 'granted') {
            console.log('Permission to access location was denied');
            return;
          }

          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });

          if (location && location.coords) {
            const { latitude, longitude } = location.coords;
            await api.post('/tenant/location', { latitude, longitude });
            console.log('Tenant location updated successfully:', latitude, longitude);
          }
        } catch (error) {
          console.warn('Error fetching or uploading location:', error);
        }
      };

      requestLocationAndUpload();
    }
  }, [token, user]);

  // Setup foreground notification and tapped listeners
  useEffect(() => {
    if (isExpoGo || !Notifications) return;

    const notificationListener = Notifications.addNotificationReceivedListener((notification: any) => {
      console.log('FCM notification received:', notification);
    });

    const responseListener = Notifications.addNotificationResponseReceivedListener((response: any) => {
      console.log('FCM notification clicked:', response);
    });

    return () => {
      notificationListener.remove();
      responseListener.remove();
    };
  }, []);

  // Handle protected page redirects with role-based routing
  useEffect(() => {
    if (loading) return;

    const isAuthPage = segments[0] === 'login' || segments[0] === 'register';
    const isProtectedPage = !isAuthPage;

    if (!token && isProtectedPage) {
      // Not logged in trying to access a protected page → go to login
      router.replace('/login');
    } else if (token && user) {
      const isOwnerOrAdmin = user.role?.toLowerCase() === 'admin' || 
                             user.role?.toLowerCase() === 'owner' || 
                             (Array.isArray(user.roles) && (user.roles.includes('admin') || user.roles.includes('owner') || user.roles.includes('super_admin')));

      const hasDashboardAccess = isOwnerOrAdmin || (user.permissions && Array.isArray(user.permissions) && user.permissions.some((p: any) => p !== 'pos_access'));
      const isPureKasir = !hasDashboardAccess;

      if (isAuthPage) {
        if (isPureKasir) {
          router.replace('/(pos)/register-check');
        } else {
          router.replace('/(tabs)');
        }
      } else if (isPureKasir && segments[0] !== '(pos)') {
        // Kasir user should always be in POS group
        router.replace('/(pos)/register-check');
      }
    }
  }, [token, user, loading, segments]);

  if (loading || !fontsLoaded || isSplashActive) {
    return (
      <View style={styles.splashContainer}>
        <StatusBar style="light" />
        <View style={styles.splashContent}>
          <Image
            source={require('../../assets/images/logo.png')}
            style={styles.splashLogo}
          />
          <ActivityIndicator size="large" color="#FFFFFF" style={styles.splashLoader} />
        </View>
        <View style={styles.splashFooter}>
          <Text style={styles.splashTagline}>KASIR PINTAR UNTUK BISNIS ANDA</Text>
          <Text style={styles.splashCopyright}>InKasir © 2026. All rights reserved.</Text>
        </View>
      </View>
    );
  }

  if (mustUpdate) {
    return (
      <View style={styles.updateContainer}>
        <StatusBar style="dark" />
        <View style={styles.updateCard}>
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons name="rocket-launch" size={54} color="#f06209" />
          </View>
          <Text style={styles.updateTitle}>Pembaruan Wajib Tersedia</Text>
          <Text style={styles.updateDesc}>
            Versi aplikasi Anda ({Constants.expoConfig?.version || '1.0.0'}) sudah tidak didukung lagi. 
            Silakan unduh versi terbaru ({targetVersion}) dari Google Play Store untuk dapat melanjutkan bertransaksi.
          </Text>
          
          <TouchableOpacity 
            style={styles.updateButton} 
            activeOpacity={0.85}
            onPress={() => Linking.openURL(playStoreUrl)}
          >
            <MaterialCommunityIcons name="cloud-download-outline" size={24} color="#FFFFFF" />
            <Text style={styles.updateBtnText}>Perbarui Sekarang</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.updateFooter}>InKasir POS • Google Play Store</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <PaperProvider theme={customTheme}>
        <StatusBar style="auto" />
        <Slot />
        <CustomAlert />
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: '#f06209', // Primary Brand Orange Background
    justifyContent: 'center',
    alignItems: 'center',
  },
  splashContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogo: {
    width: 320,
    height: 110,
    resizeMode: 'contain',
    marginBottom: 24,
    tintColor: '#FFFFFF', // White Logo Overlay
  },
  splashLoader: {
    marginTop: 8,
  },
  splashFooter: {
    position: 'absolute',
    bottom: 40,
    alignItems: 'center',
  },
  splashTagline: {
    color: '#FFFFFF', // Clean White text
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  splashCopyright: {
    color: 'rgba(255, 255, 255, 0.75)', // Soft White text
    fontSize: 10,
    fontWeight: '500',
  },
  updateContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  updateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    padding: 32,
    alignItems: 'center',
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#FEF0ED',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  updateTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
    textAlign: 'center',
  },
  updateDesc: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 28,
  },
  updateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f06209',
    borderRadius: 14,
    width: '100%',
    paddingVertical: 16,
  },
  updateBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  updateFooter: {
    position: 'absolute',
    bottom: 30,
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
});
