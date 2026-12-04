import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { Provider as PaperProvider, MD3LightTheme } from 'react-native-paper';
import { useFonts } from 'expo-font';
import { Text as RNText } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View, Platform, Image, Text, StyleSheet, Linking, TouchableOpacity, Alert, Animated } from 'react-native';
import api from '../services/api';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import CustomAlert from '../components/CustomAlert';
import DeliveryOrderAlertModal from '../components/DeliveryOrderAlertModal';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

const isExpoGo = Constants.appOwnership === 'expo';

function parseVersion(v: string | null | undefined) {
  const str = String(v || '').trim();
  return str.replace(/[^0-9\.]/g, '').split('.').map(Number);
}

function isVersionOlder(current: string | null | undefined, target: string | null | undefined) {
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
      shouldSetBadge: false } as any) });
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
    error: '#b00020' },
  fonts: {
    ...MD3LightTheme.fonts,
    default: { ...MD3LightTheme.fonts.default, fontFamily: 'CircularStd-Book' },
    displayLarge: { ...MD3LightTheme.fonts.displayLarge, fontFamily: 'CircularStd-Book' },
    displayMedium: { ...MD3LightTheme.fonts.displayMedium, fontFamily: 'CircularStd-Book' },
    displaySmall: { ...MD3LightTheme.fonts.displaySmall, fontFamily: 'CircularStd-Book' },
    headlineLarge: { ...MD3LightTheme.fonts.headlineLarge, fontFamily: 'CircularStd-Book' },
    headlineMedium: { ...MD3LightTheme.fonts.headlineMedium, fontFamily: 'CircularStd-Book' },
    headlineSmall: { ...MD3LightTheme.fonts.headlineSmall, fontFamily: 'CircularStd-Book' },
    titleLarge: { ...MD3LightTheme.fonts.titleLarge, fontFamily: 'CircularStd-Book' },
    titleMedium: { ...MD3LightTheme.fonts.titleMedium, fontFamily: 'CircularStd-Book' },
    titleSmall: { ...MD3LightTheme.fonts.titleSmall, fontFamily: 'CircularStd-Book' },
    labelLarge: { ...MD3LightTheme.fonts.labelLarge, fontFamily: 'CircularStd-Book' },
    labelMedium: { ...MD3LightTheme.fonts.labelMedium, fontFamily: 'CircularStd-Book' },
    labelSmall: { ...MD3LightTheme.fonts.labelSmall, fontFamily: 'CircularStd-Book' },
    bodyLarge: { ...MD3LightTheme.fonts.bodyLarge, fontFamily: 'CircularStd-Book' },
    bodyMedium: { ...MD3LightTheme.fonts.bodyMedium, fontFamily: 'CircularStd-Book' },
    bodySmall: { ...MD3LightTheme.fonts.bodySmall, fontFamily: 'CircularStd-Book' },
  } };

const KASIR_ROLES = ['kasir', 'cashier', 'employee'];

async function registerForPushNotificationsAsync() {
  if (isExpoGo || !Notifications || !Device) {
    console.log('FCM Push notifications bypass on Expo Go.');
    return null;
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C'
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
      const tokenData = await Notifications.getDevicePushTokenAsync();
      return tokenData.data;
    } else {
      console.log('Must use physical device for Push Notifications');
      return null;
    }
  } catch (e) {
    console.warn('Failed to register push notifications (Google Play Services might be unavailable/outdated):', e);
    return null;
  }
}

// Safe global monkey patch for Poppins font family in React Native Text
try {
  const patchText = (origin: any) => {
    if (!origin || !origin.props) return origin;
    const style = StyleSheet.flatten(origin.props.style || {});
    
    // Hanya pertahankan fontFamily asli jika itu adalah icon fonts (uicons, material icons, dll)
    if (style.fontFamily && (
      style.fontFamily === 'uicons-solid-rounded' || 
      style.fontFamily === 'uicons-solid-straight' ||
      style.fontFamily.includes('Material') || 
      style.fontFamily.includes('FontAwesome') || 
      style.fontFamily.includes('Ionicons') || 
      style.fontFamily.includes('vector-icons') ||
      style.fontFamily.includes('EvilIcons') ||
      style.fontFamily.includes('Entypo') ||
      style.fontFamily.includes('Feather') ||
      style.fontFamily.includes('Foundation') ||
      style.fontFamily.includes('Octicons') ||
      style.fontFamily.includes('SimpleLineIcons') ||
      style.fontFamily.includes('Zocial') ||
      style.fontFamily.includes('AntDesign')
    )) {
      return origin;
    }

    let fontFamily = 'CircularStd-Book';
    const fw = String(style.fontWeight || '');
    if (fw === 'bold' || fw === '700' || fw === '800' || fw === '900') {
      fontFamily = 'CircularStd-Bold';
    } else if (fw === '500' || fw === '600') {
      fontFamily = 'CircularStd-Medium';
    }

    return React.cloneElement(origin, {
      style: [origin.props.style, { fontFamily }],
    });
  };

  if ((RNText as any).prototype && (RNText as any).prototype.render) {
    const oldRender = (RNText as any).prototype.render;
    (RNText as any).prototype.render = function (...args: any[]) {
      return patchText(oldRender.call(this, ...args));
    };
  } else if ((RNText as any).render) {
    const oldRender = (RNText as any).render;
    (RNText as any).render = function (...args: any[]) {
      return patchText(oldRender.call(this, ...args));
    };
  }
} catch (err) {
  console.warn('Failed to monkey patch RNText render:', err);
}

// ── Custom Cashier Laser Scanner Loader ─────────────────────────────────────
function CashierLoader() {
  const scanAnim = React.useRef(new Animated.Value(0)).current;
  const pulseAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    // Laser scan line loop
    Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(scanAnim, { toValue: 0, duration: 1200, useNativeDriver: true }),
      ])
    ).start();

    // Pulse loading text loop
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, [scanAnim, pulseAnim]);

  // Translate scan line between top (-10px) and bottom (42px) inside the 80px container
  const translateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-12, 44],
  });

  const textOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 1],
  });

  return (
    <View style={{ alignItems: 'center', marginTop: 32 }}>
      {/* Scanner Icon Container */}
      <View style={{
        width: 80,
        height: 80,
        borderRadius: 22,
        backgroundColor: 'rgba(255, 255, 255, 0.16)',
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
        overflow: 'hidden',
        borderWidth: 1.5,
        borderColor: 'rgba(255, 255, 255, 0.28)',
        marginBottom: 20
      }}>
        {/* Cashier Register Icon */}
        <MaterialCommunityIcons name="cash-register" size={40} color="#FFFFFF" />

        {/* Laser Scanning Line */}
        <Animated.View style={{
          position: 'absolute',
          left: 0,
          right: 0,
          height: 3,
          backgroundColor: '#34D399', // Bright emerald green scan line
          shadowColor: '#34D399',
          shadowOpacity: 0.9,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 0 },
          transform: [{ translateY }],
        }} />
      </View>

      {/* Pulsing loading subtitle */}
      <Animated.Text style={{
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 2,
        opacity: textOpacity,
        textAlign: 'center'
      }}>
        MENYIAPKAN KASIR PINTAR...
      </Animated.Text>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    'uicons-solid-rounded': require('../../assets/fonts/uicons-solid-rounded.ttf'),
    'uicons-solid-straight': require('../../assets/fonts/uicons-solid-straight.ttf'),
    'CircularStd-Book': require('../../assets/fonts/CircularStd-Book.ttf'),
    'CircularStd-Medium': require('../../assets/fonts/CircularStd-Medium.ttf'),
    'CircularStd-Bold': require('../../assets/fonts/CircularStd-Bold.ttf'),
    'CircularStd-Black': require('../../assets/fonts/CircularStd-Black.ttf')
  });
  const { token, user, loading, loadPersistedAuth } = useAuthStore();
  const [isSplashActive, setIsSplashActive] = React.useState(false);
  const [mustUpdate, setMustUpdate] = React.useState(false);
  const [playStoreUrl, setPlayStoreUrl] = React.useState('https://play.google.com/store/apps/details?id=com.inkasir');
  const [targetVersion, setTargetVersion] = React.useState('1.0.0');
  const segments = useSegments();
  const router = useRouter();

  // Load auth state once at app startup
  useEffect(() => {
    const init = async () => {
      try {
        const { data } = await api.get('/public/system-settings', { timeout: 4000 });
        const currentVer = isExpoGo 
          ? (Constants.expoConfig?.version || '1.0.0') 
          : (Application.nativeApplicationVersion || Constants.expoConfig?.version || '1.0.0');
        const serverVer = data?.mobile_app_version || '1.0.0';
        const forceUpdate = data?.mobile_force_update === '1';

        if (forceUpdate && isVersionOlder(currentVer, serverVer)) {
          setTargetVersion(serverVer);
          if (data?.mobile_playstore_url) {
            setPlayStoreUrl(data.mobile_playstore_url);
          }
          setMustUpdate(true);
        }
      } catch (err: any) {
        console.warn('Failed to fetch public settings for update check:', err);
      }

      await loadPersistedAuth();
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
            accuracy: Location.Accuracy.Balanced });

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

  if (loading || !fontsLoaded) {
    return (
      <View style={styles.loadingScreen}>
        <StatusBar style="dark" />
        <View style={styles.loadingContent}>
          <Image 
            source={require('../../assets/images/icon.png')} 
            style={styles.loadingLogo} 
            defaultSource={require('../../assets/images/icon.png')}
          />
          <ActivityIndicator size="large" color="#f06209" style={{ marginTop: 28 }} />
          <Text style={styles.loadingText}>Menyiapkan aplikasi...</Text>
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
        <MainAppWrapper />
      </PaperProvider>
    </SafeAreaProvider>
  );
}

function MainAppWrapper() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingBottom: Platform.OS === 'android' ? insets.bottom : 0 }}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
      <CustomAlert />
      <DeliveryOrderAlertModal />
    </View>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: '#f06209', // Primary Brand Orange Background
    justifyContent: 'center',
    alignItems: 'center' },
  splashContent: {
    alignItems: 'center',
    justifyContent: 'center' },
  splashLogo: {
    width: 960,
    height: 330,
    maxWidth: '95%',
    resizeMode: 'contain',
    marginBottom: 24,
    tintColor: '#FFFFFF', // White Logo Overlay
  },
  splashLoader: {
    marginTop: 8 },
  splashFooter: {
    position: 'absolute',
    bottom: 40,
    alignItems: 'center' },
  splashTagline: {
    color: '#FFFFFF', // Clean White text
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 6 },
  splashCopyright: {
    color: 'rgba(255, 255, 255, 0.75)', // Soft White text
    fontSize: 10,
    fontWeight: '500' },
  updateContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24 },
  updateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    padding: 32,
    alignItems: 'center',
    width: '100%' },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#FEF0ED',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20 },
  updateTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
    textAlign: 'center' },
  updateDesc: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 28 },
  updateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f06209',
    borderRadius: 14,
    width: '100%',
    paddingVertical: 16 },
  updateBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800' },
  updateFooter: {
    position: 'absolute',
    bottom: 30,
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600' },
  loadingScreen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center'
  },
  loadingContent: {
    alignItems: 'center',
    justifyContent: 'center'
  },
  loadingLogo: {
    width: 80,
    height: 80,
    borderRadius: 20,
    resizeMode: 'contain'
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: '#8A7A71',
    fontWeight: '600' } });
