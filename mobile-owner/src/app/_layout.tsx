import React, { useEffect } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import { Provider as PaperProvider, MD3LightTheme } from 'react-native-paper';
import { useFonts } from 'expo-font';
import { useAuthStore } from '../store/authStore';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View, Platform, Image, Text, StyleSheet } from 'react-native';
import api from '../services/api';
import Constants from 'expo-constants';
import CustomAlert from '../components/CustomAlert';
import * as Location from 'expo-location';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const isExpoGo = Constants.appOwnership === 'expo';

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
  const segments = useSegments();
  const router = useRouter();

  // Load auth state once at app startup
  useEffect(() => {
    const init = async () => {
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
});
