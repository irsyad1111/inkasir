import { showAlert } from '../../utils/showAlert';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  Linking,
  Platform,
  Image,
  useWindowDimensions,
  StatusBar as RNStatusBar,
  Modal,
  KeyboardAvoidingView,
  Switch,
  Vibration,
  Animated,
  Easing,
  BackHandler } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Audio } from 'expo-av';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuthStore } from '../../store/authStore';
import { usePosStore } from '../../store/posStore';
import { useOfflineStore } from '../../store/offlineStore';
import * as SecureStore from 'expo-secure-store';
import { WebView } from 'react-native-webview';
import api from '../../services/api';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePrinterStore } from '../../store/printerStore';
import { printReceipt, printQueueTicket, printKitchenSlip } from '../../utils/printer-utility';
import axios from 'axios';
import { loadBeepSound, playBeepSound, unloadBeepSound } from '../../utils/sound-utility';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Contacts from 'expo-contacts';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

const BRAND = '#f06209';
const BG = '#FDFCFB';
const GREEN = '#10B981';

const getProductPlaceholderColors = (name: string) => {
  const colors = [
    { bg: '#FFF0E6', text: '#f06209' }, // Terracotta/Peach
    { bg: '#EBF7ED', text: '#10B981' }, // Emerald
    { bg: '#EBF5FF', text: '#3B82F6' }, // Blue
    { bg: '#F5F3FF', text: '#8B5CF6' }, // Purple
    { bg: '#FFFBEB', text: '#D97706' }, // Amber
    { bg: '#FDF2F8', text: '#EC4899' }, // Pink
    { bg: '#F0FDFA', text: '#0D9488' }, // Teal
    { bg: '#F5F5F4', text: '#78716C' }, // Stone
  ];
  if (!name) return colors[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % colors.length;
  return colors[index];
};

const getProductAbbreviation = (name: string): string => {
  if (!name) return '';
  const cleanName = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const words = cleanName.split(/\s+/);
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (words[0][0] + words[1][0]).toUpperCase();
};

interface Product {
  id: number;
  name: string;
  sell_price: number;
  stock_quantity: number;
  image?: string;
  category_id?: number;
  has_variants?: boolean;
  variants?: any[];
  sku?: string;
  barcode?: string;
  unit?: string;
  tiktok_product_id?: string;
  tiktok_sku_id?: string;
  wholesale_price?: number | null;
  wholesale_min_qty?: number | null;
  is_bundle?: boolean;
}

interface Category {
  id: number;
  name: string;
}

const filterCachedProducts = (cachedList: any[], search = '', categoryId: number | null = null) => {
  return (cachedList || []).filter((prod) => {
    if (categoryId !== null && prod.category_id !== categoryId) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      const nameMatch = prod.name?.toLowerCase().includes(q);
      const barcodeMatch = prod.barcode?.toLowerCase().includes(q);
      const skuMatch = prod.sku?.toLowerCase().includes(q);
      return nameMatch || barcodeMatch || skuMatch;
    }
    return true;
  });
};

const getProviderFromNumber = (phone: string | null | undefined): string | null => {
  if (!phone) return null;
  let clean = phone.replace(/[^0-9]/g, '');
  if (clean.startsWith('62')) {
    clean = '0' + clean.slice(2);
  } else if (clean.startsWith('0062')) {
    clean = '0' + clean.slice(4);
  }
  if (clean.length < 4) return null;
  const prefix = clean.substring(0, 4);

  const telkomsel = ['0811', '0812', '0813', '0821', '0822', '0823', '0851', '0852', '0853'];
  const indosat = ['0814', '0815', '0816', '0855', '0856', '0857', '0858'];
  const xl = ['0817', '0818', '0819', '0859', '0877', '0878'];
  const axis = ['0831', '0832', '0833', '0838'];
  const tri = ['0895', '0896', '0897', '0898', '0899'];
  const smartfren = ['0881', '0882', '0883', '0886', '0887', '0888', '0889'];

  if (telkomsel.includes(prefix)) return 'telkomsel';
  if (indosat.includes(prefix)) return 'indosat';
  if (xl.includes(prefix)) return 'xl';
  if (axis.includes(prefix)) return 'axis';
  if (tri.includes(prefix)) return 'tri';
  if (smartfren.includes(prefix)) return 'smartfren';

  return null;
};

const getProviderDisplayName = (provider: string): string => {
  switch (provider) {
    case 'telkomsel': return 'Telkomsel';
    case 'indosat': return 'Indosat Ooredoo (IM3)';
    case 'xl': return 'XL Axiata';
    case 'axis': return 'Axis';
    case 'tri': return 'Tri (3)';
    case 'smartfren': return 'Smartfren';
    default: return provider;
  }
};

// ─── Animated Voice Command Button (Spinning Border) ─────────────────────────
const AnimatedVoiceButton = ({ onPress }: { onPress: () => void }) => {
  const rotation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 2200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  const borderSpin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
      <View
        style={{
          width: 50,
          height: 50,
          borderRadius: 12,
          overflow: 'hidden',
          padding: 2.5,
          shadowColor: '#8B5CF6',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.35,
          shadowRadius: 8,
          elevation: 5,
        }}
      >
        {/* Rotating square for spinning 2-tone border effect */}
        <Animated.View
          style={{
            position: 'absolute',
            width: 200,
            height: 200,
            top: '50%',
            left: '50%',
            marginTop: -100,
            marginLeft: -100,
            transform: [{ rotate: borderSpin }],
          }}
        >
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 100, backgroundColor: '#8B5CF6' }} />
          <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 100, backgroundColor: '#DDD6FE' }} />
        </Animated.View>

        {/* Inner button body */}
        <View
          style={{
            flex: 1,
            backgroundColor: '#8B5CF6',
            borderRadius: 10,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <MaterialCommunityIcons name="microphone" size={24} color="#FFFFFF" />
        </View>
      </View>
    </TouchableOpacity>
  );
};

interface CartItem {
  key: string;
  product_id: number | null;
  variant_id?: number;
  name: string;
  unit_price: number;
  sell_price: number;
  base_price?: number | null;
  quantity: number;
  subtotal: number;
  stock_quantity: number | null;
  wholesale_price?: number | null;
  wholesale_min_qty?: number | null;
  unit?: string | null;
}

interface Member {
  id: number;
  name: string;
  phone: string;
  total_points: number;
  discount_rate?: number;
  tier?: { discount_rate: number };
}

export default function CashierScreen() {
  const { user, updateUser } = useAuthStore();
  const { register, clearRegister } = usePosStore();
  const {
    isOffline,
    offlineQueue,
    loadAllCaches,
    saveProductsCache,
    saveCategoriesCache,
    saveSettingsCache,
    addToQueue,
    syncQueue
  } = useOfflineStore();
  const { width, height } = useWindowDimensions();
  const isTabletDevice = Math.min(width, height) >= 600;
  const isLandscape = width > height;

  // Mode tablet (side-by-side) hanya jika layar lebar (tablet) DAN dalam orientasi landscape.
  // Jika pada device phone atau tablet orientasi portrait, gunakan layout portrait/mobile (single column).
  const isTablet = isTabletDevice && isLandscape;

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [gridColumns, setGridColumns] = useState(3);

  const containerWidth = (isTablet ? (width * 0.65 - 32) : (width - 32)) - 16;
  const cardGap = 12;
  const cardWidth = (containerWidth - (cardGap * (gridColumns - 1))) / gridColumns;

  const nameFontSize = gridColumns >= 5 ? 10 : gridColumns >= 4 ? 11 : 13;
  const priceFontSize = gridColumns >= 5 ? 9 : gridColumns >= 4 ? 10 : 12;
  const stockFontSize = gridColumns >= 5 ? 8 : gridColumns >= 4 ? 9 : 11;
  const infoPadding = gridColumns >= 5 ? 4 : gridColumns >= 4 ? 6 : 8;
  const placeholderIconSize = gridColumns >= 5 ? 16 : gridColumns >= 4 ? 20 : 28;

  const [baseUrl, setBaseUrl] = useState('https://backend.inkasir.com');

  // Flying items for cart animation
  const [flyingItems, setFlyingItems] = useState<any[]>([]);

  // Page-based flow state on mobile cashier
  const [activeMobileView, setActiveMobileView] = useState<'catalog' | 'cart' | 'payment'>('catalog');

  // Toast state
  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimeoutRef = useRef<any>(null);

  const showToast = (message: string) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMessage(message);
    setToastVisible(true);
    
    // Animate opacity to 1
    Animated.timing(toastOpacity, {
      toValue: 1,
      duration: 250,
      useNativeDriver: true }).start();

    // Hide toast after 2s
    toastTimeoutRef.current = setTimeout(() => {
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true }).start(() => {
        setToastVisible(false);
      });
    }, 2000);
  };

  const triggerAddAnimation = (pageX?: number, pageY?: number) => {
    const id = Date.now() + Math.random();
    
    // Default coordinates: center of screen if coordinates not provided
    const startX = pageX !== undefined ? pageX - 15 : width / 2;
    const startY = pageY !== undefined ? pageY - 15 : height / 2;

    // Destination coordinates
    // Tablet: right side cart panel
    // Phone: bottom floating bar
    const endX = isTablet ? (width - 150) : (width / 2);
    const endY = isTablet ? 120 : (height - 70);

    const animX = new Animated.Value(startX);
    const animY = new Animated.Value(startY);
    const animOpacity = new Animated.Value(1);
    const animScale = new Animated.Value(1.2);

    const newItem = { id, x: animX, y: animY, opacity: animOpacity, scale: animScale };
    
    setFlyingItems(prev => [...prev, newItem]);

    // Animate flying
    Animated.parallel([
      Animated.timing(animX, {
        toValue: endX,
        duration: 500,
        useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(animY, {
          toValue: startY - 80, // lift up slightly first for an arc effect
          duration: 150,
          useNativeDriver: true }),
        Animated.timing(animY, {
          toValue: endY,
          duration: 350,
          useNativeDriver: true })
      ]),
      Animated.timing(animScale, {
        toValue: 0.3,
        duration: 500,
        useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(350),
        Animated.timing(animOpacity, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true })
      ])
    ]).start(() => {
      // Remove item
      setFlyingItems(prev => prev.filter(item => item.id !== id));
    });
  };

  // Cart & Transaction States
  const [cart, setCart] = useState<CartItem[]>([]);

  // ── Table / QR Order Scanner States ────────────────
  const [tableOrderModalOpen, setTableOrderModalOpen] = useState(false);
  const [tableOrderSearch, setTableOrderSearch] = useState('');
  const [pendingTableOrders, setPendingTableOrders] = useState<any[]>([]);
  const [loadingTableOrders, setLoadingTableOrders] = useState(false);
  const [loadedTableOrderId, setLoadedTableOrderId] = useState<number | null>(null);

  // ── Table Status Panel States ─────────────────────────────
  const [tableStatusModalOpen, setTableStatusModalOpen] = useState(false);
  const [allTables, setAllTables] = useState<any[]>([]);
  const [loadingAllTables, setLoadingAllTables] = useState(false);
  const [updatingTableId, setUpdatingTableId] = useState<number | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [memberPhone, setMemberPhone] = useState('');
  const [discount, setDiscount] = useState(0);
  const [note, setNote] = useState('');
  const [usePoints, setUsePoints] = useState(false);
  const [pointsRedeemed, setPointsRedeemed] = useState(0);
  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef<any>(null);

  // Modals Visibility
  const [payModalVisible, setPayModalVisible] = useState(false);
  const [closeModalVisible, setCloseModalVisible] = useState(false);
  const [memberModalVisible, setMemberModalVisible] = useState(false);
  const [mobileCartVisible, setMobileCartVisible] = useState(false);
  const [variantModalVisible, setVariantModalVisible] = useState(false);
  const [selectedVariantProduct, setSelectedVariantProduct] = useState<Product | null>(null);

  // Payment states
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'qris' | 'bank_transfer' | 'qris_ipaymu' | 'qris_shared' | 'kasbon'>('cash');
  const [cashInput, setCashInput] = useState('');
  const [paying, setPaying] = useState(false);
  const [closing, setClosing] = useState(false);
  const [actualCash, setActualCash] = useState('');

  // Scanner success alert states
  const [scanSuccessVisible, setScanSuccessVisible] = useState(false);
  const [scannedProductName, setScannedProductName] = useState('');

  // Duitku Payment states
  const [ipaymuModalVisible, setIpaymuModalVisible] = useState(false);
  const [ipaymuData, setIpaymuData] = useState<any>(null); // { url, qr_string, ipaymu_id, transaction_id, total }
  const [ipaymuStatus, setIpaymuStatus] = useState<'pending' | 'paid'>('pending');
  const [ipaymuChecking, setIpaymuChecking] = useState(false);

  // Parity Web Settings & Config
  const [storeSettings, setStoreSettings] = useState<any>(() => {
    try {
      return useOfflineStore.getState().cachedSettings || null;
    } catch {
      return null;
    }
  });
  const [pointConfig, setPointConfig] = useState<any>(() => {
    try {
      return useOfflineStore.getState().cachedPointConfig || null;
    } catch {
      return null;
    }
  });
  const [activeView, setActiveView] = useState<'register' | 'ppob'>('register');

  const cachedSettings = useOfflineStore(state => state.cachedSettings);
  const cachedPointConfig = useOfflineStore(state => state.cachedPointConfig);

  useEffect(() => {
    if (cachedSettings) {
      setStoreSettings(cachedSettings);
      if (cachedSettings?.settings?.kasir_product_layout) {
        setViewMode(cachedSettings.settings.kasir_product_layout);
      }
    }
  }, [cachedSettings]);

  useEffect(() => {
    if (cachedPointConfig) {
      setPointConfig(cachedPointConfig);
    }
  }, [cachedPointConfig]);

  useEffect(() => {
    if (storeSettings?.plan_features) {
      if (typeof storeSettings.plan_features.has_manual_transaction !== 'undefined') {
        setHasManualTransaction(!!storeSettings.plan_features.has_manual_transaction);
      }
      if (typeof storeSettings.plan_features.has_kasbon !== 'undefined') {
        setHasKasbon(!!storeSettings.plan_features.has_kasbon);
      }
    }
  }, [storeSettings]);

  const selectedContactPhone = usePosStore(state => state.selectedContactPhone);

  useEffect(() => {
    if (selectedContactPhone) {
      setWaTargetPhone(selectedContactPhone);
      // Clear immediately to avoid re-triggering
      usePosStore.getState().setSelectedContactPhone(null);
    }
  }, [selectedContactPhone]);

  // ─── Cashier Custom Theme Options ───
  const settings = storeSettings?.settings ?? {};
  const themePrimary = settings.kasir_primary_color || '#f06209';
  const themeBg = settings.kasir_bg_color || '#FDFCFB';
  const themeMode = settings.kasir_theme_mode || 'light';
  const isDark = themeMode === 'dark';
  const layout = settings.kasir_product_layout || 'grid';
  const cardSize = settings.kasir_card_size || 'medium';
  const showImg = settings.kasir_show_product_image !== false;
  const btnStyle = settings.kasir_button_style || 'solid';
  const showCashierName = settings.kasir_show_cashier_name !== false;

  const actualBg = isDark ? '#121212' : themeBg;
  const panelBg  = isDark ? '#1e1e1e' : '#ffffff';
  const textColor = isDark ? '#ffffff' : '#2A1C15';
  const subText   = isDark ? '#a0a0a0' : '#8A7A71';
  const borderC   = isDark ? '#2c2c2c' : '#F4EAE1';
  const inputBg   = isDark ? '#2c2c2c' : '#FFFFFF';

  const getThemeBtnStyle = (isActive = true) => {
    if (!isActive) return { backgroundColor: isDark ? '#2c2c2c' : '#E2E8F0', borderWidth: 0 };
    if (btnStyle === 'outline') return { backgroundColor: 'transparent', borderWidth: 2, borderColor: themePrimary };
    if (btnStyle === 'rounded') return { backgroundColor: themePrimary, borderRadius: 999, borderWidth: 0 };
    return { backgroundColor: themePrimary, borderRadius: 10, borderWidth: 0 };
  };

  const getThemeBtnTextStyle = (isActive = true) => {
    if (!isActive) return { color: subText };
    if (btnStyle === 'outline') return { color: themePrimary };
    return { color: '#ffffff' };
  };

  const overrideStyles = {
    root: { backgroundColor: actualBg },
    header: { backgroundColor: panelBg, borderBottomColor: borderC },
    branchTitle: { color: textColor },
    cashierName: { color: subText },
    clearBtn: { backgroundColor: panelBg, borderColor: borderC },
    searchWrap: { backgroundColor: panelBg, borderColor: borderC },
    searchInput: { color: textColor },
    categoryChip: { backgroundColor: panelBg, borderColor: borderC },
    categoryChipText: { color: subText },
    categoryChipActive: { backgroundColor: themePrimary, borderColor: themePrimary },
    categoryChipTextActive: { color: '#ffffff' },
    productCard: { backgroundColor: panelBg, borderColor: borderC },
    productName: { color: textColor },
    productPrice: { color: themePrimary },
    productStock: { color: subText } };

  useEffect(() => {
    const defaultCols = width >= 1024 ? 5 : width >= 768 ? 4 : width >= 480 ? 3 : 2;
    let finalCols = defaultCols;
    if (cardSize === 'small') finalCols = defaultCols + 1;
    else if (cardSize === 'large') finalCols = Math.max(1, defaultCols - 1);
    setGridColumns(finalCols);
  }, [width, cardSize]);

  // Inline Member Registration
  const [registeringMember, setRegisteringMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberPhone, setNewMemberPhone] = useState('');
  const [savingMember, setSavingMember] = useState(false);
  const [registrationOtpSent, setRegistrationOtpSent] = useState(false);
  const [newMemberOtp, setNewMemberOtp] = useState('');
  const [registrationCountdown, setRegistrationCountdown] = useState(0);
  const [sendingRegOtp, setSendingRegOtp] = useState(false);
  const regTimerRef = useRef<any>(null);

  // FnB Mode states
  const [orderType, setOrderType] = useState<'dine_in' | 'takeaway' | null>(null);
  const [tableNumber, setTableNumber] = useState('');
  const [tableModalVisible, setTableModalVisible] = useState(false);
  // Offline queue counter: dipakai saat mode offline untuk memberi nomor antrian sementara
  const [offlineQueueCounter, setOfflineQueueCounter] = useState(1);

  // PPOB States
  const [ppobCategories, setPpobCategories] = useState<any[]>([]);
  const [selectedPpobCategory, setSelectedPpobCategory] = useState<number | null>(null);
  const [ppobProducts, setPpobProducts] = useState<any[]>([]);
  const [loadingPpobProducts, setLoadingPpobProducts] = useState(false);
  const [ppobCustomerNo, setPpobCustomerNo] = useState('');
  const [ppobZoneId, setPpobZoneId] = useState('');
  const [selectedPpobBrand, setSelectedPpobBrand] = useState<string | null>(null);
  const [ppobNickname, setPpobNickname] = useState<string | null>(null);
  const [verifyingGameId, setVerifyingGameId] = useState(false);
  const [selectedPpobProduct, setSelectedPpobProduct] = useState<any | null>(null);
  const [ppobPayModalVisible, setPpobPayModalVisible] = useState(false);
  const [ppobCashInput, setPpobCashInput] = useState('');
  const [checkingOutPpob, setCheckingOutPpob] = useState(false);

  // Custom PPOB states for mobile
  const [activePpobView, setActivePpobView] = useState<'menu' | 'service' | 'history'>('menu');
  const [ppobHistory, setPpobHistory] = useState<any[]>([]);
  const [loadingPpobHistory, setLoadingPpobHistory] = useState(false);
  const [ppobHistorySearch, setPpobHistorySearch] = useState('');

  // History Drawer/Modal
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Lookup Price & Stock States
  const [lookupModalVisible, setLookupModalVisible] = useState(false);
  const [lookupSearchQuery, setLookupSearchQuery] = useState('');
  const [lookupProducts, setLookupProducts] = useState<any[]>([]);
  const [loadingLookup, setLoadingLookup] = useState(false);

  // Camera Barcode Scanner
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [barcodeScannerOpen, setBarcodeScannerOpen] = useState(false);
  const [barcodeCameraFacing, setBarcodeCameraFacing] = useState<'back' | 'front'>('back');
  const [barcodeTorchEnabled, setBarcodeTorchEnabled] = useState(false);
  const isScanningRef = useRef(false);

  // ── AI Voice Kasir Assistant States & Handlers ──────────────────────────────
  const [aiVoiceModalOpen, setAiVoiceModalOpen] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceRecordingObj, setVoiceRecordingObj] = useState<Audio.Recording | null>(null);
  const [voiceProcessing, setVoiceProcessing] = useState(false);
  const [voiceTextPrompt, setVoiceTextPrompt] = useState('');
  const [voiceTimer, setVoiceTimer] = useState(0);
  const voiceTimerRef = useRef<any>(null);
  const micPulseAnim = useRef(new Animated.Value(1)).current;

  // Start voice recording
  const startVoiceRecording = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        showToast('Izin mikrofon diperlukan untuk perintah suara!');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      setVoiceRecordingObj(recording);
      setIsRecordingVoice(true);
      setVoiceTimer(0);

      Animated.loop(
        Animated.sequence([
          Animated.timing(micPulseAnim, { toValue: 1.25, duration: 600, useNativeDriver: true }),
          Animated.timing(micPulseAnim, { toValue: 1.0, duration: 600, useNativeDriver: true }),
        ])
      ).start();

      if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = setInterval(() => {
        setVoiceTimer((t) => t + 1);
      }, 1000);

    } catch (err: any) {
      console.error('Error starting audio recording:', err);
      showToast('Gagal memulai perekaman suara.');
    }
  };

  // Stop voice recording and send to AI backend
  const stopVoiceRecordingAndSend = async () => {
    if (!voiceRecordingObj) return;

    if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
    micPulseAnim.stopAnimation();
    micPulseAnim.setValue(1);

    setIsRecordingVoice(false);
    setVoiceProcessing(true);

    try {
      await voiceRecordingObj.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = voiceRecordingObj.getURI();
      setVoiceRecordingObj(null);

      if (!uri) {
        throw new Error('File rekaman tidak ditemukan.');
      }

      const formData = new FormData();
      const uriParts = uri.split('.');
      const ext = uriParts[uriParts.length - 1] || 'm4a';

      formData.append('audio', {
        uri: uri,
        name: `voice_command.${ext}`,
        type: `audio/${ext === '3gp' ? '3gpp' : ext}`,
      } as any);

      const res = await api.post('/admin/pos/ai-voice-command', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      handleAiVoiceResponse(res.data?.data);
    } catch (err: any) {
      console.error('Voice AI Error:', err);
      const errMsg = err.response?.data?.message || 'Gagal memproses suara kasir.';
      showToast(errMsg);
    } finally {
      setVoiceProcessing(false);
    }
  };

  // Handle text prompt send fallback
  const handleSendVoiceTextPrompt = async () => {
    if (!voiceTextPrompt.trim()) return;

    setVoiceProcessing(true);
    try {
      const res = await api.post('/admin/pos/ai-voice-command', {
        text: voiceTextPrompt.trim(),
      });
      setVoiceTextPrompt('');
      handleAiVoiceResponse(res.data?.data);
    } catch (err: any) {
      console.error('Voice Text AI Error:', err);
      showToast(err.response?.data?.message || 'Gagal memproses teks perintah.');
    } finally {
      setVoiceProcessing(false);
    }
  };

  // Handle AI Voice Response and automatically add items to cart!
  const handleAiVoiceResponse = (parsed: any) => {
    if (!parsed || !parsed.items || parsed.items.length === 0) {
      showToast('Voice Order AI: Tidak ada produk yang terdeteksi dari ucapan.');
      return;
    }

    const { cachedProducts } = useOfflineStore.getState();
    const itemsToAdd: { product: any; qty: number }[] = [];
    let totalAdded = 0;
    const addedSummary: string[] = [];

    // 1. Match products synchronously first
    parsed.items.forEach((item: any) => {
      const itemId = String(item.product_id);
      const itemName = (item.product_name || '').toLowerCase();

      let matchedProduct = products.find((p) => String(p.id) === itemId)
        || (cachedProducts || []).find((p: any) => String(p.id) === itemId)
        || products.find((p) => p.name.toLowerCase().includes(itemName))
        || (cachedProducts || []).find((p: any) => (p.name || '').toLowerCase().includes(itemName));

      // Fallback: construct Product object directly from response item
      if (!matchedProduct && item.product_id) {
        matchedProduct = {
          id: item.product_id,
          name: item.product_name || `Produk #${item.product_id}`,
          sell_price: Number(item.unit_price) || 0,
          stock_quantity: 9999,
        };
      }

      if (matchedProduct) {
        const qtyToAdd = Math.max(1, parseInt(item.qty) || 1);
        itemsToAdd.push({ product: matchedProduct, qty: qtyToAdd });
        totalAdded += qtyToAdd;
        addedSummary.push(`${matchedProduct.name} (${qtyToAdd})`);
      }
    });

    if (itemsToAdd.length === 0) {
      showToast('Voice Order AI: Produk tidak ditemukan di katalog toko.');
      return;
    }

    // 2. Update cart state atomically with pre-calculated items
    setCart((prevCart) => {
      let updatedCart = [...prevCart];

      itemsToAdd.forEach(({ product, qty }) => {
        const key = `${product.id}`;
        const existingIndex = updatedCart.findIndex((ci) => String(ci.key) === key || String(ci.product_id) === key);

        if (existingIndex >= 0) {
          const newQty = updatedCart[existingIndex].quantity + qty;
          const unitPrice = getActiveUnitPrice(updatedCart[existingIndex], newQty);
          updatedCart[existingIndex] = {
            ...updatedCart[existingIndex],
            quantity: newQty,
            unit_price: unitPrice,
            subtotal: unitPrice * newQty,
          };
        } else {
          const sellPrice = Number(product.sell_price) || 0;
          const wsPrice = product.wholesale_price ? Number(product.wholesale_price) : null;
          const wsMinQty = product.wholesale_min_qty ? Number(product.wholesale_min_qty) : null;
          const newItem: CartItem = {
            key,
            product_id: product.id,
            name: product.name,
            unit_price: sellPrice,
            sell_price: sellPrice,
            quantity: qty,
            subtotal: sellPrice * qty,
            stock_quantity: product.stock_quantity ?? 9999,
            wholesale_price: wsPrice,
            wholesale_min_qty: wsMinQty,
            unit: product.unit ? (typeof product.unit === 'object' ? product.unit.name : product.unit) : null,
          };

          const activePrice = getActiveUnitPrice(newItem, qty);
          newItem.unit_price = activePrice;
          newItem.subtotal = activePrice * qty;
          updatedCart.push(newItem);
        }
      });

      return updatedCart;
    });

    // 3. Play sound & show success toast
    playBeepSound();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAiVoiceModalOpen(false);
    showToast(`Voice Order AI: Ditambahkan ${addedSummary.join(', ')} ("${parsed.transcript || ''}")`);
  };

  useEffect(() => {
    loadBeepSound();
  }, []);

  // Fitur Struk Sukses & Berbagi WA
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [successOrder, setSuccessOrder] = useState<any>(null);
  const [inwhatsappStatus, setInwhatsappStatus] = useState<'idle' | 'checking' | 'connected' | 'disconnected'>('idle');
  const [inwhatsappDevice, setInwhatsappDevice] = useState('');
  const [isInwhatsappActive, setIsInwhatsappActive] = useState(false);
  // Read from plan_features in user object (set at login) — reliable, no extra API call
  const [hasWaLicense, setHasWaLicense] = useState<boolean>(
    !!(user?.tenant as any)?.plan_features?.has_wa_notification
  );
  const [waTargetPhone, setWaTargetPhone] = useState('');
  const [allMembers, setAllMembers] = useState<any[]>([]);
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [showMemberDropdown, setShowMemberDropdown] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);
  const [sendingWaImage, setSendingWaImage] = useState(false);

  // ─── Transaksi Manual States ───
  const [hasManualTransaction, setHasManualTransaction] = useState<boolean>(
    !!(user?.tenant as any)?.plan_features?.has_manual_transaction
  );
  const [hasKasbon, setHasKasbon] = useState<boolean>(
    !!(user?.tenant as any)?.plan_features?.has_kasbon
  );
  const [manualTxModalVisible, setManualTxModalVisible] = useState(false);
  const [manualItemName, setManualItemName] = useState('');
  const [manualItemPrice, setManualItemPrice] = useState('');
  const [manualItemBasePrice, setManualItemBasePrice] = useState('');
  const [manualItemQty, setManualItemQty] = useState('1');

  const handleAddManualItem = () => {
    if (!manualItemName.trim()) {
      showAlert('Input Validasi', 'Nama item/keterangan tidak boleh kosong.');
      return;
    }
    const priceNum = Number(manualItemPrice.replace(/\D/g, '')) || 0;
    if (priceNum <= 0) {
      showAlert('Input Validasi', 'Harga jual item harus lebih besar dari 0.');
      return;
    }
    const basePriceNum = Number(manualItemBasePrice.replace(/\D/g, '')) || 0;
    const qtyNum = Number(manualItemQty) || 1;
    if (qtyNum <= 0) {
      showAlert('Input Validasi', 'Jumlah item harus lebih besar dari 0.');
      return;
    }

    const key = 'manual_' + Date.now();
    const newItem: CartItem = {
      key,
      product_id: null,
      name: manualItemName.trim(),
      unit_price: priceNum,
      sell_price: priceNum,
      base_price: basePriceNum,
      quantity: qtyNum,
      subtotal: priceNum * qtyNum,
      stock_quantity: null,
      wholesale_price: null,
      wholesale_min_qty: null,
      unit: 'pcs'
    };

    setCart([...cart, newItem]);
    setManualTxModalVisible(false);
    setManualItemName('');
    setManualItemPrice('');
    setManualItemBasePrice('');
    setManualItemQty('1');
    showAlert('Sukses', 'Item manual berhasil ditambahkan.');
  };

  // ─── Attendance Feature States ───
  const [attendanceModalVisible, setAttendanceModalVisible] = useState(false);
  const [attStatus, setAttStatus] = useState<any>(null);
  const [attLoadingStatus, setAttLoadingStatus] = useState(false);
  const [attPhoto, setAttPhoto] = useState<string | null>(null);
  const [attCameraActive, setAttCameraActive] = useState(false);
  const [attSubmitting, setAttSubmitting] = useState(false);
  const attCameraRef = useRef<any>(null);

  const fetchTodayAttendanceStatus = async () => {
    setAttLoadingStatus(true);
    try {
      const res = await api.get('/employee/today-attendance');
      setAttStatus(res.data);
    } catch (e) {
      console.log('Failed fetching today attendance status:', e);
    } finally {
      setAttLoadingStatus(false);
    }
  };

  const handleClockIn = async () => {
    setAttSubmitting(true);
    try {
      let lat: number | null = null;
      let lng: number | null = null;

      // GPS validation if required
      if (attStatus?.require_location) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Izin Ditolak', 'Akses lokasi diperlukan untuk melakukan absensi.');
          setAttSubmitting(false);
          return;
        }
        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        lat = location.coords.latitude;
        lng = location.coords.longitude;
      }

      // Prepare payload
      const formData = new FormData();
      if (lat !== null && lng !== null) {
        formData.append('latitude', String(lat));
        formData.append('longitude', String(lng));
      }

      if (attStatus?.require_selfie) {
        if (!attPhoto) {
          showAlert('Foto Selfie Wajib', 'Anda harus mengambil foto selfie terlebih dahulu.');
          setAttSubmitting(false);
          return;
        }
        const filename = attPhoto.split('/').pop() || 'selfie.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image/jpeg`;
        formData.append('photo', {
          uri: attPhoto,
          name: filename,
          type
        } as any);
      }

      await api.post('/employee/clock-in', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      showAlert('Sukses', 'Absen masuk (Clock In) berhasil dicatat.');
      setAttPhoto(null);
      setAttCameraActive(false);
      fetchTodayAttendanceStatus();
    } catch (e: any) {
      console.log('Failed clocking in:', e);
      showAlert('Gagal', e.response?.data?.message || 'Gagal melakukan absen masuk.');
    } finally {
      setAttSubmitting(false);
    }
  };

  const handleClockOut = async () => {
    setAttSubmitting(true);
    try {
      let lat: number | null = null;
      let lng: number | null = null;

      // GPS validation if required
      if (attStatus?.require_location) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Izin Ditolak', 'Akses lokasi diperlukan untuk melakukan absensi.');
          setAttSubmitting(false);
          return;
        }
        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        lat = location.coords.latitude;
        lng = location.coords.longitude;
      }

      // Prepare payload
      const formData = new FormData();
      if (lat !== null && lng !== null) {
        formData.append('latitude', String(lat));
        formData.append('longitude', String(lng));
      }

      if (attStatus?.require_selfie) {
        if (!attPhoto) {
          showAlert('Foto Selfie Wajib', 'Anda harus mengambil foto selfie terlebih dahulu.');
          setAttSubmitting(false);
          return;
        }
        const filename = attPhoto.split('/').pop() || 'selfie.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image/jpeg`;
        formData.append('photo', {
          uri: attPhoto,
          name: filename,
          type
        } as any);
      }

      await api.post('/employee/clock-out', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      showAlert('Sukses', 'Absen keluar (Clock Out) berhasil dicatat.');
      setAttPhoto(null);
      setAttCameraActive(false);
      fetchTodayAttendanceStatus();
    } catch (e: any) {
      console.log('Failed clocking out:', e);
      showAlert('Gagal', e.response?.data?.message || 'Gagal melakukan absen keluar.');
    } finally {
      setAttSubmitting(false);
    }
  };

  const handleBarcodeScanned = async (barcodeData: string) => {
    if (isScanningRef.current) return;
    isScanningRef.current = true;

    try {
      Vibration.vibrate(100);
      playBeepSound();

      // Check if it's a Resto QR Table Order transaction code
      if (barcodeData && (barcodeData.startsWith('TRX-') || barcodeData.includes('TRX'))) {
        setBarcodeScannerOpen(false);
        isScanningRef.current = false;
        try {
          const { data } = await api.get('/admin/table-orders');
          const orders = data.data || [];
          const matched = orders.find((o: any) => o.transaction_code === barcodeData);
          if (matched) {
            loadTableOrder(matched);
          } else {
            showAlert('Tidak Ditemukan', `Pesanan antrean dengan kode ${barcodeData} tidak aktif atau sudah selesai.`);
          }
        } catch (err) {
          showAlert('Error', 'Gagal memuat pesanan antrean QR.');
        }
        return;
      }

      // Search cached/online products for match
      const { isOffline: offlineState, cachedProducts } = useOfflineStore.getState();
      let matchedProduct: Product | null = null;

      if (offlineState) {
        const found = cachedProducts.find(p => p.sku === barcodeData || p.barcode === barcodeData);
        if (found) matchedProduct = found;
      } else {
        const { data } = await api.get('/pos/products/search', {
          params: {
            branch_id: register?.branch_id,
            search: barcodeData }
        });
        const list = Array.isArray(data) ? data : data?.data || [];
        // Look for exact match first
        const found = list.find((p: any) => p.sku === barcodeData || p.barcode === barcodeData);
        if (found) {
          matchedProduct = found;
        } else if (list.length === 1) {
          matchedProduct = list[0];
        }
      }

      if (matchedProduct) {
        // Add to cart
        addToCart(matchedProduct);
        setTimeout(() => {
          setBarcodeScannerOpen(false);
        }, 150);
        // Show brief success alert
        setScannedProductName(matchedProduct.name);
        setScanSuccessVisible(true);
        setTimeout(() => {
          setScanSuccessVisible(false);
        }, 1500);
      } else {
        showAlert(
          'Tidak Ditemukan',
          `Produk dengan barcode/SKU "${barcodeData}" tidak ditemukan.`,
          [{ text: 'OK', onPress: () => { isScanningRef.current = false; } }]
        );
        return;
      }
    } catch (err) {
      console.warn('Gagal mencari barcode:', err);
      isScanningRef.current = false;
    } finally {
      setTimeout(() => {
        isScanningRef.current = false;
      }, 1500);
    }
  };

  const activePpobCat = ppobCategories.find((c) => c.id === selectedPpobCategory);
  const isCellularCategory = !!(activePpobCat && (
    activePpobCat.slug === 'pulsa' || 
    activePpobCat.slug === 'paket-data' ||
    activePpobCat.name.toLowerCase().includes('pulsa') ||
    activePpobCat.name.toLowerCase().includes('data') ||
    activePpobCat.name.toLowerCase().includes('internet')
  ));

  const detectedProvider = getProviderFromNumber(ppobCustomerNo);

  const doesProductMatchProvider = (prod: any, provider: string | null): boolean => {
    if (!provider) return true;
    const brand = (prod.brand || '').toLowerCase();
    const name = (prod.name || '').toLowerCase();
    
    switch (provider) {
      case 'telkomsel':
        return brand.includes('telkomsel') || name.includes('telkomsel') || name.includes('simpati') || name.includes('kartu as') || name.includes('loop') || name.includes('by.u') || name.includes('byu') || name.includes('halo');
      case 'indosat':
        return brand.includes('indosat') || brand.includes('im3') || name.includes('indosat') || name.includes('im3') || name.includes('mentari') || name.includes('ooredoo');
      case 'xl':
        return brand.includes('xl') || name.includes('xl');
      case 'axis':
        return brand.includes('axis') || name.includes('axis');
      case 'tri':
        return brand.includes('tri') || brand.includes('three') || brand === '3' || name.includes('tri') || name.includes('three') || name.includes('hutchison');
      case 'smartfren':
        return brand.includes('smartfren') || brand.includes('smart') || name.includes('smartfren') || name.includes('smart');
      default:
        return true;
    }
  };

  const filteredPpobProducts = isCellularCategory && detectedProvider
    ? ppobProducts.filter((prod) => doesProductMatchProvider(prod, detectedProvider))
    : ppobProducts;

  useEffect(() => {
    const initialize = async () => {
      await loadAllCaches();
      loadBaseUrl();
      fetchCategories();
      fetchProducts();
      fetchStoreSettings();
      fetchPpobBalance();
      usePrinterStore.getState().loadSettings();
      fetchLicenseStatus();
      if (user?.role === 'employee' || user?.roles?.includes('employee')) {
        fetchTodayAttendanceStatus();
      }
    };
    initialize();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Handle hardware back button for page-based cashier flow on mobile
  useEffect(() => {
    const handleBackButton = () => {
      if (!isTablet) {
        if (activeMobileView === 'payment') {
          setActiveMobileView('cart');
          return true;
        }
        if (activeMobileView === 'cart') {
          setActiveMobileView('catalog');
          return true;
        }
      }
      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', handleBackButton);
    return () => {
      subscription.remove();
    };
  }, [activeMobileView, isTablet]);

  // Auto-sync when transitioning to online
  useEffect(() => {
    if (!isOffline && offlineQueue.length > 0) {
      const runSync = async () => {
        try {
          const res = await syncQueue();
          if (res.successCount > 0) {
            showAlert(
              'Sinkronisasi Sukses',
              `Berhasil mengunggah ${res.successCount} transaksi offline ke server.`
            );
            fetchProducts();
          }
        } catch (err) {
          console.warn('Gagal sinkronisasi otomatis:', err);
        }
      };
      runSync();
    }
  }, [isOffline, offlineQueue.length]);

  const fetchStoreSettings = async () => {
    try {
      const { isOffline: offlineState, cachedSettings, cachedPointConfig } = useOfflineStore.getState();
      if (offlineState) {
        setStoreSettings(cachedSettings);
        if (cachedSettings?.settings?.kasir_product_layout) {
          setViewMode(cachedSettings.settings.kasir_product_layout);
        }
        setPointConfig(cachedPointConfig);
        return;
      }

      const [settingsRes, configRes] = await Promise.all([
        api.get('/pos/store-settings'),
        api.get('/pos/member-point-config').catch(() => ({ data: null }))
      ]);
      setStoreSettings(settingsRes.data);
      if (settingsRes.data?.settings?.kasir_product_layout) {
        setViewMode(settingsRes.data.settings.kasir_product_layout);
      }
      if (configRes?.data) {
        setPointConfig(configRes.data);
      }
      saveSettingsCache(settingsRes.data, configRes?.data || null);
    } catch (err) {
      console.warn('Gagal fetch settings & config:', err);
      const { cachedSettings, cachedPointConfig } = useOfflineStore.getState();
      setStoreSettings(cachedSettings);
      if (cachedSettings?.settings?.kasir_product_layout) {
        setViewMode(cachedSettings.settings.kasir_product_layout);
      }
      setPointConfig(cachedPointConfig);
    }
  };

  const checkInwhatsappConnection = async () => {
    setInwhatsappStatus('checking');
    // Also re-read from plan_features stored at login (most reliable source)
    const planHasWa = !!(user?.tenant as any)?.plan_features?.has_wa_notification;
    try {
      const { data } = await api.get('/admin/inwhatsapp/status');
      setInwhatsappStatus(data.status === 'connected' ? 'connected' : 'disconnected');
      setInwhatsappDevice(data.device || data.name || '');
      setIsInwhatsappActive(!!data.is_inwhatsapp_active);
      // Use plan_features as primary source; API has_wa_license as secondary
      setHasWaLicense(planHasWa || data.has_wa_license === true);
    } catch (err) {
      setInwhatsappStatus('disconnected');
      setInwhatsappDevice('');
      setIsInwhatsappActive(false);
      setHasWaLicense(planHasWa); // fail-safe: use plan_features from login
    }
  };

  const fetchLicenseStatus = async () => {
    try {
      const { data } = await api.get('/admin/license');
      if (data && data.plan) {
        setHasManualTransaction(!!data.plan.has_manual_transaction);
        setHasWaLicense(!!data.plan.has_wa_notification);
      }
    } catch (err) {
      console.warn('Gagal memuat status lisensi dari cashier:', err);
    }
  };

  const fetchCrmMembers = async () => {
    try {
      const response = await api.get('/admin/members');
      const rawData = response.data.data ? response.data.data : response.data;
      if (Array.isArray(rawData)) {
        setAllMembers(rawData);
      } else if (rawData && Array.isArray(rawData.data)) {
        setAllMembers(rawData.data);
      }
    } catch (err) {
      console.warn('Gagal fetch member untuk share WA:', err);
    }
  };

  const buildReceiptWaText = (order: any, storeSettings: any): string => {
    const storeName = storeSettings?.name || 'Toko Kami';
    const settings = storeSettings?.settings ?? {};
    const storeAddress = storeSettings?.address || '';
    const storePhone = storeSettings?.phone || '';
    
    const invoiceNo = order.invoice_no || order.invoice_number || order.transaction_code || '-';
    const dateStr = order.created_at 
      ? new Date(order.created_at).toLocaleString('id-ID')
      : new Date().toLocaleString('id-ID');
    
    let msg = `*NOTA PEMBAYARAN*\n`;
    msg += `*${storeName}*\n`;
    if (storeAddress && settings.receipt_show_address !== false) {
      msg += `${storeAddress}\n`;
    }
    if (storePhone && settings.receipt_show_phone !== false) {
      msg += `Telp: ${storePhone}\n`;
    }
    msg += `---------------------------------\n`;
    msg += `Invoice : ${invoiceNo}\n`;
    msg += `Tanggal : ${dateStr}\n`;
    
    if (order.queue_number) {
      const padded = String(order.queue_number).padStart(3, '0');
      msg += `Antrian : A-${padded}\n`;
    }
    if (order.table_number) {
      msg += `Meja    : ${order.table_number} (${order.order_type?.toUpperCase()})\n`;
    }
    msg += `---------------------------------\n`;
    msg += `*Daftar Item:*\n`;
    
    const items = order.items || order.transaction_items || [];
    items.forEach((item: any) => {
      const name = item.product_name || item.name || 'Produk';
      const qty = Number(item.quantity || 0);
      const price = Math.round(item.unit_price || item.price || 0);
      const subtotal = Math.round(item.subtotal || (qty * price));
      msg += `• ${name}\n  ${qty} pcs x Rp ${price.toLocaleString('id-ID')} = Rp ${subtotal.toLocaleString('id-ID')}\n`;
    });
    
    msg += `---------------------------------\n`;
    const subTotalAmount = order.subtotal || order.subtotal_amount || 0;
    msg += `Subtotal: Rp ${Math.round(subTotalAmount).toLocaleString('id-ID')}\n`;
    
    const discountAmount = order.discount_amount || 0;
    if (discountAmount > 0) {
      msg += `Diskon: -Rp ${Math.round(discountAmount).toLocaleString('id-ID')}\n`;
    }
    
    const taxAmount = order.tax_amount || 0;
    if (taxAmount > 0) {
      const taxLineLabel = settings.tax_label || 'Pajak';
      msg += `${taxLineLabel}: +Rp ${Math.round(taxAmount).toLocaleString('id-ID')}\n`;
    }
    
    const serviceCharge = order.service_charge || 0;
    if (serviceCharge > 0) {
      msg += `Layanan: +Rp ${Math.round(serviceCharge).toLocaleString('id-ID')}\n`;
    }
    
    const payment = order.payments?.[0] || {};
    const payData = typeof payment.payment_data === 'string' ? JSON.parse(payment.payment_data) : (payment.payment_data || {});
    const adminFee = Number(payData.admin_fee || 0);

    const grandTotalAmount = order.grand_total || order.total || order.total_amount || 0;
    
    if (adminFee > 0) {
      msg += `TOTAL BELANJA: Rp ${Math.round(grandTotalAmount).toLocaleString('id-ID')}\n`;
      msg += `Biaya Admin QRIS: +Rp ${adminFee.toLocaleString('id-ID')}\n`;
      msg += `---------------------------------\n`;
      msg += `*TOTAL BAYAR: Rp ${Math.round(grandTotalAmount + adminFee).toLocaleString('id-ID')}*\n`;
    } else {
      msg += `*TOTAL: Rp ${Math.round(grandTotalAmount).toLocaleString('id-ID')}*\n`;
    }
    msg += `---------------------------------\n`;
    
    const rawMethod = payment.method || order.payment_method || 'cash';
    const payAmount = payment.amount || order.pay_amount || (grandTotalAmount + adminFee);
    const method = rawMethod;

    let methodLabel = rawMethod.toUpperCase();
    if (rawMethod.toLowerCase() === 'cash') methodLabel = 'TUNAI';
    else if (rawMethod.toLowerCase() === 'qris_manual') methodLabel = 'QRIS MANUAL';
    else if (rawMethod.toLowerCase() === 'qris_shared') methodLabel = 'QRIS TERPUSAT';
    else if (rawMethod.toLowerCase() === 'qris_ipaymu' || rawMethod.toLowerCase() === 'ipaymu') methodLabel = 'QRIS';

    msg += `Metode Bayar: ${methodLabel}\n`;
    
    const displayPayAmount = adminFee > 0 && payAmount === grandTotalAmount ? (grandTotalAmount + adminFee) : payAmount;
    msg += `Bayar: Rp ${Math.round(displayPayAmount).toLocaleString('id-ID')}\n`;
    
    if (method.toLowerCase() === 'cash' || method.toLowerCase() === 'tunai' || adminFee > 0) {
      const change = (order.change_amount !== undefined && order.change_amount !== null)
        ? Number(order.change_amount)
        : Math.max(0, displayPayAmount - (grandTotalAmount + adminFee));
      msg += `Kembalian: Rp ${Math.round(change).toLocaleString('id-ID')}\n`;
    }
    
    msg += `---------------------------------\n`;
    if (settings.receipt_footer) {
      msg += `${settings.receipt_footer}\n`;
    } else {
      msg += `Terima Kasih!\nSelamat Belanja Kembali\n`;
    }
    
    return msg;
  };

  const handleSendWaReceipt = async () => {
    if (!waTargetPhone.trim()) {
      showAlert('Peringatan', 'Silakan masukkan nomor WhatsApp penerima.');
      return;
    }

    let formattedPhone = waTargetPhone.replace(/[^0-9]/g, '');
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '62' + formattedPhone.substring(1);
    }

    setSendingWa(true);
    try {
      if (isInwhatsappActive) {
        // Kirim struk teks via InWhatsApp (melalui backend)
        const { data } = await api.post(`/pos/transactions/${successOrder.id}/send-whatsapp-receipt`, {
          phone: formattedPhone,
          type: 'text'
        });
        showAlert('Sukses', data.message || 'Struk berhasil dikirim via WhatsApp!');
        setWaTargetPhone('');
        setMemberSearchQuery('');
        setShowMemberDropdown(false);
      } else {
        showAlert('Peringatan', 'Layanan InWhatsApp Gateway belum aktif untuk toko Anda. Silakan hubungkan WhatsApp Anda di menu Modul Add-on.');
      }
    } catch (err: any) {
      console.warn(err);
      const errMsg = err.response?.data?.message || err.message || 'Gagal mengirim WhatsApp.';
      showAlert('Gagal Kirim', errMsg);
    } finally {
      setSendingWa(false);
    }
  };

  const handleSendWaReceiptImage = async () => {
    if (!waTargetPhone.trim()) {
      showAlert('Peringatan', 'Silakan masukkan nomor WhatsApp penerima.');
      return;
    }

    let formattedPhone = waTargetPhone.replace(/[^0-9]/g, '');
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '62' + formattedPhone.substring(1);
    }

    setSendingWaImage(true);
    try {
      const { data } = await api.post(`/pos/transactions/${successOrder.id}/send-whatsapp-receipt`, {
        phone: formattedPhone });

      showAlert('Sukses', data.message || 'Struk berupa gambar PNG berhasil dikirim ke WhatsApp!');
      setWaTargetPhone('');
      setMemberSearchQuery('');
      setShowMemberDropdown(false);
    } catch (err: any) {
      console.warn(err);
      const errMsg = err.response?.data?.message || err.message || 'Gagal mengirim WhatsApp.';
      showAlert('Gagal Kirim', errMsg);
    } finally {
      setSendingWaImage(false);
    }
  };

  // Kirim nota via WA manual — buka WhatsApp langsung di HP tanpa API
  const handleSendWaManual = async () => {
    const msg = buildReceiptWaText(successOrder, storeSettings);
    const encoded = encodeURIComponent(msg);

    let url: string;
    if (waTargetPhone.trim()) {
      // Jika ada nomor → langsung buka chat kontak itu
      let phone = waTargetPhone.replace(/[^0-9]/g, '');
      if (phone.startsWith('0')) phone = '62' + phone.substring(1);
      url = `whatsapp://send?phone=${phone}&text=${encoded}`;
    } else {
      // Tanpa nomor → buka WA, user pilih kontak sendiri di dalam WA
      url = `https://wa.me/?text=${encoded}`;
    }

    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      showAlert('WhatsApp Tidak Ditemukan', 'Pastikan aplikasi WhatsApp sudah terinstal di perangkat ini.');
      return;
    }
    await Linking.openURL(url);
  };

  // Bagikan gambar struk PNG manual via native share sheet (tanpa perlu API InWhatsApp)
  const [sharingImage, setSharingImage] = useState(false);
  const handleShareReceiptImageManual = async () => {
    if (!successOrder?.id) return;
    setSharingImage(true);
    try {
      const res = await api.get(`/pos/transactions/${successOrder.id}/receipt-png`);
      const imageUrl: string = res.data?.url;
      if (!imageUrl) throw new Error('URL gambar tidak ditemukan.');

      const localPath = FileSystem.cacheDirectory + `receipt_${successOrder.id}_${Date.now()}.png`;
      const download = await FileSystem.downloadAsync(imageUrl, localPath);
      if (download.status !== 200) throw new Error('Gagal download gambar struk.');

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        showAlert('Tidak Tersedia', 'Fitur berbagi tidak tersedia di perangkat ini.');
        return;
      }
      await Sharing.shareAsync(download.uri, {
        mimeType: 'image/png',
        dialogTitle: 'Bagikan Struk Pembelian',
        UTI: 'public.png',
      });
    } catch (err: any) {
      showAlert('Gagal', err.message || 'Gagal membagikan gambar struk.');
    } finally {
      setSharingImage(false);
    }
  };

  const fetchPpobBalance = async () => {
    try {
      const { data } = await api.get('/pos/ppob/balance');
      if (data && data.ppob_balance !== undefined) {
        updateUser({
          tenant: {
            ...user?.tenant,
            ppob_balance: data.ppob_balance
          }
        });
      }
    } catch (err) {
      console.warn('Gagal fetch ppob balance:', err);
    }
  };

  const loadBaseUrl = async () => {
    try {
      const customUrl = await SecureStore.getItemAsync('custom_api_url');
      if (customUrl) {
        setBaseUrl(customUrl.replace('/api', ''));
      }
    } catch {}
  };

  const getImageUrl = (imagePath?: string) => {
    if (!imagePath) return '';
    if (imagePath.startsWith('http') || imagePath.startsWith('file://')) return imagePath;
    return `${baseUrl}/storage/${imagePath}`;
  };

  const fetchCategories = async () => {
    try {
      const { isOffline: offlineState, cachedCategories } = useOfflineStore.getState();
      if (offlineState) {
        setCategories(cachedCategories || []);
        return;
      }

      const { data } = await api.get('/pos/categories');
      setCategories(Array.isArray(data) ? data : []);
      if (Array.isArray(data)) {
        saveCategoriesCache(data);
      }
    } catch {
      const { cachedCategories } = useOfflineStore.getState();
      setCategories(cachedCategories || []);
    }
  };

  const fetchProducts = async (search = searchQuery, categoryId = selectedCategory) => {
    setLoadingProducts(true);
    try {
      const { isOffline: offlineState, cachedProducts } = useOfflineStore.getState();
      if (offlineState) {
        const filtered = filterCachedProducts(cachedProducts, search, categoryId);
        setProducts(filtered);
        return;
      }

      const params: any = {
        branch_id: register?.branch_id };
      if (search) params.search = search;
      if (categoryId) params.category_id = categoryId;

      const { data } = await api.get('/pos/products/search', { params });
      const list = Array.isArray(data) ? data : data?.data || [];
      setProducts(list);
      
      if (!search && !categoryId) {
        saveProductsCache(list);
      }
    } catch {
      const { cachedProducts } = useOfflineStore.getState();
      const filtered = filterCachedProducts(cachedProducts, search, categoryId);
      setProducts(filtered);
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleCategorySelect = (id: number | null) => {
    setSelectedCategory(id);
    fetchProducts(searchQuery, id);
  };

  const handleSearch = (text: string) => {
    setSearchQuery(text);
    fetchProducts(text, selectedCategory);
  };

  const fetchLookupProducts = async (search = '') => {
    setLoadingLookup(true);
    try {
      const offlineState = useOfflineStore.getState().isOffline;
      const { cachedProducts } = useOfflineStore.getState();
      
      if (offlineState) {
        const filtered = filterCachedProducts(cachedProducts, search, null);
        setLookupProducts(filtered);
        return;
      }

      const params: any = {
        branch_id: register?.branch_id };
      if (search) params.search = search;

      const { data } = await api.get('/pos/products/search', { params });
      const list = Array.isArray(data) ? data : data?.data || [];
      setLookupProducts(list);
    } catch {
      const { cachedProducts } = useOfflineStore.getState();
      const filtered = filterCachedProducts(cachedProducts, search, null);
      setLookupProducts(filtered);
    } finally {
      setLoadingLookup(false);
    }
  };

  const addDirectVariantToCart = (product: Product, variant: any, pageX?: number, pageY?: number) => {
    const key = `${product.id}-${variant.variant_id}`;
    const existingIndex = cart.findIndex((item) => item.key === key);

    const price = Number(variant.price) || Number(product.sell_price) || 0;

    if (existingIndex > -1) {
      const newQty = cart[existingIndex].quantity + 1;
      if (variant.stock !== null && newQty > variant.stock) {
        showAlert('Stok Kurang', `Maksimal stok tersedia: ${variant.stock}`);
        return;
      }
      const updated = [...cart];
      updated[existingIndex].quantity = newQty;
      updated[existingIndex].subtotal = newQty * Number(updated[existingIndex].unit_price);
      setCart(updated);
    } else {
      if (variant.stock !== null && variant.stock <= 0) {
        showAlert('Habis', 'Stok varian ini sedang kosong.');
        return;
      }
      const newItem: CartItem = {
        key,
        product_id: product.id,
        variant_id: variant.variant_id,
        name: `${product.name} - ${variant.label}`,
        unit_price: price,
        quantity: 1,
        subtotal: price,
        stock_quantity: variant.stock,
        unit: product.unit };
      setCart([...cart, newItem]);
    }
    triggerAddAnimation(pageX, pageY);
    showToast(`"${product.name} - ${variant.label}" ditambahkan`);
  };

  const getActiveUnitPrice = (item: CartItem, qty: number): number => {
    if (item.wholesale_price && item.wholesale_min_qty && qty >= item.wholesale_min_qty) {
      return item.wholesale_price;
    }
    return item.sell_price;
  };

  const addToCart = (product: Product, pageX?: number, pageY?: number) => {
    if (product.has_variants || (product.variants && product.variants.length > 0)) {
      setSelectedVariantProduct(product);
      setVariantModalVisible(true);
      return;
    }

    const key = String(product.id);
    const existingIndex = cart.findIndex((item) => item.key === key);

    const basePrice = Number(product.sell_price) || 0;
    const wsPrice = product.wholesale_price ? Number(product.wholesale_price) : null;
    const wsMinQty = product.wholesale_min_qty ? Number(product.wholesale_min_qty) : null;

    if (existingIndex > -1) {
      const newQty = cart[existingIndex].quantity + 1;
      if (product.stock_quantity !== null && newQty > product.stock_quantity) {
        showAlert('Stok Kurang', `Maksimal stok tersedia: ${product.stock_quantity}`);
        return;
      }
      const updated = [...cart];
      updated[existingIndex].quantity = newQty;
      const activePrice = getActiveUnitPrice(updated[existingIndex], newQty);
      updated[existingIndex].unit_price = activePrice;
      updated[existingIndex].subtotal = newQty * activePrice;
      setCart(updated);
    } else {
      if (product.stock_quantity <= 0) {
        showAlert('Habis', 'Stok produk ini sedang kosong.');
        return;
      }
      const newItem: CartItem = {
        key,
        product_id: product.id,
        name: product.name,
        unit_price: basePrice,
        sell_price: basePrice,
        quantity: 1,
        subtotal: basePrice,
        stock_quantity: product.stock_quantity,
        wholesale_price: wsPrice,
        wholesale_min_qty: wsMinQty,
        unit: product.unit
      };
      // Apply wholesale if qty meets threshold
      const activePrice = getActiveUnitPrice(newItem, 1);
      newItem.unit_price = activePrice;
      newItem.subtotal = activePrice;
      setCart([...cart, newItem]);
    }
    triggerAddAnimation(pageX, pageY);
    showToast(`"${product.name}" ditambahkan`);
  };

  const addVariantToCart = (variant: any, pageX?: number, pageY?: number) => {
    if (!selectedVariantProduct) return;

    const key = `${selectedVariantProduct.id}-${variant.variant_id}`;
    const existingIndex = cart.findIndex((item) => item.key === key);

    const price = Number(variant.price) || Number(selectedVariantProduct.sell_price) || 0;

    if (existingIndex > -1) {
      const newQty = cart[existingIndex].quantity + 1;
      if (variant.stock !== null && newQty > variant.stock) {
        showAlert('Stok Kurang', `Maksimal stok tersedia: ${variant.stock}`);
        return;
      }
      const updated = [...cart];
      updated[existingIndex].quantity = newQty;
      updated[existingIndex].subtotal = newQty * Number(updated[existingIndex].unit_price);
      setCart(updated);
    } else {
      if (variant.stock !== null && variant.stock <= 0) {
        showAlert('Habis', 'Stok varian ini sedang kosong.');
        return;
      }
      const newItem: CartItem = {
        key,
        product_id: selectedVariantProduct.id,
        variant_id: variant.variant_id,
        name: `${selectedVariantProduct.name} - ${variant.label}`,
        unit_price: price,
        quantity: 1,
        subtotal: price,
        stock_quantity: variant.stock,
        unit: selectedVariantProduct.unit };
      setCart([...cart, newItem]);
    }
    triggerAddAnimation(pageX, pageY);
    showToast(`"${selectedVariantProduct.name} - ${variant.label}" ditambahkan`);
    setVariantModalVisible(false);
    setSelectedVariantProduct(null);
  };

  const updateQty = (key: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(key);
      return;
    }
    const idx = cart.findIndex((item) => item.key === key);
    if (idx === -1) return;

    const item = cart[idx];
    if (item.stock_quantity !== null && qty > item.stock_quantity) {
      showAlert('Stok Kurang', `Maksimal stok tersedia: ${item.stock_quantity}`);
      return;
    }

    const getActiveUnitPrice = (it: CartItem, q: number): number => {
      if (it.wholesale_price && it.wholesale_min_qty && q >= it.wholesale_min_qty) {
        return it.wholesale_price;
      }
      return it.sell_price;
    };

    const updated = [...cart];
    updated[idx].quantity = qty;
    const activePrice = getActiveUnitPrice(item, qty);
    updated[idx].unit_price = activePrice;
    updated[idx].subtotal = qty * activePrice;
    setCart(updated);
  };

  const removeFromCart = (key: string) => {
    setCart(cart.filter((item) => item.key !== key));
  };

  const clearCart = () => {
    setCart([]);
    setMember(null);
    setMemberPhone('');
    setDiscount(0);
    setNote('');
    setUsePoints(false);
    setPointsRedeemed(0);
    setActiveMobileView('catalog');
    setLoadedTableOrderId(null);
  };

  // ── Table / QR Order Scanner Actions ───────────────
  const fetchPendingTableOrders = async () => {
    setLoadingTableOrders(true);
    try {
      const { data } = await api.get('/admin/table-orders');
      if (data.success && data.data) {
        setPendingTableOrders(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch table orders:', err);
      showAlert('Gagal', 'Gagal memuat pesanan meja');
    } finally {
      setLoadingTableOrders(false);
    }
  };

  const openTableOrderScanner = () => {
    setTableOrderSearch('');
    setTableOrderModalOpen(true);
    fetchPendingTableOrders();
  };

  const loadTableOrder = (order: any) => {
    // 1. Map order items to cashier cart items
    const newCart = order.items.map((item: any) => {
      const product = products.find(p => p.id === item.product_id);
      const variant = product?.variants?.find(v => v.id === item.variant_id);
      
      const key = item.variant_id 
        ? `${item.product_id}-${item.variant_id}` 
        : `${item.product_id}`;
        
      const maxStock = variant ? Number(variant.stock_quantity) : (product ? Number(product.stock_quantity) : 9999);
      const wsPrice = product ? Number(product.wholesale_price) : 0;
      const wsMinQty = product ? Number(product.wholesale_min_qty) : 0;
      
      return {
        key,
        product_id: item.product_id,
        variant_id: item.variant_id,
        name: item.product_name,
        unit_price: Number(item.unit_price),
        quantity: Number(item.quantity),
        subtotal: Number(item.unit_price) * Number(item.quantity),
        stock_quantity: maxStock,
        wholesale_price: wsPrice,
        wholesale_min_qty: wsMinQty,
        sell_price: Number(item.unit_price),
        unit: product?.unit || 'pcs'
      };
    });

    // 2. Set states
    setCart(newCart);
    setTableNumber(order.table_number || '');
    setOrderType(order.order_type || 'dine_in');
    
    // Parse customer name from notes: e.g. "Self-Order: Budi" -> "Budi"
    let custName = '';
    if (order.notes && order.notes.startsWith('Self-Order: ')) {
      custName = order.notes.replace('Self-Order: ', '');
    } else {
      custName = order.notes || '';
    }
    setNote(custName);
    setLoadedTableOrderId(order.id);
    
    // Close modal
    setTableOrderModalOpen(false);
    showAlert('Sukses', `Pesanan Meja ${order.table_number} (${custName}) berhasil dimuat!`);
  };

  const handleTableOrderSearchSubmit = () => {
    const q = tableOrderSearch.toLowerCase().trim();
    if (!q) return;
    
    // Filter matches
    const matches = pendingTableOrders.filter(order => {
      const queueStr = `#${order.queue_number}`;
      const txCode = order.transaction_code.toLowerCase();
      const tableNum = (order.table_number || '').toLowerCase();
      const noteStr = (order.notes || '').toLowerCase();
      return queueStr.includes(q) || txCode.includes(q) || tableNum.includes(q) || noteStr.includes(q) || order.queue_number.toString() === q;
    });
    
    if (matches.length === 1) {
      loadTableOrder(matches[0]);
    } else if (matches.length > 1) {
      showAlert('Info', `Ditemukan ${matches.length} antrean yang cocok. Silakan pilih salah satu.`);
    } else {
      showAlert('Peringatan', 'Antrean tidak ditemukan.');
    }
  };

  // ── Table Status Panel Actions ──────────────────────
  const fetchAllTables = async () => {
    setLoadingAllTables(true);
    try {
      const { data } = await api.get('/admin/restaurant-tables');
      if (data.success && data.data) setAllTables(data.data);
    } catch (err) {
      showAlert('Gagal', 'Gagal memuat data meja');
    } finally {
      setLoadingAllTables(false);
    }
  };

  const openTableStatusModal = () => {
    setTableStatusModalOpen(true);
    fetchAllTables();
  };

  const quickUpdateTableStatus = async (tableId: number, newStatus: string) => {
    setUpdatingTableId(tableId);
    try {
      await api.patch(`/admin/restaurant-tables/${tableId}/status`, { status: newStatus });
      setAllTables(prev => prev.map(t => t.id === tableId ? { ...t, status: newStatus } : t));
    } catch (err: any) {
      showAlert('Gagal', err.response?.data?.message || 'Gagal mengubah status meja');
    } finally {
      setUpdatingTableId(null);
    }
  };

  const startCountdown = () => {
    setCountdown(60);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleToggleUsePoints = async (val: boolean) => {
    if (!val) {
      setUsePoints(false);
      setPointsRedeemed(0);
      return;
    }
    if (!member) {
      showAlert('Error', 'Pilih member terlebih dahulu.');
      return;
    }
    if (!member.total_points || member.total_points <= 0) {
      showAlert('Error', 'Member tidak memiliki poin untuk digunakan.');
      return;
    }

    await sendPointOtp();
  };

  const sendPointOtp = async () => {
    if (!member) return;
    setSendingOtp(true);
    try {
      const { data } = await api.post(`/pos/members/${member.id}/send-point-otp`);
      showAlert('OTP Terkirim', data.message || 'OTP WhatsApp berhasil dikirim.');
      setOtpModalVisible(true);
      setOtpInput('');
      startCountdown();
    } catch (err: any) {
      showAlert('Gagal', err.response?.data?.message || 'Gagal mengirim OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const verifyPointOtp = async () => {
    if (!member || !otpInput.trim()) return;
    if (otpInput.length !== 6) {
      showAlert('Error', 'Kode OTP harus 6 digit.');
      return;
    }
    setVerifyingOtp(true);
    try {
      const { data } = await api.post(`/pos/members/${member.id}/verify-point-otp`, {
        otp_code: otpInput
      });
      if (data.verified) {
        setUsePoints(true);
        // Calculate maxPointsAllowed to initialize pointsRedeemed
        const maxPoints = pointConfig?.is_enabled && pointConfig?.allow_redeem
          ? Math.min(
              Number(member.total_points || 0),
              Math.floor((subtotal - totalDiscount) * ((pointConfig.max_redeem_percent || 100) / 100) / (pointConfig.redeem_rate || 1000))
            )
          : 0;
        setPointsRedeemed(maxPoints);
        setOtpModalVisible(false);
        showAlert('Sukses', 'OTP terverifikasi. Poin member berhasil diterapkan!');
      }
    } catch (err: any) {
      showAlert('Verifikasi Gagal', err.response?.data?.message || 'Kode OTP salah atau kedaluwarsa.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleFindMember = async () => {
    if (!memberPhone.trim()) return;
    try {
      const { data } = await api.post('/pos/members/find', { phone: memberPhone });
      setMember(data);
      setUsePoints(false);
      setPointsRedeemed(0);
      setMemberModalVisible(false);
      showAlert('Sukses', `Member ditemukan: ${data.name}`);
    } catch (err: any) {
      showAlert('Gagal', err.response?.data?.message || 'Member tidak ditemukan');
    }
  };

  const resetRegistrationStates = () => {
    setRegisteringMember(false);
    setRegistrationOtpSent(false);
    setNewMemberOtp('');
    setNewMemberName('');
    setNewMemberPhone('');
    if (regTimerRef.current) clearInterval(regTimerRef.current);
    setRegistrationCountdown(0);
  };

  const handleSendRegistrationOtp = async () => {
    if (!newMemberName.trim()) {
      showAlert('Gagal', 'Masukkan nama lengkap member');
      return;
    }
    if (!newMemberPhone.trim()) {
      showAlert('Gagal', 'Masukkan nomor telepon member');
      return;
    }

    setSendingRegOtp(true);
    try {
      const { data } = await api.post('/pos/members/send-registration-otp', {
        phone: newMemberPhone
      });
      showAlert('Sukses', data.message || 'Kode OTP berhasil dikirim.');
      setRegistrationOtpSent(true);
      setNewMemberOtp('');
      
      // Start Countdown Timer
      setRegistrationCountdown(60);
      if (regTimerRef.current) clearInterval(regTimerRef.current);
      regTimerRef.current = setInterval(() => {
        setRegistrationCountdown((prev) => {
          if (prev <= 1) {
            if (regTimerRef.current) clearInterval(regTimerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

    } catch (err: any) {
      console.error(err);
      showAlert('Gagal', err.response?.data?.message || 'Gagal mengirimkan kode OTP');
    } finally {
      setSendingRegOtp(false);
    }
  };

  const handleCreateMember = async () => {
    if (!newMemberName.trim()) {
      showAlert('Gagal', 'Masukkan nama lengkap member');
      return;
    }
    if (!newMemberPhone.trim()) {
      showAlert('Gagal', 'Masukkan nomor telepon member');
      return;
    }
    if (!newMemberOtp.trim()) {
      showAlert('Gagal', 'Masukkan kode OTP verifikasi');
      return;
    }
    setSavingMember(true);
    try {
      const { data } = await api.post('/pos/members', {
        name: newMemberName,
        phone: newMemberPhone,
        otp_code: newMemberOtp,
        is_active: 1
      });
      setMember(data.member);
      setUsePoints(false);
      setPointsRedeemed(0);
      showAlert('Sukses', 'Member baru berhasil didaftarkan & diterapkan!');
      
      // Reset state
      setMemberModalVisible(false);
      resetRegistrationStates();
    } catch (err: any) {
      console.error(err);
      showAlert('Gagal', err.response?.data?.message || 'Gagal mendaftarkan member baru');
    } finally {
      setSavingMember(false);
    }
  };

  const handleCreateMemberDirect = async () => {
    if (!newMemberName.trim()) {
      showAlert('Gagal', 'Masukkan nama lengkap member');
      return;
    }
    if (!newMemberPhone.trim()) {
      showAlert('Gagal', 'Masukkan nomor telepon member');
      return;
    }
    setSavingMember(true);
    try {
      const { data } = await api.post('/pos/members', {
        name: newMemberName,
        phone: newMemberPhone,
        skip_otp: true,
        is_active: 1
      });
      setMember(data.member);
      setUsePoints(false);
      setPointsRedeemed(0);
      showAlert('Sukses', 'Member baru berhasil didaftarkan & diterapkan!');
      
      // Reset state
      setMemberModalVisible(false);
      resetRegistrationStates();
    } catch (err: any) {
      console.error(err);
      showAlert('Gagal', err.response?.data?.message || 'Gagal mendaftarkan member baru');
    } finally {
      setSavingMember(false);
    }
  };

  const subtotal = cart.reduce((sum, item) => sum + (Number(item.subtotal) || 0), 0);
  const memberDiscountRate = Number(member?.discount_rate || member?.tier?.discount_rate || 0);
  const memberDiscount = Math.round(subtotal * (memberDiscountRate / 100));
  const totalDiscount = Number(discount || 0) + memberDiscount;
  const subtotalAfterDiscount = Math.max(0, subtotal - totalDiscount);

  // Store-level tax (PPN / pajak daerah)
  const txSettings = storeSettings?.settings ?? {};
  const taxEnabled = !!txSettings.tax_enabled;
  const taxRate = parseFloat(txSettings.tax_rate || 0);
  const taxType = txSettings.tax_type || 'exclusive'; // 'exclusive' | 'inclusive'
  const taxLabel = txSettings.tax_label || txSettings.receipt_tax_label || 'Pajak';
  const taxAmount = (taxEnabled && taxRate > 0 && taxType === 'exclusive')
    ? Math.round(subtotalAfterDiscount * (taxRate / 100))
    : 0;

  const maxPointsAllowed = pointConfig?.is_enabled && pointConfig?.allow_redeem && member
    ? Math.min(
        Number(member.total_points || 0),
        Math.floor((subtotalAfterDiscount + taxAmount) * ((pointConfig.max_redeem_percent || 100) / 100) / (pointConfig.redeem_rate || 1000))
      )
    : 0;
  const pointValue = usePoints ? Math.min(pointsRedeemed, maxPointsAllowed) * (pointConfig?.redeem_rate || 1000) : 0;
  const grandTotal = Math.max(0, subtotalAfterDiscount + taxAmount - pointValue);

  const parsedCashInput = parseInt(cashInput.replace(/\./g, ''), 10) || 0;
  const change = parsedCashInput - grandTotal;
  /**
   * Cetak slip nomor antrian secara otomatis untuk usaha F&B.
   * Dipanggil setelah checkout berhasil — error dicetak ke console saja
   * agar tidak memblokir flow kasir.
   *
   * @param queueNumber  Nomor antrian dari server (online) atau counter lokal (offline)
   * @param currentOrderType  Tipe pesanan aktif saat checkout terjadi
   * @param currentTableNumber  Nomor meja aktif saat checkout terjadi
   */
  const tryPrintQueueTicket = async (
    queueNumber: number,
    currentOrderType: 'dine_in' | 'takeaway' | null,
    currentTableNumber: string | null | undefined
  ) => {
    const isFnb = storeSettings?.settings?.business_type === 'fnb' || (queueNumber !== null && queueNumber !== undefined);
    if (!isFnb) return;

    // Respect the print_queue toggle from store settings
    if (storeSettings?.settings?.print_queue === false) return;

    // Default ke 'dine_in' jika tipe pesanan belum dipilih tapi checkout selesai
    const finalOrderType = currentOrderType || 'dine_in';

    const printerState = usePrinterStore.getState();
    if (!printerState.isEnabled || !printerState.selectedPrinter) return;

    try {
      await printQueueTicket(
        queueNumber,
        finalOrderType,
        currentTableNumber || null,
        storeSettings,
        printerState.paperSize
      );
    } catch (queuePrintErr: any) {
      // Gagal cetak antrian tidak boleh memblokir flow kasir
      console.warn('Gagal cetak nomor antrian:', queuePrintErr?.message);
    }
  };

  /**
   * Cetak slip nota dapur secara otomatis untuk dapur/koki.
   */
  const tryPrintKitchenSlip = async (
    order: any,
    currentOrderType: 'dine_in' | 'takeaway' | null,
    currentTableNumber: string | null | undefined
  ) => {
    const isFnb = storeSettings?.settings?.business_type === 'fnb' || (order?.queue_number !== null && order?.queue_number !== undefined);
    if (!isFnb) return;

    // Respect the print_kitchen toggle from store settings
    if (storeSettings?.settings?.print_kitchen === false) return;

    const printerState = usePrinterStore.getState();
    const hasActivePrinter = printerState.isEnabled && (
      printerState.selectedPrinter || (printerState.isKitchenEnabled && printerState.selectedKitchenPrinter)
    );
    if (!hasActivePrinter) return;

    const enrichedOrder = {
      ...order,
      order_type: currentOrderType || order.order_type || 'dine_in',
      table_number: currentTableNumber || order.table_number || null };

    try {
      await printKitchenSlip(
        enrichedOrder,
        storeSettings,
        printerState.paperSize
      );
    } catch (kitchenPrintErr: any) {
      // Gagal cetak nota dapur tidak boleh memblokir flow kasir
      console.warn('Gagal cetak nota dapur:', kitchenPrintErr?.message);
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;

    if (paymentMethod === 'cash' && parsedCashInput < grandTotal) {
      showAlert('Uang Kurang', 'Jumlah bayar tunai kurang dari total belanja.');
      return;
    }

    setPaying(true);

    const payload: any = {
      items: cart.map((item) => ({
        product_id: item.product_id,
        variant_id: item.variant_id || null,
        product_name: item.name,
        base_price: item.base_price || 0,
        quantity: item.quantity,
        unit_price: item.unit_price,
        discount_amount: 0 })),
      member_id: member?.id || null,
      tax_amount: taxAmount,
      discount_amount: totalDiscount,
      discount_type: 'nominal',
      point_value: pointValue,
      payments: [
        {
          // amount = net kas yang masuk ke laci (Harga Barang, bukan uang diserahkan pelanggan)
          // paid_amount & change_amount di transaksi menyimpan info lengkap untuk struk
          method: paymentMethod,
          amount: grandTotal },
      ],
      paid_amount: paymentMethod === 'cash' ? parsedCashInput : grandTotal,
      notes: note || null,
      branch_id: register?.branch_id,
      user_id: user?.id };

    if (storeSettings?.settings?.business_type === 'fnb') {
      payload.order_type = orderType || 'dine_in';
      if (orderType === 'dine_in' && tableNumber) {
        payload.table_number = tableNumber;
      }
      if (loadedTableOrderId) {
        payload.table_order_id = loadedTableOrderId;
      }
    }

    // Handle offline checkout
    if (isOffline) {
      try {
        const cartItemsName = cart.map((i) => i.name).join(', ');
        const offlineTx = await addToQueue(payload, grandTotal, paymentMethod, cartItemsName);

        const mockCreatedOrder = {
          invoice_no: offlineTx.offlineId,
          invoice_number: offlineTx.offlineId,
          transaction_code: offlineTx.offlineId,
          created_at: offlineTx.timestamp,
          table_number: payload.table_number,
          order_type: payload.order_type,
          items: cart.map((item) => ({
            product_name: item.name,
            quantity: item.quantity,
            unit_price: item.unit_price,
            subtotal: item.subtotal })),
          transaction_items: cart.map((item) => ({
            product_name: item.name,
            quantity: item.quantity,
            unit_price: item.unit_price,
            subtotal: item.subtotal })),
          subtotal: subtotal,
          discount_amount: totalDiscount,
          tax_amount: taxAmount,
          grand_total: grandTotal,
          total: grandTotal,
          total_amount: grandTotal,
          payment_method: paymentMethod,
          payments: payload.payments,
          pay_amount: payload.paid_amount,
          change_amount: change };

        // Snapshot FnB fields sebelum clearCart
        const snapshotOrderType = orderType;
        const snapshotTableNumber = tableNumber;
        const snapshotQueueNumber = offlineQueueCounter;

        const enrichedMockOrder = {
          ...mockCreatedOrder,
          queue_number: snapshotQueueNumber };

        const printerState = usePrinterStore.getState();
        const isPrinterActive = printerState.isEnabled && printerState.selectedPrinter && printerState.printReceiptEnabled !== false;
        if (isPrinterActive) {
          try {
            await printReceipt(enrichedMockOrder, storeSettings, printerState.paperSize);
          } catch (printErr: any) {
            console.warn('Gagal cetak otomatis offline:', printErr);
          }
          // ── Cetak nomor antrian F&B (offline counter) ──
          await tryPrintQueueTicket(snapshotQueueNumber, snapshotOrderType, snapshotTableNumber);
          // ── Cetak nota dapur F&B ──
          await tryPrintKitchenSlip(enrichedMockOrder, snapshotOrderType, snapshotTableNumber);
          showAlert(
            'Sukses Offline',
            'Transaksi disimpan secara offline! Data akan sinkron otomatis saat online.'
          );
        } else {
          // ── Cetak nomor antrian F&B (offline counter) ──
          await tryPrintQueueTicket(snapshotQueueNumber, snapshotOrderType, snapshotTableNumber);
          // ── Cetak nota dapur F&B ──
          await tryPrintKitchenSlip(enrichedMockOrder, snapshotOrderType, snapshotTableNumber);

          setSuccessOrder(enrichedMockOrder);
          setSuccessModalVisible(true);
          setWaTargetPhone(member?.phone || '');
          checkInwhatsappConnection();
          fetchCrmMembers();
        }

        // Naikkan counter antrian offline setelah checkout berhasil
        if (snapshotOrderType === 'dine_in' || snapshotOrderType === 'takeaway') {
          setOfflineQueueCounter((prev) => prev + 1);
        }

        clearCart();
        setPayModalVisible(false);
        setMobileCartVisible(false);

        // Update local stock quantities in cachedProducts
        const cachedProducts = useOfflineStore.getState().cachedProducts;
        const updatedProducts = cachedProducts.map((prod: any) => {
          const cartItem = cart.find((c) => c.product_id === prod.id);
          if (cartItem && prod.stock_quantity !== null) {
            return {
              ...prod,
              stock_quantity: Math.max(0, prod.stock_quantity - cartItem.quantity) };
          }
          return prod;
        });
        await saveProductsCache(updatedProducts);
        setProducts(filterCachedProducts(updatedProducts, searchQuery, selectedCategory));
      } catch (err: any) {
        showAlert('Gagal Offline', err.message || 'Gagal menyimpan transaksi offline.');
      } finally {
        setPaying(false);
      }
      return;
    }

    // Online checkout
    try {
      const response = await api.post('/pos/checkout', payload);
      const createdOrder = response.data?.transaction || response.data?.order || response.data;

      // Duitku / Online payment: tampilkan QR modal
      if (response.data?.is_ipaymu === true) {
        const paymentUrl = response.data.payment_url || response.data.ipaymu_url;
        setIpaymuData({
          url: paymentUrl,
          qr_string: response.data.qr_string,
          ipaymu_id: response.data.reference || response.data.ipaymu_id,
          transaction_id: createdOrder?.id,
          total: response.data.payment_amount || grandTotal,
          admin_fee: response.data.admin_fee || 0,
          is_shared: paymentMethod === 'qris_shared'
        });
        setIpaymuStatus('pending');
        setIpaymuModalVisible(true);
        setPayModalVisible(false);
        setMobileCartVisible(false);
        clearCart();
        fetchProducts();
        return;
      }

      // Snapshot FnB fields sebelum clearCart
      const snapshotOrderType = orderType;
      const snapshotTableNumber = tableNumber;
      // Nomor antrian dari server (hanya ada jika F&B mode)
      const serverQueueNumber: number | null = createdOrder?.queue_number ?? null;

      // Handle printer automatic/manual or success screen
      const printerState = usePrinterStore.getState();
      const isPrinterActive = printerState.isEnabled && printerState.selectedPrinter && printerState.printReceiptEnabled !== false;
      if (isPrinterActive) {
        if (createdOrder) {
          try {
            await printReceipt(createdOrder, storeSettings, printerState.paperSize);
          } catch (printErr: any) {
            console.warn('Gagal cetak otomatis:', printErr);
          }
        }
        // Cetak antrian & nota dapur F&B
        if (serverQueueNumber) {
          await tryPrintQueueTicket(serverQueueNumber, snapshotOrderType, snapshotTableNumber);
        }
        if (createdOrder) {
          await tryPrintKitchenSlip(createdOrder, snapshotOrderType, snapshotTableNumber);
        }
        showAlert('Sukses', 'Transaksi berhasil disimpan!');
      } else {
        // Cetak antrian & nota dapur F&B jika printer tersedia (fallback)
        if (serverQueueNumber) {
          await tryPrintQueueTicket(serverQueueNumber, snapshotOrderType, snapshotTableNumber);
        }
        if (createdOrder) {
          await tryPrintKitchenSlip(createdOrder, snapshotOrderType, snapshotTableNumber);
        }

        setSuccessOrder(createdOrder);
        setSuccessModalVisible(true);
        setWaTargetPhone(member?.phone || '');
        checkInwhatsappConnection();
        fetchCrmMembers();
      }

      clearCart();
      setPayModalVisible(false);
      setMobileCartVisible(false);
      fetchProducts();
    } catch (err: any) {
      showAlert(
        'Gagal',
        err.response?.data?.message || 'Transaksi gagal disimpan. Silakan periksa koneksi internet Anda.'
      );
    } finally {
      setPaying(false);
    }
  };

  const handleCheckIpaymuStatus = async () => {
    if (!ipaymuData?.transaction_id) return;
    setIpaymuChecking(true);
    try {
      const { data } = await api.get(`/pos/ipaymu/check-status/${ipaymuData.transaction_id}`);
      if (data.status === 'paid') {
        setIpaymuStatus('paid');
        
        // Print receipt if enabled
        const printerState = usePrinterStore.getState();
        const isPrinterActive = printerState.isEnabled && printerState.selectedPrinter && printerState.printReceiptEnabled !== false;
        if (isPrinterActive) {
          if (data.transaction) {
            try {
              await printReceipt(data.transaction, storeSettings, printerState.paperSize);
            } catch (printErr) {
              console.warn('Gagal cetak struk pembayaran online:', printErr);
            }
          }
          showAlert('Sukses', 'Pembayaran dikonfirmasi! Transaksi selesai.');
          fetchProducts();
          fetchOrders();
          setTimeout(() => {
            setIpaymuModalVisible(false);
            setIpaymuData(null);
          }, 1500);
        } else {
          fetchProducts();
          fetchOrders();
          setIpaymuModalVisible(false);
          setIpaymuData(null);

          setSuccessOrder(data.transaction);
          setSuccessModalVisible(true);
          setWaTargetPhone(member?.phone || '');
          checkInwhatsappConnection();
          fetchCrmMembers();
        }
      } else {
        showAlert('Info', 'Pembayaran belum diterima. Silakan coba lagi.');
      }
    } catch (err) {
      showAlert('Error', ipaymuData?.is_shared ? 'Gagal cek status pembayaran QRIS.' : 'Gagal cek status pembayaran Duitku.');
    } finally {
      setIpaymuChecking(false);
    }
  };

  const checkIpaymuStatusSilently = async () => {
    if (!ipaymuData?.transaction_id || ipaymuStatus === 'paid') return;
    try {
      const { data } = await api.get(`/pos/ipaymu/check-status/${ipaymuData.transaction_id}`);
      if (data.status === 'paid') {
        setIpaymuStatus('paid');
        
        // Print receipt if enabled
        const printerState = usePrinterStore.getState();
        const isPrinterActive = printerState.isEnabled && printerState.selectedPrinter && printerState.printReceiptEnabled !== false;
        if (isPrinterActive) {
          if (data.transaction) {
            try {
              await printReceipt(data.transaction, storeSettings, printerState.paperSize);
            } catch (printErr) {
              console.warn('Gagal cetak struk pembayaran online:', printErr);
            }
          }
          showAlert('Sukses', 'Pembayaran dikonfirmasi! Transaksi selesai.');
          fetchProducts();
          fetchOrders();
          setTimeout(() => {
            setIpaymuModalVisible(false);
            setIpaymuData(null);
          }, 1500);
        } else {
          fetchProducts();
          fetchOrders();
          setIpaymuModalVisible(false);
          setIpaymuData(null);

          setSuccessOrder(data.transaction);
          setSuccessModalVisible(true);
          setWaTargetPhone(member?.phone || '');
          checkInwhatsappConnection();
          fetchCrmMembers();
        }
      }
    } catch (err) {
      console.log('Silent check status error:', err);
    }
  };

  useEffect(() => {
    let intervalId: any = null;
    if (ipaymuModalVisible && ipaymuData?.transaction_id && ipaymuStatus !== 'paid') {
      intervalId = setInterval(() => {
        checkIpaymuStatusSilently();
      }, 3000);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [ipaymuModalVisible, ipaymuData, ipaymuStatus]);

  const fetchPpobCategories = async () => {
    try {
      const { data } = await api.get('/pos/ppob/categories');
      setPpobCategories(Array.isArray(data) ? data : []);
      if (Array.isArray(data) && data.length > 0) {
        setSelectedPpobCategory(data[0].id);
        fetchPpobProducts('', data[0].id);
      }
    } catch (err) {
      console.warn('Gagal fetch ppob categories:', err);
    }
  };

  const fetchPpobProducts = async (search = '', categoryId = selectedPpobCategory) => {
    setLoadingPpobProducts(true);
    try {
      const params: any = {};
      if (search) params.search = search;
      if (categoryId) params.category_id = categoryId;
      const { data } = await api.get('/pos/ppob/products', { params });
      setPpobProducts(Array.isArray(data) ? data : (data?.data || []));
    } catch (err) {
      console.warn('Gagal fetch ppob products:', err);
    } finally {
      setLoadingPpobProducts(false);
    }
  };

  const handlePpobCheckout = async () => {
    if (!selectedPpobProduct || checkingOutPpob) return;
    const price = selectedPpobProduct.final_price || (Number(selectedPpobProduct.base_price) + Number(selectedPpobProduct.admin_fee));
    const parsedCash = parseInt(ppobCashInput.replace(/\./g, ''), 10) || 0;

    if (!ppobCashInput || parsedCash < price) {
      showAlert('Uang Kurang', 'Uang diterima belum diisi atau kurang.');
      return;
    }

    setCheckingOutPpob(true);
    try {
      const payload = {
        ppob_product_id: selectedPpobProduct.id,
        customer_no: ppobZoneId ? `${ppobCustomerNo}${ppobZoneId}` : ppobCustomerNo,
        payment_method: 'cash',
        cash_amount: parsedCash,
        branch_id: register?.branch_id,
        notes: `Transaksi PPOB: ${selectedPpobProduct.name} ke ${ppobZoneId ? `${ppobCustomerNo}(${ppobZoneId})` : ppobCustomerNo}${ppobNickname ? ` (${ppobNickname})` : ''}`
      };
      const { data } = await api.post('/pos/ppob/checkout', payload);
      if (data && data.ppob_balance !== undefined) {
        updateUser({
          tenant: {
            ...user?.tenant,
            ppob_balance: data.ppob_balance
          }
        });
      }
      showAlert('Sukses', 'Pembayaran PPOB berhasil!');
      setPpobPayModalVisible(false);
      setSelectedPpobProduct(null);
      setPpobCustomerNo('');
      setPpobZoneId('');
      setSelectedPpobBrand(null);
      setPpobNickname(null);
      setPpobCashInput('');
    } catch (err: any) {
      console.error(err);
      showAlert('Gagal', err.response?.data?.message || 'Transaksi PPOB gagal.');
    } finally {
      setCheckingOutPpob(false);
    }
  };

  const handleCheckGameId = async () => {
    if (!ppobCustomerNo.trim()) {
      showAlert('Perhatian', 'Masukkan Player ID terlebih dahulu.');
      return;
    }
    setVerifyingGameId(true);
    setPpobNickname(null);
    try {
      const { data } = await api.post('/pos/ppob/check-game-id', {
        game_code: selectedPpobBrand,
        user_id: ppobCustomerNo,
        zone_id: ppobZoneId || undefined
      });
      if (data && data.nickname) {
        setPpobNickname(data.nickname);
        showAlert('Sukses', `ID Valid: ${data.nickname}`);
      } else {
        showAlert('Error', 'Nickname tidak ditemukan.');
      }
    } catch (err: any) {
      console.error(err);
      showAlert('Gagal', err.response?.data?.message || 'Gagal memeriksa ID Game. Pastikan ID dan Server benar.');
    } finally {
      setVerifyingGameId(false);
    }
  };

  const fetchPpobHistory = async (search = '') => {
    setLoadingPpobHistory(true);
    try {
      const { data } = await api.get('/pos/ppob/transactions', {
        params: {
          search,
          per_page: 50
        }
      });
      setPpobHistory(data.data || []);
    } catch (err) {
      console.warn('Gagal mengambil riwayat PPOB:', err);
    } finally {
      setLoadingPpobHistory(false);
    }
  };

  const getCategoryFormConfig = (catName: string) => {
    const name = catName?.toLowerCase() || '';
    if (name.includes('pulsa')) {
      return {
        label: 'NOMOR HP PENERIMA PULSA',
        placeholder: 'Contoh: 081234567890',
        helpText: 'Masukkan nomor HP tujuan secara teliti.'
      };
    } else if (name.includes('data') || name.includes('internet')) {
      return {
        label: 'NOMOR HP PAKET DATA',
        placeholder: 'Contoh: 081234567890',
        helpText: 'Masukkan nomor HP yang ingin diisi paket data.'
      };
    } else if (name.includes('pln') || name.includes('listrik') || name.includes('token')) {
      return {
        label: 'NOMOR METER / ID PELANGGAN (PLN)',
        placeholder: 'Contoh: 14032984729',
        helpText: 'Masukkan 11 atau 12 digit nomor meter listrik Anda.'
      };
    } else if (name.includes('money') || name.includes('wallet') || name.includes('e-money')) {
      return {
        label: 'NOMOR HP AKUN E-WALLET',
        placeholder: 'Contoh: 081234567890 (Gopay/OVO/DANA)',
        helpText: 'Masukkan nomor HP terdaftar pada akun e-wallet.'
      };
    } else if (name.includes('game')) {
      return {
        label: 'USER ID / PLAYER ID',
        placeholder: 'Contoh: 12345678 (Zone ID: 1234)',
        helpText: 'Masukkan ID Player dan Zone ID (jika ada).'
      };
    } else {
      return {
        label: 'ID PELANGGAN / NOMOR HP',
        placeholder: 'Masukkan nomor HP atau ID Pelanggan...',
        helpText: 'Masukkan ID Pelanggan atau nomor HP tujuan layanan.'
      };
    }
  };

  const getCategoryBySlugOrName = (slugOrName: string) => {
    const match = ppobCategories.find(c => 
      c.slug === slugOrName || 
      c.name.toLowerCase().includes(slugOrName.toLowerCase())
    );
    return match ? match.id : null;
  };

  const fetchOrders = async (search = '') => {
    setOrdersLoading(true);
    try {
      const params: any = search ? { search } : {};
      const { data } = await api.get('/pos/orders', { params });

      const offlineQueue = useOfflineStore.getState().offlineQueue;
      const formattedOffline = offlineQueue.map((tx) => ({
        id: tx.offlineId,
        invoice_no: tx.offlineId,
        created_at: tx.timestamp,
        payment_method: tx.paymentMethod,
        grand_total: tx.totalAmount,
        items: tx.payload.items.map((it: any) => ({
          product_name: it.product_name || 'Produk Offline',
          quantity: it.quantity,
          unit_price: it.unit_price,
          subtotal: it.unit_price * it.quantity })),
        payments: tx.payload.payments,
        isOfflinePending: true,
        status: tx.status,
        errorMessage: tx.errorMessage }));

      const onlineList = Array.isArray(data) ? data : [];
      setOrders([...formattedOffline, ...onlineList]);
    } catch (err: any) {
      console.warn('Gagal fetch orders:', err?.response?.status);
      const offlineQueue = useOfflineStore.getState().offlineQueue;
      const formattedOffline = offlineQueue.map((tx) => ({
        id: tx.offlineId,
        invoice_no: tx.offlineId,
        created_at: tx.timestamp,
        payment_method: tx.paymentMethod,
        grand_total: tx.totalAmount,
        items: tx.payload.items.map((it: any) => ({
          product_name: it.product_name || 'Produk Offline',
          quantity: it.quantity,
          unit_price: it.unit_price,
          subtotal: it.unit_price * it.quantity })),
        payments: tx.payload.payments,
        isOfflinePending: true,
        status: tx.status,
        errorMessage: tx.errorMessage }));
      setOrders(formattedOffline);
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleCloseRegister = async () => {
    setClosing(true);
    try {
      const parsedActual = parseInt(actualCash.replace(/\./g, ''), 10) || 0;
      await api.post('/pos/register/close', {
        actual_cash: parsedActual,
        closing_notes: 'Shift selesai dari mobile',
        branch_id: register?.branch_id });
      await clearRegister();
      setCloseModalVisible(false);
      router.replace('/(pos)/register-check');
    } catch {
      await clearRegister();
      setCloseModalVisible(false);
      router.replace('/(pos)/register-check');
    } finally {
      setClosing(false);
    }
  };

  const formatCurrency = (val: number | string) => {
    const num = Math.round(Number(val || 0));
    const isNegative = num < 0;
    const absNum = Math.abs(num);
    const formatted = String(absNum).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return isNegative ? `-Rp ${formatted}` : `Rp ${formatted}`;
  };

  // Quick cash buttons helper
  const handleQuickCash = useCallback((amt: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setCashInput(String(amt).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
  }, []);

  // Buka modal pembayaran & reset input kas agar kembalian selalu fresh
  const openPayModal = useCallback(() => {
    setCashInput('');
    setPayModalVisible(true);
  }, []);

  const handleNumpadPress = useCallback((val: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setCashInput(prev => {
      let currentRaw = prev.replace(/\D/g, '');
      if (val === 'C') {
        currentRaw = '';
      } else if (val === 'DEL') {
        currentRaw = currentRaw.slice(0, -1);
      } else {
        if (currentRaw === '0') currentRaw = '';
        currentRaw += val;
      }
      if (currentRaw.length > 9) return prev; // limit 9 digits
      if (!currentRaw) return '';
      return String(currentRaw).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    });
  }, []);

  if (!storeSettings) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#FDFCFB' }}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FDFCFB' }}>
          <StatusBar style="dark" />
          <ActivityIndicator size="large" color="#f06209" />
          <Text style={{ marginTop: 12, fontSize: 13, color: '#8A7A71', fontWeight: '600' }}>Menyiapkan Kasir...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const renderModalsAndOverlays = () => {
    return (
      <>
            <Modal visible={mobileCartVisible} animationType="slide" transparent>
              <View style={styles.mobileModalOverlay}>
                <View style={styles.mobileCartSheet}>
                  <View style={styles.modalHeader}>
                    <Text style={styles.sheetTitle}>Detail Pesanan</Text>
                    <TouchableOpacity onPress={() => setMobileCartVisible(false)} style={styles.modalCloseBtn}>
                      <MaterialCommunityIcons name="close" size={24} color="#5C4A41" />
                    </TouchableOpacity>
                  </View>
      
                  <ScrollView style={{ flex: 1, padding: 20 }}>
                    {cart.map((item) => (
                      <View key={item.key} style={styles.cartItemRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cartItemName}>{item.name}</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                            <Text style={[styles.cartItemPrice, { marginTop: 0 }]}>{formatCurrency(item.unit_price)} / {item.unit || 'pcs'}</Text>
                            {!!(item.wholesale_price && item.quantity >= item.wholesale_min_qty) && (
                              <View style={{ backgroundColor: '#E6F7FF', borderColor: '#91D5FF', borderWidth: 1, borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 }}>
                                <Text style={{ fontSize: 9, color: '#1890FF', fontWeight: 'bold' }}>Grosir</Text>
                              </View>
                            )}
                          </View>
                        </View>
                        <View style={styles.qtyControls}>
                          <TouchableOpacity onPress={() => updateQty(item.key, item.quantity - 1)} style={styles.qtyBtn}>
                            <MaterialCommunityIcons name="minus" size={16} color={themePrimary} />
                          </TouchableOpacity>
                          <Text style={styles.qtyText}>{item.quantity} {item.unit || 'pcs'}</Text>
                          <TouchableOpacity onPress={() => updateQty(item.key, item.quantity + 1)} style={styles.qtyBtn}>
                            <MaterialCommunityIcons name="plus" size={16} color={themePrimary} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
      
                    {/* FnB Order Type and Table Selection */}
                    {storeSettings?.settings?.business_type === 'fnb' && (
                      <View style={[styles.fnbBox, { marginTop: 12 }]}>
                        <Text style={styles.sectionLabel}>TIPE PESANAN</Text>
                        <View style={styles.fnbTypeRow}>
                          <TouchableOpacity
                            onPress={() => setOrderType('dine_in')}
                            style={[styles.fnbTypeBtn, orderType === 'dine_in' && styles.fnbTypeBtnActive]}
                          >
                            <Text style={[styles.fnbTypeText, orderType === 'dine_in' && styles.fnbTypeTextActive]}>Dine In</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              setOrderType('takeaway');
                              setTableNumber('');
                            }}
                            style={[styles.fnbTypeBtn, orderType === 'takeaway' && styles.fnbTypeBtnActive]}
                          >
                            <Text style={[styles.fnbTypeText, orderType === 'takeaway' && styles.fnbTypeTextActive]}>Takeaway</Text>
                          </TouchableOpacity>
                        </View>
                        {orderType === 'dine_in' && (
                          <View style={{ marginTop: 8 }}>
                            <Text style={styles.inputLabelSmall}>NOMOR MEJA</Text>
                            <TouchableOpacity
                              onPress={() => setTableModalVisible(true)}
                              style={{
                                height: 40,
                                borderWidth: 1.2,
                                borderColor: tableNumber ? BRAND : '#F4EAE1',
                                borderRadius: 8,
                                paddingHorizontal: 12,
                                backgroundColor: tableNumber ? '#FDF6F0' : '#FFF',
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between' }}
                              activeOpacity={0.7}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <MaterialCommunityIcons 
                                  name="table-chair" 
                                  size={18} 
                                  color={tableNumber ? BRAND : '#A39081'} 
                                />
                                <Text style={{ 
                                  fontSize: 13, 
                                  fontWeight: '700', 
                                  color: tableNumber ? '#2A1C15' : '#A39081' 
                                }}>
                                  {tableNumber ? `Meja ${tableNumber}` : 'Pilih Nomor Meja'}
                                </Text>
                              </View>
                              {tableNumber ? (
                                <TouchableOpacity 
                                  onPress={(e) => { e.stopPropagation(); setTableNumber(''); }}
                                  style={{ padding: 4 }}
                                >
                                  <MaterialCommunityIcons name="close-circle" size={16} color="#A39081" />
                                </TouchableOpacity>
                              ) : (
                                <MaterialCommunityIcons name="chevron-down" size={18} color="#A39081" />
                              )}
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    )}
      
                    <View style={[styles.memberBox, { marginTop: 12 }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={styles.sectionLabel}>MEMBER</Text>
                        <TouchableOpacity onPress={() => setMemberModalVisible(true)}>
                          <Text style={styles.linkText}>{member ? 'Ganti Member' : 'Cari Member'}</Text>
                        </TouchableOpacity>
                      </View>
                      {member && (
                        <View style={{ marginTop: 8 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <View style={styles.memberTag}>
                              <MaterialCommunityIcons name="account-star" size={16} color={BRAND} />
                              <Text style={styles.memberTagName}>{member.name} ({Math.round(Number(member.total_points || 0)).toLocaleString('id-ID')} Poin)</Text>
                            </View>
                            {pointConfig?.is_enabled && pointConfig?.allow_redeem && Number(member.total_points || 0) > 0 && (
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={{ fontSize: 11, fontWeight: '700', color: '#5C4A41' }}>Gunakan Poin</Text>
                                <Switch
                                  value={usePoints}
                                  onValueChange={(val) => handleToggleUsePoints(val)}
                                  trackColor={{ false: '#E6D8CE', true: BRAND }}
                                  thumbColor={usePoints ? '#fff' : '#f4f3f4'}
                                />
                              </View>
                            )}
                          </View>
      
                          {usePoints && maxPointsAllowed > 0 && (
                            <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F9F6F4', padding: 8, borderRadius: 8 }}>
                              <Text style={{ fontSize: 11, color: '#8C7A6F', fontWeight: '500' }}>Tukarkan Poin:</Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <TouchableOpacity
                                  onPress={() => setPointsRedeemed(Math.max(1, pointsRedeemed - 1))}
                                  style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#E6D8CE', justifyContent: 'center', alignItems: 'center' }}
                                >
                                  <MaterialCommunityIcons name="minus" size={16} color="#5C4A41" />
                                </TouchableOpacity>
                                <TextInput
                                  keyboardType="numeric"
                                  value={String(pointsRedeemed)}
                                  onChangeText={(val) => {
                                    const num = parseInt(val.replace(/[^0-9]/g, ''), 10) || 0;
                                    setPointsRedeemed(Math.min(maxPointsAllowed, num));
                                  }}
                                  style={{ width: 60, height: 28, borderWidth: 1, borderColor: '#D4C3B3', borderRadius: 4, textAlign: 'center', fontSize: 12, backgroundColor: '#fff', color: '#5C4A41', padding: 0 }}
                                />
                                <TouchableOpacity
                                  onPress={() => setPointsRedeemed(Math.min(maxPointsAllowed, pointsRedeemed + 1))}
                                  style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#E6D8CE', justifyContent: 'center', alignItems: 'center' }}
                                >
                                  <MaterialCommunityIcons name="plus" size={16} color="#5C4A41" />
                                </TouchableOpacity>
                              </View>
                              <Text style={{ fontSize: 11, color: BRAND, fontWeight: '700' }}>
                                -{formatCurrency(Math.min(pointsRedeemed, maxPointsAllowed) * (pointConfig?.redeem_rate || 1000))}
                              </Text>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
      
                    <View style={[styles.summaryBox, { marginTop: 16, borderTopWidth: 0, paddingHorizontal: 0 }]}>
                      <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Subtotal</Text>
                        <Text style={styles.summaryValue}>{formatCurrency(subtotal)}</Text>
                      </View>
                      {totalDiscount > 0 && (
                        <View style={styles.summaryRow}>
                          <Text style={[styles.summaryLabel, { color: '#EF4444' }]}>Diskon</Text>
                          <Text style={[styles.summaryValue, { color: '#EF4444' }]}>-{formatCurrency(totalDiscount)}</Text>
                        </View>
                      )}
                      {taxAmount > 0 && (
                        <View style={styles.summaryRow}>
                          <Text style={styles.summaryLabel}>{taxLabel} ({taxRate}%)</Text>
                          <Text style={styles.summaryValue}>+{formatCurrency(taxAmount)}</Text>
                        </View>
                      )}
                      {pointValue > 0 && (
                        <View style={styles.summaryRow}>
                          <Text style={[styles.summaryLabel, { color: BRAND }]}>Poin Ditukar</Text>
                          <Text style={[styles.summaryValue, { color: BRAND }]}>-{formatCurrency(pointValue)}</Text>
                        </View>
                      )}
                      <View style={styles.divider} />
                      <View style={styles.summaryRow}>
                        <Text style={styles.grandTotalLabel}>TOTAL AKHIR</Text>
                        <Text style={styles.grandTotalValue}>{formatCurrency(grandTotal)}</Text>
                      </View>
      
                      <TouchableOpacity
                        onPress={openPayModal}
                        style={[styles.payBtn, { marginTop: 16 }, getThemeBtnStyle(true)]}
                        activeOpacity={0.85}
                      >
                        <MaterialCommunityIcons name="credit-card-outline" size={20} color={getThemeBtnTextStyle(true).color} />
                        <Text style={[styles.payBtnText, getThemeBtnTextStyle(true)]}>Bayar Sekarang ({formatCurrency(grandTotal)})</Text>
                      </TouchableOpacity>
                    </View>
                  </ScrollView>
                </View>
              </View>
            </Modal>
      
            {/* ── MODAL PEMBAYARAN ONLINE (DUITKU) ── */}
            <Modal visible={ipaymuModalVisible} animationType="slide" transparent>
              <View style={styles.modalOverlay}>
                <View style={[styles.modalSheet, { maxHeight: '90%', paddingBottom: 24 }]}>
                  <View style={styles.modalHandle} />
                  <Text style={[styles.modalTitle, { textAlign: 'center', marginBottom: 16 }]}>
                    {ipaymuData?.is_shared ? 'QRIS Terpusat (InKasir)' : 'QRIS / Online via Duitku'}
                  </Text>
      
                  {ipaymuStatus === 'paid' ? (
                    <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                      <MaterialCommunityIcons name="check-circle" size={80} color="#10B981" />
                      <Text style={{ fontSize: 20, fontWeight: '700', color: '#065F46', marginTop: 16 }}>
                        Pembayaran Berhasil!
                      </Text>
                      <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 6, textAlign: 'center' }}>
                        {ipaymuData?.is_shared ? 'Transaksi telah sukses terverifikasi' : 'Transaksi telah dikonfirmasi oleh Duitku'}
                      </Text>
                    </View>
                  ) : (
                    <ScrollView contentContainerStyle={{ alignItems: 'center' }} showsVerticalScrollIndicator={false}>
                      {/* Total */}
                      <View style={{
                        backgroundColor: '#10B981',
                        borderRadius: 12,
                        paddingVertical: 14,
                        paddingHorizontal: 28,
                        marginBottom: 20,
                        width: '100%',
                        alignItems: 'center'
                      }}>
                        <Text style={{ fontSize: 11, color: '#E0F2FE', fontWeight: '600' }}>TOTAL PEMBAYARAN</Text>
                        <Text style={{ fontSize: 28, color: '#FFF', fontWeight: '800', marginTop: 4 }}>
                          {formatCurrency(ipaymuData?.total || 0)}
                        </Text>
                        {ipaymuData?.admin_fee > 0 && (
                          <Text style={{ fontSize: 10, color: '#E0F2FE', fontWeight: '500', marginTop: 4, opacity: 0.9 }}>
                            (Termasuk biaya admin {formatCurrency(ipaymuData.admin_fee)})
                          </Text>
                        )}
                      </View>
      
                      {ipaymuData?.ipaymu_id && (
                        <View style={{ marginBottom: 16, alignItems: 'center', backgroundColor: '#F3F4F6', borderRadius: 8, paddingVertical: 6, paddingHorizontal: 12, borderWidth: 1, borderColor: '#E5E7EB' }}>
                          <Text style={{ fontSize: 11, color: '#4B5563', fontWeight: '600' }}>
                            {ipaymuData.is_shared ? 'No. Referensi Xendit:' : 'No. Referensi Tripay/Duitku:'}
                          </Text>
                          <Text style={{ fontSize: 14, color: '#111827', fontWeight: '800', fontFamily: 'monospace', marginTop: 2 }}>{ipaymuData.ipaymu_id}</Text>
                        </View>
                      )}
      
                      {/* QR Code */}
                      {ipaymuData?.qr_string ? (
                        <View style={{ alignItems: 'center', marginBottom: 16 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10, justifyContent: 'center' }}>
                            <MaterialCommunityIcons name="qrcode-scan" size={16} color="#10B981" />
                            <Text style={{ fontSize: 13, color: '#10B981', fontWeight: '700', textAlign: 'center' }}>
                              SCAN QRIS DI BAWAH UNTUK MEMBAYAR
                            </Text>
                          </View>
                          <View style={{
                            borderWidth: 4,
                            borderColor: '#10B981',
                            borderRadius: 16,
                            padding: 10,
                            backgroundColor: '#FFF' }}>
                            <Image
                              source={{
                                uri: ipaymuData.qr_string.startsWith('http')
                                  ? ipaymuData.qr_string
                                  : `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(ipaymuData.qr_string)}&format=png&ecc=M`
                              }}
                              style={{ width: 220, height: 220, borderRadius: 8 }}
                            />
                          </View>
                          <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 10, textAlign: 'center', paddingHorizontal: 20 }}>
                            Mendukung GoPay, OVO, Dana, LinkAja, BCA, Mandiri, & m-banking lainnya
                          </Text>
                        </View>
                      ) : ipaymuData?.url ? (
                        <View style={{ alignItems: 'center', marginBottom: 16, width: '100%' }}>
                          {ipaymuData.is_shared ? (
                            <View style={{
                              width: '100%',
                              height: 380,
                              borderWidth: 1,
                              borderColor: '#E5E7EB',
                              borderRadius: 12,
                              overflow: 'hidden',
                              backgroundColor: '#FFF'
                            }}>
                              <WebView
                                source={{ uri: ipaymuData.url }}
                                style={{ flex: 1 }}
                                scalesPageToFit={true}
                                javaScriptEnabled={true}
                                domStorageEnabled={true}
                              />
                            </View>
                          ) : (
                            <>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10, justifyContent: 'center' }}>
                                <MaterialCommunityIcons name="cellphone-nfc" size={16} color="#B45309" />
                                <Text style={{ fontSize: 13, color: '#B45309', fontWeight: '700', textAlign: 'center' }}>
                                  Scan QR untuk membuka halaman pembayaran
                                </Text>
                              </View>
                              <View style={{
                                borderWidth: 3,
                                borderColor: '#FCD34D',
                                borderRadius: 16,
                                padding: 10,
                                backgroundColor: '#FFF' }}>
                                <Image
                                  source={{ uri: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(ipaymuData.url)}&format=png&ecc=M` }}
                                  style={{ width: 180, height: 180, borderRadius: 8 }}
                                />
                              </View>
                              <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 10, textAlign: 'center' }}>
                                Buka link pembayaran di HP pelanggan untuk membayar
                              </Text>
                            </>
                          )}

                          <TouchableOpacity
                            onPress={() => Linking.openURL(ipaymuData.url)}
                            style={{
                              marginTop: 14,
                              backgroundColor: '#2563EB',
                              paddingVertical: 10,
                              paddingHorizontal: 20,
                              borderRadius: 8,
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 8,
                              shadowColor: '#000',
                              shadowOffset: { width: 0, height: 2 },
                              shadowOpacity: 0.1,
                              shadowRadius: 4,
                              elevation: 2,
                              width: '80%',
                            }}
                          >
                            <MaterialCommunityIcons name="open-in-new" size={16} color="#FFF" />
                            <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>
                              Buka Halaman Pembayaran
                            </Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={{
                          padding: 16,
                          backgroundColor: '#FEF3C7',
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: '#FCD34D',
                          marginBottom: 16 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
                            <MaterialCommunityIcons name="alert-circle" size={16} color="#B45309" />
                            <Text style={{ fontSize: 13, color: '#B45309', textAlign: 'center', flex: 1 }}>
                              QR Code tidak tersedia. Silakan gunakan tombol cek status atau hubungi admin.
                            </Text>
                          </View>
                        </View>
                      )}
      
                      {/* Status Indicator */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 20, marginTop: 10 }}>
                        <ActivityIndicator size="small" color="#D97706" />
                        <Text style={{ fontSize: 12, color: '#B45309', fontWeight: '600' }}>
                          {ipaymuData?.is_shared ? 'Menunggu konfirmasi pembayaran QRIS...' : 'Menunggu konfirmasi pembayaran dari Duitku...'}
                        </Text>
                      </View>
      
                      {/* Actions */}
                      <View style={{ flexDirection: 'row', width: '100%', gap: 10 }}>
                        <TouchableOpacity
                          onPress={() => {
                            if ((ipaymuStatus as string) !== 'paid') {
                              setIpaymuModalVisible(false);
                            }
                          }}
                          style={[styles.modalActionBtn, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', flex: 1 }]}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.modalActionText, { color: '#5C4A41' }]}>Tutup</Text>
                        </TouchableOpacity>
      
                        <TouchableOpacity
                          onPress={handleCheckIpaymuStatus}
                          disabled={ipaymuChecking}
                          style={[styles.modalActionBtn, { backgroundColor: '#D97706', flex: 2 }]}
                          activeOpacity={0.8}
                        >
                          {ipaymuChecking ? (
                            <ActivityIndicator size="small" color="#FFF" />
                          ) : (
                            <Text style={styles.modalActionText}>Cek Status Pembayaran</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    </ScrollView>
                  )}
                </View>
              </View>
            </Modal>
      
            {/* ── MODAL PEMBAYARAN (CHECKOUT) ── */}
            <Modal visible={payModalVisible} animationType="slide" transparent>
              <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}>
                <KeyboardAvoidingView
                  behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                  style={{ flex: 1 }}
                >
                  {/* Full-screen bottom sheet */}
                  <View style={styles.payFullSheet}>
                    {/* Header */}
                    <View style={styles.payHeader}>
                      <Text style={styles.payHeaderTitle}>Selesaikan Pembayaran</Text>
                      <TouchableOpacity onPress={() => setPayModalVisible(false)} style={styles.payHeaderClose}>
                        <MaterialCommunityIcons name="close" size={22} color="#5C4A41" />
                      </TouchableOpacity>
                    </View>
      
                    {/* Grand Total */}
                    <View style={styles.payTotalBox}>
                      <Text style={styles.payTotalLabel}>TOTAL PEMBAYARAN</Text>
                      <Text style={styles.payTotalValue}>{formatCurrency(grandTotal)}</Text>
                    </View>
      
                    {/* Payment method selector */}
                    <View style={styles.payMethodRow}>
                      {[
                        { key: 'cash', label: 'Tunai', icon: 'cash', active: true },
                        { key: 'qris', label: 'QRIS', icon: 'qrcode', active: storeSettings?.settings?.payment_qris_manual_active },
                        { key: 'bank_transfer', label: 'Transfer', icon: 'bank', active: storeSettings?.settings?.payment_bank_active },
                        { key: 'qris_ipaymu', label: 'QRIS Duitku', icon: 'qrcode-scan', active: storeSettings?.settings?.payment_ipaymu_active },
                        { key: 'qris_shared', label: 'QRIS Terpusat', icon: 'qrcode-scan', active: storeSettings?.qris_status === 'approved' && storeSettings?.has_shared_qris && storeSettings?.settings?.payment_qris_shared_active },
                        { key: 'kasbon', label: 'Kasbon', icon: 'account-clock', active: true },
                      ].filter(m => m.active || m.key === 'cash').map((m) => {
                        const isActive = paymentMethod === m.key;
                        return (
                          <TouchableOpacity
                            key={m.key}
                            onPress={() => {
                              if (m.key === 'kasbon') {
                                if (!hasKasbon) {
                                  showAlert(
                                    'Fitur Terkunci',
                                    'Fitur Kasbon (Piutang Customer) memerlukan lisensi paket aktif yang mendukung modul ini. Silakan hubungi Admin atau upgrade paket Anda.'
                                  );
                                  return;
                                }
                                if (!member) {
                                  showAlert(
                                    'Pilih Member',
                                    'Metode pembayaran Kasbon hanya dapat digunakan jika member terpilih.'
                                  );
                                  return;
                                }
                              }
                              setPaymentMethod(m.key as any);
                            }}
                            style={[styles.payMethodBtn, isActive && styles.payMethodBtnActive]}
                            activeOpacity={0.8}
                          >
                            <MaterialCommunityIcons name={m.icon as any} size={22} color={isActive ? '#fff' : '#A39081'} />
                            <Text style={[styles.payMethodBtnText, isActive && styles.payMethodBtnTextActive]} numberOfLines={1}>{m.label}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
      
                    {/* Cash input layout */}
                    {paymentMethod === 'cash' && (
                      <View style={{ flex: 1 }}>
                        {/* Cash display */}
                        <View style={styles.payCashDisplay}>
                          <Text style={styles.payCashLabel}>UANG DITERIMA</Text>
                          <View style={styles.payCashRow}>
                            <Text style={styles.payCashPrefix}>Rp</Text>
                            <Text style={[styles.payCashAmount, { color: cashInput ? '#2A1C15' : '#CDBEB3' }]}>
                              {cashInput ? Number(cashInput.replace(/\D/g, '')).toLocaleString('id-ID') : '0'}
                            </Text>
                          </View>
                        </View>
      
                        {/* Quick amount chips */}
                        <View style={styles.payQuickRow}>
                          {[{ label: 'Pas', value: grandTotal }, { label: '20rb', value: 20000 }, { label: '50rb', value: 50000 }, { label: '100rb', value: 100000 }].map((q) => (
                            <TouchableOpacity key={q.label} onPress={() => handleQuickCash(q.value)} delayPressIn={0} style={styles.payQuickBtn} activeOpacity={0.75}>
                              <Text style={styles.payQuickBtnText}>{q.label}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
      
                        {/* Kembalian — muncul segera saat ada input (tampil perubahan real-time) */}
                        {parsedCashInput > 0 && (
                          <View style={[styles.payChangeBox, change < 0 && { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' }]}>
                            <Text style={[styles.payChangeLabel, change < 0 && { color: '#991B1B' }]}>
                              {change < 0 ? 'KURANG' : 'KEMBALIAN'}
                            </Text>
                            <Text style={[styles.payChangeValue, change < 0 && { color: '#EF4444' }]}>
                              {formatCurrency(change)}
                            </Text>
                          </View>
                        )}
      
                        {/* Numpad + Action buttons */}
                        <View style={styles.payNumpadArea}>
                          {/* Number grid */}
                          <View style={{ flex: 3 }}>
                            {[
                              ['1', '2', '3'],
                              ['4', '5', '6'],
                              ['7', '8', '9'],
                              ['00', '0', '000'],
                            ].map((row, ri) => (
                              <View key={ri} style={styles.payNumpadRow}>
                                {row.map((val) => (
                                  <TouchableOpacity
                                    key={val}
                                    onPress={() => handleNumpadPress(val)}
                                    delayPressIn={0}
                                    style={styles.payNumpadBtn}
                                    activeOpacity={0.7}
                                  >
                                    <Text style={styles.payNumpadBtnText}>{val}</Text>
                                  </TouchableOpacity>
                                ))}
                              </View>
                            ))}
                          </View>
      
                          {/* Right col: Backspace & Check */}
                          <View style={{ flex: 1, gap: 2 }}>
                            <TouchableOpacity
                              onPress={() => handleNumpadPress('DEL')}
                              delayPressIn={0}
                              style={styles.payActionBtnDel}
                              activeOpacity={0.7}
                            >
                              <MaterialCommunityIcons name="backspace-outline" size={24} color="#5C4A41" />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleNumpadPress('C')}
                              delayPressIn={0}
                              style={styles.payActionBtnClear}
                              activeOpacity={0.7}
                            >
                              <Text style={{ fontSize: 20, fontWeight: '900', color: '#EF4444' }}>C</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={handleCheckout}
                              disabled={paying}
                              style={[
                                styles.payActionBtnPay,
                                { backgroundColor: themePrimary, flex: 2 },
                                btnStyle === 'rounded' && { borderRadius: 999 }
                              ]}
                              activeOpacity={0.8}
                            >
                              {paying ? (
                                <ActivityIndicator color="#fff" />
                              ) : (
                                <>
                                  <MaterialCommunityIcons name="check" size={26} color="#fff" />
                                  <Text style={{ color: '#fff', fontSize: 13, fontWeight: '900', marginTop: 4 }}>SELESAI</Text>
                                </>
                              )}
                            </TouchableOpacity>
                          </View>
                        </View>
      
                      </View>
                    )}
      
                    {/* QRIS Manual Panel */}
                    {paymentMethod === 'qris' && (
                      <View style={styles.manualPayContainer}>
                        <Text style={styles.manualPayTitle}>Scan QRIS Toko</Text>
                        <ScrollView contentContainerStyle={{ alignItems: 'center', paddingVertical: 10 }} showsVerticalScrollIndicator={false}>
                          {storeSettings?.settings?.payment_qris_manual_image ? (
                            <View style={styles.qrisImageWrapper}>
                              <Image
                                source={{ uri: getImageUrl(storeSettings.settings.payment_qris_manual_image) }}
                                style={styles.manualQrisImage}
                                resizeMode="contain"
                              />
                            </View>
                          ) : (
                            <View style={styles.noImageFallback}>
                              <MaterialCommunityIcons name="image-off" size={48} color="#C4B4A9" />
                              <Text style={styles.noImageText}>Gambar QRIS belum diunggah</Text>
                              <Text style={styles.noImageSub}>Silakan atur di menu Pengaturan Toko</Text>
                            </View>
                          )}
                          <Text style={styles.manualInstruction}>
                            Minta pelanggan scan QRIS di atas dan pastikan pembayaran sukses sebelum menekan tombol bayar.
                          </Text>
                        </ScrollView>
                      </View>
                    )}
      
                    {/* Bank Transfer Manual Panel */}
                    {paymentMethod === 'bank_transfer' && (
                      <View style={styles.manualPayContainer}>
                        <Text style={styles.manualPayTitle}>Transfer Bank Manual</Text>
                        <ScrollView contentContainerStyle={{ paddingVertical: 10 }} showsVerticalScrollIndicator={false}>
                          <View style={styles.bankInfoCard}>
                            <View style={styles.bankDetailRow}>
                              <Text style={styles.bankLabel}>BANK</Text>
                              <Text style={styles.bankValue}>
                                {storeSettings?.settings?.payment_bank_name || 'Belum diatur'}
                              </Text>
                            </View>
      
                            <View style={styles.bankDetailRow}>
                              <Text style={styles.bankLabel}>NO. REKENING</Text>
                              <Text style={[styles.bankValue, { fontSize: 18, color: BRAND, fontWeight: '800' }]}>
                                {storeSettings?.settings?.payment_bank_account_number || 'Belum diatur'}
                              </Text>
                            </View>
      
                            <View style={styles.bankDetailRow}>
                              <Text style={styles.bankLabel}>ATAS NAMA</Text>
                              <Text style={styles.bankValue}>
                                {storeSettings?.settings?.payment_bank_account_name || 'Belum diatur'}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.manualInstruction}>
                            Minta pelanggan mentransfer nominal pas ke rekening di atas dan pastikan dana sudah masuk.
                          </Text>
                        </ScrollView>
                      </View>
                    )}
                    {/* Kasbon Panel */}
                    {paymentMethod === 'kasbon' && (
                      <View style={styles.manualPayContainer}>
                        <Text style={styles.manualPayTitle}>Kasbon (Piutang Member)</Text>
                        <ScrollView contentContainerStyle={{ paddingVertical: 10 }} showsVerticalScrollIndicator={false}>
                          <View style={{ backgroundColor: '#FFF5F0', padding: 16, borderRadius: 8, borderWidth: 1, borderColor: '#FFD3B6', gap: 6 }}>
                            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#B24500' }}>KASBON ATAS NAMA MEMBER:</Text>
                            <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#2A1C15' }}>{member?.name}</Text>
                            <Text style={{ fontSize: 13, color: '#5C4A41' }}>No. Telepon: {member?.phone || '-'}</Text>
                            <Text style={{ fontSize: 13, color: '#5C4A41' }}>Poin Saat Ini: {member?.total_points || 0}</Text>
                            <Text style={{ fontSize: 12, color: '#8C7A6B', marginTop: 8, fontStyle: 'italic' }}>
                              * Transaksi ini akan tercatat sebagai hutang/piutang member dan dapat dicicil atau dilunasi di menu Manajemen Kasbon.
                            </Text>
                          </View>
                        </ScrollView>
                      </View>
                    )}
      
                    {/* Non-cash payment */}
                    {paymentMethod !== 'cash' && (
                      <View style={styles.payNonCashFooter}>
                        <TouchableOpacity
                          onPress={() => setPayModalVisible(false)}
                          style={styles.payNonCashBtnCancel}
                        >
                          <Text style={styles.payNonCashBtnCancelText}>Batal</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={handleCheckout}
                          style={[styles.payNonCashBtnPay, getThemeBtnStyle(true)]}
                          disabled={paying}
                        >
                          {paying ? (
                            <ActivityIndicator color={getThemeBtnTextStyle(true).color} />
                          ) : (
                            <Text style={[styles.payNonCashBtnPayText, getThemeBtnTextStyle(true)]}>Bayar / Checkout</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </KeyboardAvoidingView>
              </View>
            </Modal>
      
            {/* ── MODAL: VERIFIKASI OTP POIN ── */}
            <Modal visible={otpModalVisible} animationType="slide" transparent>
              <View style={{ flex: 1, backgroundColor: 'transparent' }}>
                <KeyboardAvoidingView
                  behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                  style={{ flex: 1 }}
                >
                  <View style={styles.modalOverlay}>
                    <View style={styles.modalSheet}>
                      <View style={styles.modalHandle} />
                      <View style={{ width: '100%', alignItems: 'center' }}>
                        <MaterialCommunityIcons name="shield-lock-outline" size={56} color={BRAND} style={{ marginBottom: 12 }} />
                        <Text style={styles.modalTitle}>Verifikasi OTP WhatsApp</Text>
                        
                        <Text style={{ fontSize: 13, color: '#5C4A41', textAlign: 'center', marginHorizontal: 20, marginBottom: 20, lineHeight: 18 }}>
                          Masukkan 6-digit kode OTP yang telah dikirim ke nomor WhatsApp member <Text style={{ fontWeight: '700' }}>{member?.name}</Text> ({member?.phone ? `${member.phone.substring(0, 4)}****` : ''}) untuk memvalidasi klaim poin.
                        </Text>
      
                        <Text style={styles.inputLabel}>KODE OTP</Text>
                        <TextInput
                          style={[
                            styles.textInput,
                            {
                              width: '100%',
                              textAlign: 'center',
                              fontSize: 24,
                              letterSpacing: 8,
                              fontWeight: '800',
                              height: 52,
                              marginBottom: 16
                            }
                          ]}
                          value={otpInput}
                          onChangeText={(text) => setOtpInput(text.replace(/[^0-9]/g, ''))}
                          placeholder="------"
                          keyboardType="number-pad"
                          maxLength={6}
                          placeholderTextColor="#CDBEB3"
                        />
      
                        {/* Resend OTP info */}
                        <View style={{ marginBottom: 24, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          {countdown > 0 ? (
                            <Text style={{ fontSize: 13, color: '#A39081', fontWeight: '500' }}>
                              Kirim ulang dalam <Text style={{ color: BRAND, fontWeight: '700' }}>{countdown}s</Text>
                            </Text>
                          ) : (
                            <TouchableOpacity onPress={sendPointOtp} disabled={sendingOtp}>
                              {sendingOtp ? (
                                <ActivityIndicator size="small" color={BRAND} />
                              ) : (
                                <Text style={{ fontSize: 13, color: BRAND, fontWeight: '700', textDecorationLine: 'underline' }}>
                                  Kirim Ulang OTP
                                </Text>
                              )}
                            </TouchableOpacity>
                          )}
                        </View>
      
                        <View style={styles.btnRow}>
                          <TouchableOpacity
                            onPress={() => {
                              setOtpModalVisible(false);
                              setUsePoints(false);
                            }}
                            style={[styles.modalActionBtn, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', flex: 1 }]}
                            activeOpacity={0.8}
                          >
                            <Text style={[styles.modalActionText, { color: '#5C4A41' }]}>Batal</Text>
                          </TouchableOpacity>
      
                          <TouchableOpacity
                            onPress={verifyPointOtp}
                            disabled={verifyingOtp || otpInput.length !== 6}
                            style={[
                              styles.modalActionBtn,
                              {
                                backgroundColor: otpInput.length === 6 ? BRAND : '#CDBEB3',
                                flex: 2,
                                opacity: otpInput.length === 6 ? 1 : 0.7
                              }
                            ]}
                            activeOpacity={0.8}
                          >
                            {verifyingOtp ? (
                              <ActivityIndicator color="#fff" />
                            ) : (
                              <Text style={styles.modalActionText}>Verifikasi</Text>
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>
                </KeyboardAvoidingView>
              </View>
            </Modal>
      
            {/* ── MODAL: CARI/DAFTAR MEMBER ── */}
            <Modal visible={memberModalVisible} animationType="slide" transparent>
              <View style={{ flex: 1, backgroundColor: 'transparent' }}>
                <KeyboardAvoidingView
                  behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                  style={{ flex: 1 }}
                >
                  <View style={styles.modalOverlay}>
                    <View style={styles.modalSheet}>
                      <View style={styles.modalHandle} />
                    {!registeringMember ? (
                      <View style={{ width: '100%' }}>
                        <Text style={styles.modalTitle}>Cari Pelanggan / Member</Text>
      
                        <Text style={styles.inputLabel}>NOMOR TELEPON / HP</Text>
                        <TextInput
                          style={styles.textInput}
                          value={memberPhone}
                          onChangeText={setMemberPhone}
                          placeholder="Contoh: 08123456xxx"
                          keyboardType="phone-pad"
                          placeholderTextColor="#A39081"
                        />
      
                        <View style={styles.btnRow}>
                          <TouchableOpacity
                            onPress={() => { setMemberModalVisible(false); resetRegistrationStates(); }}
                            style={[styles.modalActionBtn, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', flex: 1 }]}
                          >
                            <Text style={[styles.modalActionText, { color: '#5C4A41' }]}>Batal</Text>
                          </TouchableOpacity>
      
                          <TouchableOpacity
                            onPress={handleFindMember}
                            style={[styles.modalActionBtn, { backgroundColor: BRAND, flex: 2 }]}
                          >
                            <Text style={styles.modalActionText}>Temukan Member</Text>
                          </TouchableOpacity>
                        </View>
      
                        <TouchableOpacity
                          onPress={() => {
                            setRegisteringMember(true);
                            setNewMemberPhone(memberPhone);
                          }}
                          style={[styles.modalActionBtn, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', marginTop: 12, width: '100%', height: 46, borderRadius: 10, justifyContent: 'center', alignItems: 'center' }]}
                        >
                          <Text style={[styles.modalActionText, { color: BRAND, fontWeight: '700' }]}>+ Daftar Member Baru</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={{ width: '100%' }}>
                        <Text style={styles.modalTitle}>
                          {registrationOtpSent ? 'Verifikasi Pendaftaran Member' : 'Pendaftaran Member Baru'}
                        </Text>
      
                        {!registrationOtpSent ? (
                          <>
                            <Text style={styles.inputLabel}>NAMA LENGKAP</Text>
                            <TextInput
                              value={newMemberName}
                              onChangeText={setNewMemberName}
                              placeholder="Contoh: Bambang Pamungkas"
                              placeholderTextColor="#A39081"
                              editable={!sendingRegOtp}
                              style={{ marginBottom: 12, height: 46, borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 8, paddingHorizontal: 12, fontSize: 14, color: '#2A1C15', fontWeight: '600', backgroundColor: '#FDFCFB' }}
                            />
      
                            <Text style={styles.inputLabel}>NOMOR HP / TELEPON</Text>
                            <TextInput
                              value={newMemberPhone}
                              onChangeText={setNewMemberPhone}
                              placeholder="Contoh: 08123456xxx"
                              keyboardType="phone-pad"
                              placeholderTextColor="#A39081"
                              editable={!sendingRegOtp}
                              style={{ marginBottom: 16, height: 46, borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 8, paddingHorizontal: 12, fontSize: 14, color: '#2A1C15', fontWeight: '600', backgroundColor: '#FDFCFB' }}
                            />
      
                            <View style={{ gap: 10, marginTop: 8, width: '100%' }}>
                              {/* Pilihan 1: Daftar Langsung */}
                              <TouchableOpacity
                                onPress={handleCreateMemberDirect}
                                disabled={savingMember}
                                style={[styles.modalActionBtn, { backgroundColor: BRAND, width: '100%', height: 46, borderRadius: 10, justifyContent: 'center', alignItems: 'center' }]}
                              >
                                {savingMember ? (
                                  <ActivityIndicator color="#fff" />
                                ) : (
                                  <Text style={styles.modalActionText}>Daftar Langsung (Tanpa OTP)</Text>
                                )}
                              </TouchableOpacity>

                              {/* Pilihan 2: Kirim OTP via WA */}
                              <TouchableOpacity
                                onPress={() => {
                                  if (!isInwhatsappActive) {
                                    showAlert('Modul Nonaktif', 'Modul InWhatsApp harus aktif untuk menggunakan verifikasi OTP.');
                                    return;
                                  }
                                  handleSendRegistrationOtp();
                                }}
                                disabled={sendingRegOtp}
                                style={[
                                  styles.modalActionBtn, 
                                  { 
                                    backgroundColor: isInwhatsappActive ? '#128C7E' : '#CDBEB3', 
                                    width: '100%', 
                                    height: 46, 
                                    borderRadius: 10, 
                                    flexDirection: 'row',
                                    gap: 6,
                                    justifyContent: 'center', 
                                    alignItems: 'center',
                                    opacity: isInwhatsappActive ? 1 : 0.7
                                  }
                                ]}
                              >
                                {sendingRegOtp ? (
                                  <ActivityIndicator color="#fff" />
                                ) : (
                                  <>
                                    <MaterialCommunityIcons name={isInwhatsappActive ? "whatsapp" : "lock"} size={16} color="#fff" />
                                    <Text style={styles.modalActionText}>Kirim OTP via WA</Text>
                                  </>
                                )}
                              </TouchableOpacity>

                              {/* Batal */}
                              <TouchableOpacity
                                onPress={resetRegistrationStates}
                                style={[styles.modalActionBtn, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', width: '100%', height: 46, borderRadius: 10, justifyContent: 'center', alignItems: 'center' }]}
                              >
                                <Text style={[styles.modalActionText, { color: '#5C4A41' }]}>Batal</Text>
                              </TouchableOpacity>
                            </View>
                          </>
                        ) : (
                          <>
                            <Text style={{ fontSize: 12, color: '#5C4A41', marginBottom: 16, textAlign: 'center', lineHeight: 18 }}>
                              Masukkan 6 digit kode verifikasi OTP yang telah dikirim ke WhatsApp nomor <Text style={{ fontWeight: '700' }}>{newMemberPhone}</Text>
                            </Text>
      
                            <Text style={styles.inputLabel}>KODE OTP VERIFIKASI</Text>
                            <TextInput
                              value={newMemberOtp}
                              onChangeText={setNewMemberOtp}
                              placeholder="Contoh: 123456"
                              keyboardType="number-pad"
                              maxLength={6}
                              placeholderTextColor="#A39081"
                              style={{ marginBottom: 16, textAlign: 'center', letterSpacing: 4, height: 46, borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 8, paddingHorizontal: 12, fontSize: 18, color: '#2A1C15', fontWeight: '700', backgroundColor: '#FDFCFB' }}
                            />
      
                            <View style={styles.btnRow}>
                              <TouchableOpacity
                                onPress={() => setRegistrationOtpSent(false)}
                                style={[styles.modalActionBtn, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', flex: 1 }]}
                              >
                                <Text style={[styles.modalActionText, { color: '#5C4A41' }]}>Kembali</Text>
                              </TouchableOpacity>
      
                              <TouchableOpacity
                                onPress={handleCreateMember}
                                style={[styles.modalActionBtn, { backgroundColor: BRAND, flex: 2 }]}
                                disabled={savingMember}
                              >
                                {savingMember ? (
                                  <ActivityIndicator color="#fff" />
                                ) : (
                                  <Text style={styles.modalActionText}>Verifikasi & Daftar</Text>
                                )}
                              </TouchableOpacity>
                            </View>
      
                            {/* Resend Timer */}
                            <View style={{ alignItems: 'center', marginTop: 16 }}>
                              {registrationCountdown > 0 ? (
                                <Text style={{ fontSize: 12, color: '#8A7A71' }}>
                                  Kirim ulang kode OTP dalam <Text style={{ fontWeight: '700', color: BRAND }}>{registrationCountdown}s</Text>
                                </Text>
                              ) : (
                                <TouchableOpacity onPress={handleSendRegistrationOtp}>
                                  <Text style={{ fontSize: 12, color: BRAND, fontWeight: '800', textDecorationLine: 'underline' }}>
                                    Kirim Ulang Kode OTP
                                  </Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          </>
                        )}
                      </View>
                    )}
                    </View>
                  </View>
                </KeyboardAvoidingView>
              </View>
            </Modal>
      
            {/* ── MODAL: PILIH MEJA (FnB) ── */}
            <Modal visible={tableModalVisible} animationType="slide" transparent>
              <View style={{ flex: 1, backgroundColor: 'transparent' }}>
                <KeyboardAvoidingView
                  behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                  style={{ flex: 1 }}
                >
                  <View style={styles.modalOverlay}>
                    <View style={styles.modalSheet}>
                      <View style={styles.modalHandle} />
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 8 }}>
                        <MaterialCommunityIcons name="table-chair" size={22} color={BRAND} />
                        <Text style={styles.modalTitle}>Pilih Nomor Meja</Text>
                      </View>
                      
                      <ScrollView 
                        style={{ maxHeight: 250 }} 
                        contentContainerStyle={{ 
                          flexDirection: 'row', 
                          flexWrap: 'wrap', 
                          gap: 10, 
                          justifyContent: 'center', 
                          paddingVertical: 10 
                        }}
                        showsVerticalScrollIndicator={true}
                      >
                        {Array.from({ length: Number(storeSettings?.settings?.fnb_table_count || 10) }, (_, i) => i + 1).map((n) => {
                          const numStr = String(n);
                          const isActive = tableNumber === numStr;
                          return (
                            <TouchableOpacity
                              key={n}
                              onPress={() => {
                                setTableNumber(numStr);
                                setTableModalVisible(false);
                              }}
                              style={{
                                width: 55,
                                height: 48,
                                borderRadius: 8,
                                borderWidth: isActive ? 2 : 1.2,
                                borderColor: isActive ? BRAND : '#F4EAE1',
                                backgroundColor: isActive ? BRAND : '#FFF',
                                justifyContent: 'center',
                                alignItems: 'center' }}
                              activeOpacity={0.7}
                            >
                              <Text style={{
                                fontSize: 15,
                                fontWeight: '800',
                                color: isActive ? '#FFF' : '#2A1C15' }}>
                                {n}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
      
                      <View style={{ borderTopWidth: 1, borderTopColor: '#F4EAE1', paddingTop: 14, marginTop: 8 }}>
                        <Text style={[styles.inputLabel, { marginBottom: 6 }]}>ATAU KETIK MEJA SECARA MANUAL</Text>
                        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                          <TextInput
                            placeholder="Nomor meja..."
                            value={tableNumber}
                            onChangeText={setTableNumber}
                            placeholderTextColor="#A39081"
                            style={{
                              flex: 1,
                              height: 44,
                              borderWidth: 1.2,
                              borderColor: '#F4EAE1',
                              borderRadius: 8,
                              paddingHorizontal: 12,
                              fontSize: 14,
                              color: '#2A1C15',
                              fontWeight: '600',
                              backgroundColor: '#FDFCFB' }}
                          />
                          <TouchableOpacity
                            onPress={() => setTableModalVisible(false)}
                            style={{
                              backgroundColor: BRAND,
                              height: 44,
                              paddingHorizontal: 20,
                              borderRadius: 8,
                              justifyContent: 'center',
                              alignItems: 'center' }}
                            activeOpacity={0.8}
                          >
                            <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 14 }}>OK</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
      
                      <TouchableOpacity
                        onPress={() => setTableModalVisible(false)}
                        style={[styles.modalActionBtn, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', marginTop: 10 }]}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.modalActionText, { color: '#5C4A41' }]}>Batal</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </KeyboardAvoidingView>
              </View>
            </Modal>
      
            {/* ── MODAL: TRANSAKSI SUKSES ── */}
            <Modal visible={successModalVisible} animationType="slide" transparent>
              <View style={{ flex: 1, backgroundColor: 'transparent' }}>
                <KeyboardAvoidingView
                  behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                  style={{ flex: 1 }}
                >
                  <View style={styles.modalOverlay}>
                    <View style={[styles.modalSheet, { maxHeight: '90%' }]}>
                      <View style={styles.modalHandle} />
                      
                      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                        {/* Success Icon */}
                        <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 12 }}>
                          <MaterialCommunityIcons name="check-circle" size={64} color="#10B981" />
                          <Text style={{ fontSize: 20, fontWeight: '900', color: '#2A1C15', marginTop: 8 }}>
                            Transaksi Berhasil!
                          </Text>
                          <Text style={{ fontSize: 13, color: '#8A7A71', marginTop: 2 }}>
                            Pembayaran telah selesai diproses
                          </Text>
                        </View>
      
                        {/* Transaction Detail Card */}
                        <View style={{ 
                          backgroundColor: '#FDFCFB', 
                          borderRadius: 12, 
                          borderWidth: 1.2, 
                          borderColor: '#F4EAE1', 
                          padding: 14,
                          marginBottom: 16
                        }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                            <Text style={{ fontSize: 13, fontWeight: '600', color: '#8A7A71' }}>Nomor Invoice</Text>
                            <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>
                              {successOrder?.invoice_no || successOrder?.invoice_number || successOrder?.transaction_code || '-'}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                            <Text style={{ fontSize: 13, fontWeight: '600', color: '#8A7A71' }}>Metode Pembayaran</Text>
                            <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>
                              {(() => {
                                const method = (successOrder?.payment_method || successOrder?.payments?.[0]?.method || 'CASH').toLowerCase();
                                if (method === 'cash') return 'TUNAI';
                                if (method === 'qris_manual') return 'QRIS MANUAL';
                                if (method === 'qris_shared') return 'QRIS TERPUSAT';
                                if (method === 'qris_ipaymu' || method === 'ipaymu') return 'QRIS';
                                return method.toUpperCase();
                              })()}
                            </Text>
                          </View>
                          {successOrder?.payments?.[0]?.reference && (
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                              <Text style={{ fontSize: 13, fontWeight: '600', color: '#8A7A71' }}>No. Referensi</Text>
                              <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>
                                {successOrder.payments[0].reference}
                              </Text>
                            </View>
                          )}
                          {(() => {
                            const payment = successOrder?.payments?.[0] || {};
                            const payData = typeof payment.payment_data === 'string' ? JSON.parse(payment.payment_data) : (payment.payment_data || {});
                            const adminFee = Number(payData.admin_fee || 0);
                            const totalAmount = Number(successOrder?.total || successOrder?.grand_total || successOrder?.total_amount || 0);

                            if (adminFee > 0) {
                              return (
                                <>
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                                    <Text style={{ fontSize: 13, fontWeight: '600', color: '#8A7A71' }}>Total Belanja</Text>
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>
                                      Rp {totalAmount.toLocaleString('id-ID')}
                                    </Text>
                                  </View>
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                                    <Text style={{ fontSize: 13, fontWeight: '600', color: '#8A7A71' }}>Biaya Admin QRIS</Text>
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#EF4444' }}>
                                      +Rp {adminFee.toLocaleString('id-ID')}
                                    </Text>
                                  </View>
                                  <View style={{ height: 1, backgroundColor: '#F4EAE1', marginVertical: 8 }} />
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 14, fontWeight: '800', color: '#2A1C15' }}>Total Bayar</Text>
                                    <Text style={{ fontSize: 18, fontWeight: '900', color: '#059669' }}>
                                      Rp {(totalAmount + adminFee).toLocaleString('id-ID')}
                                    </Text>
                                  </View>
                                </>
                              );
                            } else {
                              return (
                                <>
                                  <View style={{ height: 1, backgroundColor: '#F4EAE1', marginVertical: 8 }} />
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 14, fontWeight: '800', color: '#2A1C15' }}>Total Pembayaran</Text>
                                    <Text style={{ fontSize: 18, fontWeight: '900', color: '#f06209' }}>
                                      Rp {totalAmount.toLocaleString('id-ID')}
                                    </Text>
                                  </View>
                                </>
                              );
                            }
                          })()}
                        </View>
      
                        {/* WhatsApp Sending Area */}
                        <View style={{ 
                          backgroundColor: '#FAF7F2', 
                          borderRadius: 12, 
                          borderWidth: 1.2, 
                          borderColor: '#EFE6DE', 
                          padding: 12, 
                          marginBottom: 16 
                        }}>
                          <Text style={{ fontWeight: '800', fontSize: 12, color: '#5C4A41', marginBottom: 8, letterSpacing: 0.5 }}>
                            BAGIKAN STRUK VIA WHATSAPP
                          </Text>
      
                          {/* InWhatsApp status check */}
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                            <View style={{ 
                              width: 8, 
                              height: 8, 
                              borderRadius: 4, 
                              backgroundColor: inwhatsappStatus === 'connected' ? '#10B981' : inwhatsappStatus === 'disconnected' ? '#EF4444' : '#3B82F6',
                              marginRight: 6
                            }} />
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#8A7A71' }}>
                              InWhatsApp Gateway: {
                                inwhatsappStatus === 'checking' ? 'Mengecek...' :
                                inwhatsappStatus === 'connected' ? `Terhubung (${inwhatsappDevice})` : 'Tidak Terhubung'
                              }
                            </Text>
                            <TouchableOpacity onPress={checkInwhatsappConnection} style={{ marginLeft: 'auto', padding: 2 }}>
                              <MaterialCommunityIcons name="refresh" size={16} color="#f06209" />
                            </TouchableOpacity>
                          </View>
      
                          {/* Phone Number Input */}
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 }}>
                            <TextInput
                              style={{
                                flex: 1,
                                height: 44,
                                borderWidth: 1.2,
                                borderColor: '#EFE6DE',
                                borderRadius: 8,
                                paddingHorizontal: 12,
                                backgroundColor: '#FFFFFF',
                                fontSize: 13,
                                color: '#2A1C15',
                                fontWeight: '600'
                              }}
                              placeholder="0812345678"
                              value={waTargetPhone}
                              onChangeText={setWaTargetPhone}
                              keyboardType="phone-pad"
                              placeholderTextColor="#A39081"
                            />
                            <TouchableOpacity
                              onPress={() => router.push('/(pos)/select-contact')}
                              style={{
                                height: 44,
                                paddingHorizontal: 12,
                                backgroundColor: '#F9F6F3',
                                borderRadius: 8,
                                borderWidth: 1.2,
                                borderColor: '#EFE6DE',
                                justifyContent: 'center',
                                alignItems: 'center',
                                flexDirection: 'row',
                                gap: 4
                              }}
                            >
                              <MaterialCommunityIcons name="account-box-outline" size={16} color="#5C4A41" />
                              <Text style={{ fontSize: 11, fontWeight: '800', color: '#5C4A41' }}>Kontak</Text>
                            </TouchableOpacity>
                          </View>
      
      
                          {/* ── Tombol WA Grid 2×2 ── */}
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
      
                            {/* 1. Via API - Teks | dikunci oleh modul InWhatsApp */}
                            <View style={{ flex: 1, minWidth: '45%', position: 'relative' }}>
                              <TouchableOpacity
                                onPress={handleSendWaReceipt}
                                disabled={sendingWa || sendingWaImage || sharingImage || !isInwhatsappActive}
                                style={{
                                  backgroundColor: '#128C7E',
                                  height: 52, borderRadius: 10,
                                  justifyContent: 'center', alignItems: 'center', gap: 4,
                                  opacity: isInwhatsappActive ? 1 : 0.45,
                                }}
                                activeOpacity={0.8}
                              >
                                {sendingWa ? <ActivityIndicator color="#fff" size="small" /> : (
                                  <>
                                    <MaterialCommunityIcons name="whatsapp" size={16} color="#fff" />
                                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 10, textAlign: 'center' }}>API WA{`\n`}(Teks)</Text>
                                  </>
                                )}
                              </TouchableOpacity>
                              {!isInwhatsappActive && (
                                <View style={{
                                  position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                                  borderRadius: 10, justifyContent: 'center', alignItems: 'center',
                                }}>
                                  <MaterialCommunityIcons name="lock" size={18} color="#FBBF24" />
                                </View>
                              )}
                            </View>
      
                            {/* 2. Via API - Gambar PNG | dikunci oleh modul InWhatsApp */}
                            <View style={{ flex: 1, minWidth: '45%', position: 'relative' }}>
                              <TouchableOpacity
                                onPress={handleSendWaReceiptImage}
                                disabled={sendingWa || sendingWaImage || sharingImage || !isInwhatsappActive}
                                style={{
                                  backgroundColor: '#25D366',
                                  height: 52, borderRadius: 10,
                                  justifyContent: 'center', alignItems: 'center', gap: 4,
                                  opacity: isInwhatsappActive ? 1 : 0.45,
                                }}
                                activeOpacity={0.8}
                              >
                                {sendingWaImage ? <ActivityIndicator color="#fff" size="small" /> : (
                                  <>
                                    <MaterialCommunityIcons name="file-image" size={16} color="#fff" />
                                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 10, textAlign: 'center' }}>API WA{`\n`}(Gambar PNG)</Text>
                                  </>
                                )}
                              </TouchableOpacity>
                              {!isInwhatsappActive && (
                                <View style={{
                                  position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                                  borderRadius: 10, justifyContent: 'center', alignItems: 'center',
                                }}>
                                  <MaterialCommunityIcons name="lock" size={18} color="#FBBF24" />
                                </View>
                              )}
                            </View>
      
                            {/* 3. Manual - Buka WA + teks | dikunci oleh lisensi plan */}
                            <View style={{ flex: 1, minWidth: '45%', position: 'relative' }}>
                              <TouchableOpacity
                                onPress={handleSendWaManual}
                                disabled={sendingWa || sendingWaImage || sharingImage || !hasWaLicense}
                                style={{
                                  backgroundColor: '#075E54',
                                  height: 52, borderRadius: 10,
                                  justifyContent: 'center', alignItems: 'center', gap: 4,
                                  opacity: hasWaLicense ? 1 : 0.45,
                                }}
                                activeOpacity={0.8}
                              >
                                <MaterialCommunityIcons name="whatsapp" size={16} color="#fff" />
                                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 10, textAlign: 'center' }}>Manual{`\n`}(Buka WA)</Text>
                              </TouchableOpacity>
                              {!hasWaLicense && (
                                <View style={{
                                  position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                                  borderRadius: 10, justifyContent: 'center', alignItems: 'center',
                                }}>
                                  <MaterialCommunityIcons name="lock" size={18} color="#FBBF24" />
                                </View>
                              )}
                            </View>
      
                            {/* 4. Manual - Bagikan Gambar via Share Sheet | dikunci oleh lisensi plan */}
                            <View style={{ flex: 1, minWidth: '45%', position: 'relative' }}>
                              <TouchableOpacity
                                onPress={handleShareReceiptImageManual}
                                disabled={sendingWa || sendingWaImage || sharingImage || !hasWaLicense}
                                style={{
                                  backgroundColor: '#5B21B6',
                                  height: 52, borderRadius: 10,
                                  justifyContent: 'center', alignItems: 'center', gap: 4,
                                  opacity: hasWaLicense ? 1 : 0.45,
                                }}
                                activeOpacity={0.8}
                              >
                                {sharingImage ? <ActivityIndicator color="#fff" size="small" /> : (
                                  <>
                                    <MaterialCommunityIcons name="share-variant" size={16} color="#fff" />
                                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 10, textAlign: 'center' }}>Bagikan{`\n`}Gambar Struk</Text>
                                  </>
                                )}
                              </TouchableOpacity>
                              {!hasWaLicense && (
                                <View style={{
                                  position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                                  borderRadius: 10, justifyContent: 'center', alignItems: 'center',
                                }}>
                                  <MaterialCommunityIcons name="lock" size={18} color="#FBBF24" />
                                </View>
                              )}
                            </View>
      
                          </View>
                        </View>
      
                        {/* Manual Print Struk Button */}
                        <TouchableOpacity
                          onPress={async () => {
                            try {
                              const printerState = usePrinterStore.getState();
                              await printReceipt(successOrder, storeSettings, printerState.paperSize);
                              showAlert('Sukses', 'Struk sedang dicetak.');
                            } catch (err: any) {
                              showAlert('Gagal Cetak', err.message || 'Printer tidak terhubung.');
                            }
                          }}
                          style={{
                            borderWidth: 1.2,
                            borderColor: '#EFE6DE',
                            backgroundColor: '#FFFFFF',
                            height: 46,
                            borderRadius: 10,
                            justifyContent: 'center',
                            alignItems: 'center',
                            flexDirection: 'row',
                            marginBottom: 10
                          }}
                          activeOpacity={0.7}
                        >
                          <MaterialCommunityIcons name="printer" size={18} color="#5C4A41" style={{ marginRight: 6 }} />
                          <Text style={{ color: '#5C4A41', fontWeight: '800', fontSize: 13 }}>
                            Cetak Ulang Struk
                          </Text>
                        </TouchableOpacity>
      
                        {/* Back to Cashier Button */}
                        <TouchableOpacity
                          onPress={() => {
                            setSuccessModalVisible(false);
                            setSuccessOrder(null);
                          }}
                          style={{
                            backgroundColor: BRAND,
                            height: 48,
                            borderRadius: 10,
                            justifyContent: 'center',
                            alignItems: 'center',
                            flexDirection: 'row',
                            marginBottom: 8
                          }}
                          activeOpacity={0.8}
                        >
                          <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 14 }}>
                            Kembali ke Kasir
                          </Text>
                        </TouchableOpacity>
                      </ScrollView>
                    </View>
                  </View>
                </KeyboardAvoidingView>
              </View>
            </Modal>
      
            {/* ── MODAL: TUTUP KASIR ── */}
            <Modal visible={closeModalVisible} animationType="slide" transparent>
              <View style={{ flex: 1, backgroundColor: 'transparent' }}>
                <KeyboardAvoidingView
                  behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                  style={{ flex: 1 }}
                >
                  <View style={styles.modalOverlay}>
                    <View style={styles.modalSheet}>
                      <View style={styles.modalHandle} />
                    <Text style={styles.modalTitle}>Tutup Shift Kasir</Text>
                    <Text style={styles.sectionSubtitle}>Silakan hitung total cash fisik di laci mesin kasir sebelum menutup.</Text>
      
                    <Text style={styles.inputLabel}>UANG CASH FISIK AKHIR</Text>
                    <View style={styles.cashInputRow}>
                      <Text style={styles.cashPrefix}>Rp</Text>
                      <TextInput
                        style={styles.cashTextInput}
                        value={actualCash}
                        onChangeText={(t) => setActualCash(t.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.'))}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor="#CDBEB3"
                      />
                    </View>
      
                    <View style={styles.btnRow}>
                      <TouchableOpacity
                        onPress={() => setCloseModalVisible(false)}
                        style={[styles.modalActionBtn, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', flex: 1 }]}
                      >
                        <Text style={[styles.modalActionText, { color: '#5C4A41' }]}>Batal</Text>
                      </TouchableOpacity>
      
                      <TouchableOpacity
                        onPress={handleCloseRegister}
                        style={[styles.modalActionBtn, { backgroundColor: '#EF4444', flex: 2 }]}
                        disabled={closing}
                      >
                        {closing ? (
                          <ActivityIndicator color="#fff" />
                        ) : (
                          <Text style={styles.modalActionText}>Tutup Kasir Sekarang</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </KeyboardAvoidingView>
            </View>
          </Modal>
      
            {/* ── MODAL: PEMBAYARAN PPOB ── */}
            <Modal visible={ppobPayModalVisible} animationType="slide" transparent>
              <View style={{ flex: 1, backgroundColor: 'transparent' }}>
                <KeyboardAvoidingView
                  behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                  style={{ flex: 1 }}
                >
                  <View style={styles.modalOverlay}>
                    <View style={styles.modalSheet}>
                      <View style={styles.modalHandle} />
                    <Text style={styles.modalTitle}>Selesaikan Pembayaran PPOB</Text>
                    {selectedPpobProduct && (
                      <View style={{ width: '100%' }}>
                        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 300, width: '100%' }}>
                        <View style={{ padding: 12, backgroundColor: '#FDFCFB', borderRadius: 8, borderWidth: 1.2, borderColor: '#F4EAE1', marginBottom: 16 }}>
                          <Text style={{ fontSize: 10, color: '#A39081', fontWeight: '700' }}>PRODUK</Text>
                          <Text style={{ fontSize: 15, color: '#2A1C15', fontWeight: '700', marginVertical: 2 }}>{selectedPpobProduct.name}</Text>
                          <Text style={{ fontSize: 10, color: '#A39081', fontWeight: '700', marginTop: 6 }}>NOMOR PELANGGAN</Text>
                          <Text style={{ fontSize: 14, color: BRAND, fontWeight: '700' }}>{ppobZoneId ? `${ppobCustomerNo} (Zone: ${ppobZoneId})` : ppobCustomerNo}</Text>
                          {ppobNickname && (
                            <>
                              <Text style={{ fontSize: 10, color: '#A39081', fontWeight: '700', marginTop: 6 }}>NICKNAME GAME</Text>
                              <Text style={{ fontSize: 14, color: '#16A34A', fontWeight: '800' }}>{ppobNickname}</Text>
                            </>
                          )}
                        </View>
      
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                          <Text style={{ fontSize: 13, color: '#5C4A41', fontWeight: '600' }}>Total Tagihan</Text>
                          <Text style={{ fontSize: 16, color: '#2A1C15', fontWeight: '800' }}>
                            {formatCurrency(selectedPpobProduct.final_price || (Number(selectedPpobProduct.base_price) + Number(selectedPpobProduct.admin_fee)))}
                          </Text>
                        </View>
      
                        <Text style={styles.inputLabel}>UANG TUNAI DITERIMA</Text>
                        <View style={[styles.cashInputRow, { marginBottom: 16 }]}>
                          <Text style={styles.cashPrefix}>Rp</Text>
                          <TextInput
                            style={styles.cashTextInput}
                            value={ppobCashInput}
                            onChangeText={(t) => setPpobCashInput(t.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.'))}
                            keyboardType="numeric"
                            placeholder="0"
                            placeholderTextColor="#CDBEB3"
                          />
                        </View>
                        </ScrollView>
      
                        <View style={styles.btnRow}>
                          <TouchableOpacity
                            onPress={() => {
                              setPpobPayModalVisible(false);
                              setPpobCashInput('');
                            }}
                            style={[styles.modalActionBtn, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', flex: 1 }]}
                          >
                            <Text style={[styles.modalActionText, { color: '#5C4A41' }]}>Batal</Text>
                          </TouchableOpacity>
      
                          <TouchableOpacity
                            onPress={handlePpobCheckout}
                            style={[styles.modalActionBtn, { backgroundColor: BRAND, flex: 2 }]}
                            disabled={checkingOutPpob}
                          >
                            {checkingOutPpob ? (
                              <ActivityIndicator color="#fff" />
                            ) : (
                              <Text style={styles.modalActionText}>Bayar Sekarang</Text>
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                    </View>
                  </View>
                </KeyboardAvoidingView>
              </View>
            </Modal>
      
            {/* ── MODAL: RIWAYAT TRANSAKSI ── */}
            <Modal visible={historyModalVisible} animationType="slide" transparent>
              <View style={styles.modalOverlay}>
                <View style={[styles.modalSheet, { maxHeight: '80%', paddingBottom: 30 }]}>
                  <View style={styles.modalHandle} />
                  <Text style={styles.modalTitle}>Riwayat Transaksi Hari Ini</Text>
      
                  {offlineQueue.length > 0 && !isOffline && (
                    <TouchableOpacity
                      onPress={async () => {
                        setOrdersLoading(true);
                        try {
                          const res = await syncQueue();
                          showAlert(
                            'Hasil Sinkronisasi',
                            `Sinkronisasi selesai. Berhasil: ${res.successCount}, Gagal: ${res.failedCount}.`
                          );
                          fetchOrders();
                          fetchProducts();
                        } catch (syncErr) {
                          showAlert('Gagal', 'Terjadi kesalahan saat sinkronisasi.');
                        } finally {
                          setOrdersLoading(false);
                        }
                      }}
                      style={{
                        backgroundColor: '#10B981',
                        paddingVertical: 10,
                        paddingHorizontal: 16,
                        borderRadius: 8,
                        width: '100%',
                        alignItems: 'center',
                        marginBottom: 12 }}
                      activeOpacity={0.8}
                    >
                      <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>
                        Sync {offlineQueue.length} Transaksi Tertunda
                      </Text>
                    </TouchableOpacity>
                  )}
      
                  {ordersLoading ? (
                    <ActivityIndicator color={BRAND} size="large" style={{ marginVertical: 40 }} />
                  ) : (
                    <ScrollView style={{ width: '100%', maxHeight: 400 }} showsVerticalScrollIndicator={false}>
                      {orders.length === 0 ? (
                        <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                          <MaterialCommunityIcons name="receipt" size={48} color="#CDBEB3" />
                          <Text style={{ fontSize: 13, color: '#A39081', marginTop: 10 }}>Belum ada transaksi hari ini</Text>
                        </View>
                      ) : (
                        orders.map((ord: any) => (
                          <View key={ord.id} style={{ padding: 12, borderBottomWidth: 1.2, borderColor: '#F4EAE1', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <View style={{ flex: 1 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                <Text style={{ fontSize: 13, fontWeight: '700', color: '#2A1C15' }}>{ord.invoice_no || ord.transaction_code}</Text>
                                
                                <View style={{
                                  backgroundColor: 
                                    ord.status === 'completed' ? '#E6F7F0' :
                                    ord.status === 'pending' ? '#FEF3C7' :
                                    ord.status === 'voided' ? '#FEE2E2' : '#F3F4F6',
                                  paddingHorizontal: 6,
                                  paddingVertical: 2,
                                  borderRadius: 4 }}>
                                  <Text style={{
                                    fontSize: 9,
                                    fontWeight: '800',
                                    color: 
                                      ord.status === 'completed' ? '#10B981' :
                                      ord.status === 'pending' ? '#D97706' :
                                      ord.status === 'voided' ? '#EF4444' : '#6B7280' }}>
                                    {(ord.status || 'completed').toUpperCase()}
                                  </Text>
                                </View>
      
                                {ord.isOfflinePending && (
                                  <View style={{
                                    backgroundColor: ord.status === 'failed' ? '#FEE2E2' : '#FEF3C7',
                                    paddingHorizontal: 6,
                                    paddingVertical: 2,
                                    borderRadius: 4 }}>
                                    <Text style={{
                                      fontSize: 9,
                                      fontWeight: '700',
                                      color: ord.status === 'failed' ? '#EF4444' : '#D97706' }}>
                                      {ord.status === 'failed' ? 'Gagal Sinkron' : 'Belum Sinkron'}
                                    </Text>
                                  </View>
                                )}
                              </View>
                              <Text style={{ fontSize: 11, color: '#A39081', marginVertical: 2 }}>
                                {new Date(ord.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} • {(ord.payment_method || ord.payments?.[0]?.method || '-').toUpperCase()}
                                {ord.payments?.[0]?.reference ? ` • Ref: ${ord.payments[0].reference}` : ''}
                              </Text>
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
                                <Text style={{ fontSize: 11, color: '#8C7A6B' }}>
                                  Kasir: {ord.cashier?.name || '-'}
                                </Text>
                                {ord.member && (
                                  <Text style={{ fontSize: 11, color: BRAND, fontWeight: '600' }}>
                                    {' • '}Member: {ord.member.name}
                                  </Text>
                                )}
                              </View>
                              {ord.errorMessage && (
                                <Text style={{ fontSize: 10, color: '#EF4444', marginTop: 2, fontStyle: 'italic' }}>
                                  Error: {ord.errorMessage}
                                </Text>
                              )}
                            </View>
                            <View style={{ alignItems: 'flex-end', marginLeft: 10 }}>
                              <Text style={{ fontSize: 14, fontWeight: '800', color: '#2A1C15' }}>{formatCurrency(ord.grand_total ?? ord.total)}</Text>
                              {ord.status === 'completed' && (
                                <TouchableOpacity
                                  onPress={async () => {
                                    const printerState = usePrinterStore.getState();
                                    if (!printerState.isEnabled || !printerState.selectedPrinter) {
                                      showAlert('Printer Belum Siap', 'Silakan aktifkan dan hubungkan printer Bluetooth di Pengaturan terlebih dahulu.');
                                      return;
                                    }
                                    try {
                                      await printReceipt(ord, storeSettings, printerState.paperSize);
                                      showAlert('Sukses', 'Struk berhasil dicetak ulang!');
                                    } catch (err: any) {
                                      showAlert('Gagal Mencetak', err.message || 'Gagal mengirim ke printer.');
                                    }
                                  }}
                                  style={{ marginTop: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#ECFDF5', borderRadius: 4 }}
                                >
                                  <Text style={{ fontSize: 10, color: '#10B981', fontWeight: '700' }}>Cetak</Text>
                                </TouchableOpacity>
                              )}
                              {ord.status === 'pending' && (
                                <TouchableOpacity
                                  onPress={() => {
                                    const payment = ord.payments?.[0];
                                    const payData = payment?.payment_data ?? {};
                                    setIpaymuData({
                                      url: payData.url || payData.checkout_url,
                                      qr_string: payData.qr_string,
                                      ipaymu_id: payData.reference || payData.ipaymu_id || ord.transaction_code,
                                      transaction_id: ord.id,
                                      total: payData.payment_amount || ord.total || ord.grand_total,
                                      admin_fee: payData.admin_fee || 0,
                                      is_shared: payData.is_shared || payment?.method === 'qris_shared',
                                    });
                                    setIpaymuStatus('pending');
                                    setIpaymuModalVisible(true);
                                    setHistoryModalVisible(false);
                                  }}
                                  style={{ marginTop: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#FFFBEB', borderRadius: 4, borderWidth: 1, borderColor: '#FBBF24' }}
                                >
                                  <Text style={{ fontSize: 10, color: '#D97706', fontWeight: '700' }}>Cek Status</Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          </View>
                        ))
                      )}
                    </ScrollView>
                  )}
      
                  <TouchableOpacity
                    onPress={() => setHistoryModalVisible(false)}
                    style={[styles.modalActionBtn, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', width: '100%', marginTop: 16 }]}
                  >
                    <Text style={[styles.modalActionText, { color: '#5C4A41' }]}>Tutup</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
      
            {/* ── MODAL: PILIH VARIAN ── */}
            <Modal visible={variantModalVisible} animationType="slide" transparent>
              <View style={styles.modalOverlay}>
                <View style={styles.modalSheet}>
                  <View style={styles.modalHandle} />
                  <Text style={styles.modalTitle}>Pilih Varian</Text>
                  <Text style={styles.sectionSubtitle}>{selectedVariantProduct?.name}</Text>
      
                  <ScrollView style={{ maxHeight: 280, marginVertical: 12 }} showsVerticalScrollIndicator={false}>
                    {selectedVariantProduct?.variants?.map((v: any) => (
                      <TouchableOpacity
                        key={v.variant_id}
                        style={styles.variantItemBtn}
                        onPress={(e) => addVariantToCart(v, e.nativeEvent.pageX, e.nativeEvent.pageY)}
                        activeOpacity={0.8}
                      >
                        <View>
                          <Text style={styles.variantLabel}>{v.label}</Text>
                          <Text style={styles.variantPrice}>{formatCurrency(v.price)}</Text>
                        </View>
                        <Text style={styles.variantStock}>Stok: {v.stock ?? 0}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
      
                  <View style={styles.btnRow}>
                    <TouchableOpacity
                      onPress={() => {
                        setVariantModalVisible(false);
                        setSelectedVariantProduct(null);
                      }}
                      style={[styles.modalActionBtn, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', flex: 1 }]}
                    >
                      <Text style={[styles.modalActionText, { color: '#5C4A41' }]}>Batal</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </Modal>
      
            {/* ── MODAL: CEK HARGA & STOK ── */}
            <Modal visible={lookupModalVisible} animationType="slide" transparent>
              <View style={styles.modalOverlay}>
                <View style={[styles.modalSheet, { maxHeight: '90%', height: 680 }]}>
                  <View style={styles.modalHandle} />
                  
                  {/* Header */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, width: '100%' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <MaterialCommunityIcons name="tag-text-outline" size={24} color={BRAND} />
                      <Text style={[styles.modalTitle, { marginBottom: 0 }]}>Cek Harga & Stok</Text>
                    </View>
                    <TouchableOpacity onPress={() => setLookupModalVisible(false)} style={{ padding: 4 }}>
                      <MaterialCommunityIcons name="close" size={24} color="#5C4A41" />
                    </TouchableOpacity>
                  </View>
      
                  {/* Search Input */}
                  <View style={[styles.searchWrap, { marginHorizontal: 0, marginBottom: 12, width: '100%' }]}>
                    <MaterialCommunityIcons name="magnify" size={20} color="#A39081" style={styles.searchIcon} />
                    <TextInput
                      style={styles.searchInput}
                      placeholder="Cari nama produk, SKU, atau barcode..."
                      placeholderTextColor="#CDBEB3"
                      value={lookupSearchQuery}
                      onChangeText={(text) => {
                        setLookupSearchQuery(text);
                        fetchLookupProducts(text);
                      }}
                      autoCapitalize="none"
                    />
                    {lookupSearchQuery.length > 0 && (
                      <TouchableOpacity onPress={() => { setLookupSearchQuery(''); fetchLookupProducts(''); }} style={{ marginRight: 8 }}>
                        <MaterialCommunityIcons name="close-circle" size={18} color="#A39081" />
                      </TouchableOpacity>
                    )}
                  </View>
      
                  {/* Results List */}
                  <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1, width: '100%' }}>
                    {loadingLookup ? (
                      <View style={{ paddingVertical: 40, alignItems: 'center', justifyContent: 'center' }}>
                        <ActivityIndicator size="large" color={BRAND} />
                      </View>
                    ) : lookupProducts.length === 0 ? (
                      <View style={{ paddingVertical: 40, alignItems: 'center', justifyContent: 'center' }}>
                        <MaterialCommunityIcons name="tag-off-outline" size={48} color="#cbd5e1" style={{ marginBottom: 8 }} />
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#cbd5e1' }}>Tidak ada produk ditemukan</Text>
                      </View>
                    ) : (
                      <View style={{ gap: 12, paddingBottom: 20 }}>
                        {lookupProducts.map((p: any) => {
                          // Determine stock status tag
                          let stockLabel = '';
                          let stockColor = '';
                          let stockBg = '';
      
                          const hasVariants = p.has_variants || (p.variants && p.variants.length > 0);
      
                          if (hasVariants) {
                            const totalVarStock = p.variants?.reduce((acc: number, v: any) => acc + (v.stock || 0), 0) || 0;
                            if (totalVarStock > 10) {
                              stockLabel = `Total Stok: ${totalVarStock} ${p.unit || 'pcs'}`;
                              stockColor = '#10B981';
                              stockBg = '#ECFDF5';
                            } else if (totalVarStock > 0) {
                              stockLabel = `Stok Menipis: ${totalVarStock} ${p.unit || 'pcs'}`;
                              stockColor = '#F59E0B';
                              stockBg = '#FFFBEB';
                            } else {
                              stockLabel = 'Stok Habis';
                              stockColor = '#EF4444';
                              stockBg = '#FEF2F2';
                            }
                          } else {
                            const qty = Number(p.stock_quantity || 0);
                            if (qty > 10) {
                              stockLabel = `Stok: ${qty} ${p.unit || 'pcs'}`;
                              stockColor = '#10B981';
                              stockBg = '#ECFDF5';
                            } else if (qty > 0) {
                              stockLabel = `Stok Menipis: ${qty} ${p.unit || 'pcs'}`;
                              stockColor = '#F59E0B';
                              stockBg = '#FFFBEB';
                            } else {
                              stockLabel = 'Stok Habis';
                              stockColor = '#EF4444';
                              stockBg = '#FEF2F2';
                            }
                          }
      
                          return (
                            <View
                              key={p.id}
                              style={{
                                padding: 12,
                                backgroundColor: '#fff',
                                borderWidth: 1.2,
                                borderColor: '#F4EAE1',
                                borderRadius: 10,
                                gap: 10
                              }}
                            >
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <View style={{ flex: 1, marginRight: 8 }}>
                                  <Text style={{ fontSize: 14, fontWeight: '800', color: '#2A1C15' }}>{p.name}</Text>
                                  <Text style={{ fontSize: 11, color: '#A39081', marginTop: 2 }}>
                                    SKU: {p.sku || '-'} • Barcode: {p.barcode || '-'}
                                  </Text>
                                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 6, alignItems: 'center' }}>
                                    {p.is_bundle && (
                                      <View
                                        style={{
                                          paddingVertical: 2,
                                          paddingHorizontal: 6,
                                          borderRadius: 4,
                                          backgroundColor: '#F3E8FF'
                                        }}
                                      >
                                        <Text style={{ fontSize: 10, fontWeight: '800', color: '#7E22CE' }}>Paket</Text>
                                      </View>
                                    )}
                                    <View
                                      style={{
                                        paddingVertical: 2,
                                        paddingHorizontal: 6,
                                        borderRadius: 4,
                                        backgroundColor: stockBg
                                      }}
                                    >
                                      <Text style={{ fontSize: 10, fontWeight: '700', color: stockColor }}>{stockLabel}</Text>
                                    </View>
                                  </View>
                                </View>
      
                                <View style={{ alignItems: 'flex-end' }}>
                                  {!hasVariants && (
                                    <Text style={{ fontSize: 16, fontWeight: '900', color: GREEN, marginBottom: 8 }}>
                                      {formatCurrency(Number(p.sell_price) || 0)}
                                    </Text>
                                  )}
                                  {!hasVariants && (
                                    <TouchableOpacity
                                      onPress={(e) => {
                                        addToCart(p, e.nativeEvent.pageX, e.nativeEvent.pageY);
                                      }}
                                      disabled={Number(p.stock_quantity || 0) <= 0}
                                      style={{
                                        backgroundColor: Number(p.stock_quantity || 0) <= 0 ? '#EFE6DE' : BRAND,
                                        paddingVertical: 6,
                                        paddingHorizontal: 10,
                                        borderRadius: 6,
                                        alignItems: 'center'
                                      }}
                                      activeOpacity={0.7}
                                    >
                                      <Text style={{ color: Number(p.stock_quantity || 0) <= 0 ? '#A39081' : '#fff', fontSize: 11, fontWeight: '800' }}>
                                        + Keranjang
                                      </Text>
                                    </TouchableOpacity>
                                  )}
                                </View>
                              </View>
      
                              {/* Variants section */}
                              {hasVariants && p.variants && p.variants.length > 0 && (
                                <View style={{ borderTopWidth: 1, borderTopColor: '#F4EAE1', paddingTop: 8, gap: 6 }}>
                                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#A39081', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                    Variasi Produk:
                                  </Text>
                                  {p.variants.map((v: any) => {
                                    const vQty = Number(v.stock || 0);
                                    let vStockLabel = '';
                                    let vStockColor = '';
                                    if (vQty > 10) {
                                      vStockLabel = `Stok: ${vQty}`;
                                      vStockColor = '#10B981';
                                    } else if (vQty > 0) {
                                      vStockLabel = `Stok: ${vQty} (Menipis)`;
                                      vStockColor = '#F59E0B';
                                    } else {
                                      vStockLabel = 'Habis';
                                      vStockColor = '#EF4444';
                                    }
      
                                    return (
                                      <View
                                        key={v.variant_id}
                                        style={{
                                          flexDirection: 'row',
                                          justifyContent: 'space-between',
                                          alignItems: 'center',
                                          backgroundColor: '#FDFCFB',
                                          padding: 8,
                                          borderRadius: 6,
                                          borderWidth: 1,
                                          borderColor: '#F4EAE1'
                                        }}
                                      >
                                        <View style={{ flex: 1 }}>
                                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#5C4A41' }}>{v.label}</Text>
                                          <Text style={{ fontSize: 10, fontWeight: '700', color: vStockColor, marginTop: 1 }}>{vStockLabel}</Text>
                                        </View>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                          <Text style={{ fontSize: 13, fontWeight: '800', color: GREEN }}>
                                            {formatCurrency(Number(v.price) || 0)}
                                          </Text>
                                          <TouchableOpacity
                                            onPress={(e) => addDirectVariantToCart(p, v, e.nativeEvent.pageX, e.nativeEvent.pageY)}
                                            disabled={vQty <= 0}
                                            style={{
                                              backgroundColor: vQty <= 0 ? '#EFE6DE' : '#FFF5F3',
                                              borderWidth: 1,
                                              borderColor: vQty <= 0 ? '#EFE6DE' : BRAND,
                                              paddingVertical: 4,
                                              paddingHorizontal: 8,
                                              borderRadius: 6
                                            }}
                                          >
                                            <Text style={{ fontSize: 10, fontWeight: '800', color: vQty <= 0 ? '#A39081' : BRAND }}>
                                              Tambah
                                            </Text>
                                          </TouchableOpacity>
                                        </View>
                                      </View>
                                    );
                                  })}
                                </View>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </ScrollView>
      
                  {/* Footer close btn */}
                  <View style={{ width: '100%', borderTopWidth: 1, borderTopColor: '#F4EAE1', paddingTop: 12, marginTop: 8 }}>
                    <TouchableOpacity
                      onPress={() => setLookupModalVisible(false)}
                      style={{
                        backgroundColor: '#FDFCFB',
                        borderWidth: 1.2,
                        borderColor: '#F4EAE1',
                        borderRadius: 8,
                        paddingVertical: 10,
                        alignItems: 'center'
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#5C4A41' }}>Tutup</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </Modal>
      
            {/* ── MODAL: TABLE STATUS MANAGEMENT ── */}
            <Modal
              visible={tableStatusModalOpen}
              animationType="slide"
              transparent={true}
              onRequestClose={() => setTableStatusModalOpen(false)}
            >
              <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
                <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%', padding: 20 }}>
                  
                  {/* Header */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <MaterialCommunityIcons name="table-chair" size={22} color="#10b981" />
                      <Text style={{ fontSize: 16, fontWeight: '800', color: '#2A1C15' }}>Status Meja Resto</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity onPress={fetchAllTables} style={{ padding: 4 }}>
                        <MaterialCommunityIcons name="refresh" size={22} color="#10b981" />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setTableStatusModalOpen(false)} style={{ padding: 4 }}>
                        <MaterialCommunityIcons name="close" size={24} color="#8A7A71" />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Text style={{ fontSize: 11, color: '#A39081', marginBottom: 14, fontWeight: '500' }}>
                    Tap tombol untuk langsung kosongkan atau tandai meja terisi tanpa keluar dari kasir.
                  </Text>

                  {loadingAllTables ? (
                    <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                      <ActivityIndicator size="large" color="#10b981" />
                      <Text style={{ fontSize: 13, color: '#A39081', marginTop: 10 }}>Memuat data meja...</Text>
                    </View>
                  ) : (
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20, gap: 10 }}>
                      {allTables.length === 0 ? (
                        <View style={{ alignItems: 'center', paddingVertical: 50 }}>
                          <MaterialCommunityIcons name="table-chair" size={60} color="#E2D8D0" />
                          <Text style={{ fontSize: 13, color: '#8A7A71', marginTop: 10 }}>Belum ada meja terdaftar.</Text>
                        </View>
                      ) : (
                        allTables.map(table => {
                          const cfgMap: Record<string, { bg: string; border: string; color: string; label: string }> = {
                            available: { bg: '#f0fdf4', border: '#86efac', color: '#166534', label: 'Kosong' },
                            occupied:  { bg: '#fff7ed', border: '#fdba74', color: '#9a3412', label: 'Terisi' },
                            reserved:  { bg: '#eff6ff', border: '#93c5fd', color: '#1e3a8a', label: 'Dipesan' },
                          };
                          const cfg = cfgMap[table.status] || cfgMap.available;
                          const isUpdating = updatingTableId === table.id;
                          return (
                            <View key={table.id} style={{
                              flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                              padding: 12, borderRadius: 12,
                              backgroundColor: cfg.bg, borderWidth: 1.2, borderColor: cfg.border,
                            }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                <View style={{
                                  width: 40, height: 40, borderRadius: 10, borderWidth: 2, borderColor: cfg.border,
                                  backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
                                }}>
                                  <Text style={{ fontSize: 14, fontWeight: '900', color: cfg.color }}>
                                    {table.name.length <= 3 ? table.name : table.name[0]}
                                  </Text>
                                </View>
                                <View>
                                  <Text style={{ fontSize: 14, fontWeight: '800', color: '#1E293B' }}>Meja {table.name}</Text>
                                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: cfg.color }} />
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: cfg.color }}>{cfg.label}</Text>
                                  </View>
                                </View>
                              </View>
                              <View style={{ flexDirection: 'row', gap: 6 }}>
                                {table.status !== 'available' && (
                                  <TouchableOpacity
                                    onPress={() => quickUpdateTableStatus(table.id, 'available')}
                                    disabled={isUpdating}
                                    style={{
                                      backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#86efac',
                                      borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6,
                                      opacity: isUpdating ? 0.5 : 1,
                                    }}
                                  >
                                    {isUpdating ? (
                                      <ActivityIndicator size={12} color="#166534" />
                                    ) : (
                                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#166534' }}>✓ Kosongkan</Text>
                                    )}
                                  </TouchableOpacity>
                                )}
                                {table.status !== 'occupied' && (
                                  <TouchableOpacity
                                    onPress={() => quickUpdateTableStatus(table.id, 'occupied')}
                                    disabled={isUpdating}
                                    style={{
                                      backgroundColor: '#fff7ed', borderWidth: 1, borderColor: '#fdba74',
                                      borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6,
                                      opacity: isUpdating ? 0.5 : 1,
                                    }}
                                  >
                                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#9a3412' }}>Isi</Text>
                                  </TouchableOpacity>
                                )}
                              </View>
                            </View>
                          );
                        })
                      )}
                    </ScrollView>
                  )}
                </View>
              </View>
            </Modal>

            {/* ── MODAL: F&B QR ORDER SCANNER ── */}
            <Modal
              visible={tableOrderModalOpen}
              animationType="slide"
              transparent={true}
              onRequestClose={() => setTableOrderModalOpen(false)}
            >
              <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
                <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, height: '80%', padding: 20 }}>
                  
                  {/* Modal Header */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <MaterialCommunityIcons name="qrcode-scan" size={22} color="#f06209" />
                      <Text style={{ fontSize: 16, fontWeight: '800', color: '#2A1C15' }}>Cari Antrean QR Resto</Text>
                    </View>
                    <TouchableOpacity onPress={() => setTableOrderModalOpen(false)} style={{ padding: 4 }}>
                      <MaterialCommunityIcons name="close" size={24} color="#8A7A71" />
                    </TouchableOpacity>
                  </View>

                  <Text style={{ fontSize: 12, color: '#A39081', marginBottom: 16, fontWeight: '500' }}>
                    Tarik antrean pesanan resto ke dalam keranjang kasir dengan mengetik data atau memindai kode QR dari HP pelanggan.
                  </Text>

                  {/* Search input */}
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20 }}>
                    <TextInput
                      style={{
                        flex: 1,
                        borderWidth: 1.2,
                        borderColor: '#F4EAE1',
                        borderRadius: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        fontSize: 13,
                        color: '#2A1C15',
                        backgroundColor: '#FCFAF8',
                      }}
                      placeholder="No. Antrean / Kode Transaksi / Nama / Meja..."
                      placeholderTextColor="#A39081"
                      value={tableOrderSearch}
                      onChangeText={setTableOrderSearch}
                      onSubmitEditing={handleTableOrderSearchSubmit}
                      returnKeyType="search"
                    />
                    <TouchableOpacity
                      onPress={handleTableOrderSearchSubmit}
                      style={{
                        backgroundColor: '#f06209',
                        borderRadius: 10,
                        justifyContent: 'center',
                        alignItems: 'center',
                        paddingHorizontal: 16,
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>Cari</Text>
                    </TouchableOpacity>
                  </View>

                  {loadingTableOrders ? (
                    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                      <ActivityIndicator size="large" color="#f06209" />
                      <Text style={{ fontSize: 13, color: '#A39081', marginTop: 10, fontWeight: '500' }}>Memuat antrean...</Text>
                    </View>
                  ) : (
                    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
                      {pendingTableOrders.length === 0 ? (
                        <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 60 }}>
                          <MaterialCommunityIcons name="silverware-clean" size={60} color="#E2D8D0" />
                          <Text style={{ fontSize: 13, fontWeight: '800', color: '#8A7A71', marginTop: 10 }}>Tidak Ada Antrean Aktif</Text>
                          <Text style={{ fontSize: 11, color: '#A39081', textAlign: 'center', marginTop: 4, paddingHorizontal: 20 }}>
                            Belum ada pesanan QR meja masuk yang bertipe pending saat ini.
                          </Text>
                        </View>
                      ) : (
                        <View style={{ gap: 12 }}>
                          {pendingTableOrders
                            .filter(order => {
                              const q = tableOrderSearch.toLowerCase().trim();
                              if (!q) return true;
                              const queueStr = `#${order.queue_number}`;
                              const txCode = order.transaction_code.toLowerCase();
                              const tableNum = (order.table_number || '').toLowerCase();
                              const noteStr = (order.notes || '').toLowerCase();
                              return queueStr.includes(q) || txCode.includes(q) || tableNum.includes(q) || noteStr.includes(q) || order.queue_number.toString() === q;
                            })
                            .map((order) => {
                              let custName = '';
                              if (order.notes && order.notes.startsWith('Self-Order: ')) {
                                custName = order.notes.replace('Self-Order: ', '');
                              } else {
                                custName = order.notes || 'Pelanggan';
                              }
                              return (
                                <TouchableOpacity
                                  key={order.id}
                                  style={{
                                    padding: 14,
                                    backgroundColor: '#FFF8F4',
                                    borderRadius: 12,
                                    borderWidth: 1.2,
                                    borderColor: '#FED7AA',
                                  }}
                                  onPress={() => loadTableOrder(order)}
                                  activeOpacity={0.8}
                                >
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                    <View style={{ backgroundColor: '#f06209', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 }}>
                                      <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>Antrean #{order.queue_number}</Text>
                                    </View>
                                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#2A1C15' }}>Meja {order.table_number}</Text>
                                  </View>
                                  <Text style={{ fontSize: 14, fontWeight: '800', color: '#2A1C15', marginBottom: 2 }}>{custName}</Text>
                                  <Text style={{ fontSize: 10, color: '#A39081', fontFamily: 'monospace', marginBottom: 8 }}>{order.transaction_code}</Text>
                                  
                                  <View style={{ borderTopWidth: 1, borderColor: '#F5E6DC', borderStyle: 'dashed', paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 11, color: '#8A7A71' }}>{order.items?.length || 0} item</Text>
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#f06209' }}>
                                      Rp {Number(order.total || 0).toLocaleString('id-ID')}
                                    </Text>
                                  </View>
                                </TouchableOpacity>
                              );
                            })}
                        </View>
                      )}
                    </ScrollView>
                  )}
                </View>
              </View>
            </Modal>

            {/* ── MODAL: AI VOICE KASIR ── */}
            <Modal
              visible={aiVoiceModalOpen}
              transparent={true}
              animationType="fade"
              onRequestClose={() => {
                if (isRecordingVoice) stopVoiceRecordingAndSend();
                else setAiVoiceModalOpen(false);
              }}
            >
              <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
                <View style={{ width: '100%', maxWidth: 420, backgroundColor: isDark ? '#1F2937' : '#FFFFFF', borderRadius: 24, padding: 24, alignItems: 'center', elevation: 10 }}>
                  
                  {/* Header */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 16 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#F3E8FF', justifyContent: 'center', alignItems: 'center' }}>
                        <MaterialCommunityIcons name="robot-excited-outline" size={22} color="#8B5CF6" />
                      </View>
                      <View>
                        <Text style={{ fontSize: 16, fontWeight: '800', color: isDark ? '#FFF' : '#111827' }}>Voice Order AI</Text>
                        <Text style={{ fontSize: 11, color: '#6B7280' }}>Bicara Perintah Untuk Tambah Keranjang</Text>
                      </View>
                    </View>
                    <TouchableOpacity onPress={() => setAiVoiceModalOpen(false)} style={{ padding: 6 }}>
                      <MaterialCommunityIcons name="close" size={22} color={isDark ? '#9CA3AF' : '#6B7280'} />
                    </TouchableOpacity>
                  </View>

                  {/* Main Mic Action */}
                  <View style={{ alignItems: 'center', marginVertical: 20 }}>
                    {voiceProcessing ? (
                      <View style={{ alignItems: 'center', gap: 12 }}>
                        <ActivityIndicator size="large" color="#8B5CF6" />
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#8B5CF6' }}>Voice Order AI sedang memproses suara...</Text>
                        <Text style={{ fontSize: 11, color: '#9CA3AF' }}>Mencocokkan produk & kuantitas...</Text>
                      </View>
                    ) : (
                      <View style={{ alignItems: 'center' }}>
                        <Animated.View style={{ transform: [{ scale: micPulseAnim }] }}>
                          <TouchableOpacity
                            onPress={isRecordingVoice ? stopVoiceRecordingAndSend : startVoiceRecording}
                            activeOpacity={0.8}
                            style={{
                              width: 100,
                              height: 100,
                              borderRadius: 50,
                              backgroundColor: isRecordingVoice ? '#EF4444' : '#8B5CF6',
                              justifyContent: 'center',
                              alignItems: 'center',
                              shadowColor: isRecordingVoice ? '#EF4444' : '#8B5CF6',
                              shadowOffset: { width: 0, height: 8 },
                              shadowOpacity: 0.4,
                              shadowRadius: 16,
                              elevation: 8,
                            }}
                          >
                            <MaterialCommunityIcons
                              name={isRecordingVoice ? "stop" : "microphone"}
                              size={46}
                              color="#FFFFFF"
                            />
                          </TouchableOpacity>
                        </Animated.View>

                        <Text style={{ fontSize: 14, fontWeight: '800', color: isRecordingVoice ? '#EF4444' : (isDark ? '#FFF' : '#111827'), marginTop: 16 }}>
                          {isRecordingVoice ? `Mendengarkan... 00:0${voiceTimer}` : 'Tekan Tombol Mic & Bicara'}
                        </Text>
                        <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4, textAlign: 'center', paddingHorizontal: 10 }}>
                          {isRecordingVoice
                            ? 'Tekan tombol lagi jika selesai bicara untuk langsung diproses AI'
                            : 'Contoh ucapan: "Aqua satu", "Teh botol 2, Sampoerna 1"'}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Text fallback input */}
                  <View style={{ width: '100%', marginTop: 12, borderTopWidth: 1, borderTopColor: isDark ? '#374151' : '#E5E7EB', paddingTop: 16 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#6B7280', marginBottom: 8 }}>ATAU KETIK PERINTAH (Teks Manual):</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TextInput
                        style={{
                          flex: 1,
                          backgroundColor: isDark ? '#374151' : '#F3F4F6',
                          borderRadius: 12,
                          paddingHorizontal: 14,
                          paddingVertical: 10,
                          fontSize: 13,
                          color: isDark ? '#FFF' : '#111827',
                        }}
                        placeholder="Contoh: Aqua 2, Sampoerna 1..."
                        placeholderTextColor="#9CA3AF"
                        value={voiceTextPrompt}
                        onChangeText={setVoiceTextPrompt}
                        onSubmitEditing={handleSendVoiceTextPrompt}
                      />
                      <TouchableOpacity
                        onPress={handleSendVoiceTextPrompt}
                        disabled={voiceProcessing || !voiceTextPrompt.trim()}
                        style={{
                          backgroundColor: '#8B5CF6',
                          borderRadius: 12,
                          paddingHorizontal: 16,
                          justifyContent: 'center',
                          alignItems: 'center',
                          opacity: (!voiceTextPrompt.trim() || voiceProcessing) ? 0.5 : 1,
                        }}
                      >
                        <MaterialCommunityIcons name="send" size={18} color="#FFF" />
                      </TouchableOpacity>
                    </View>
                  </View>

                </View>
              </View>
            </Modal>

            {/* ── MODAL: BARCODE SCANNER ── */}
            <Modal
              visible={barcodeScannerOpen}
              animationType="slide"
              onRequestClose={() => setBarcodeScannerOpen(false)}
            >
              <View style={styles.scannerModalContainer}>
                {!cameraPermission ? (
                  <View style={styles.permissionFallback}>
                    <ActivityIndicator size="large" color="#ffffff" />
                  </View>
                ) : !cameraPermission.granted ? (
                  <View style={styles.permissionFallback}>
                    <Text style={{ color: '#ffffff', textAlign: 'center', marginBottom: 20, paddingHorizontal: 40 }}>
                      Aplikasi membutuhkan izin kamera untuk memindai barcode.
                    </Text>
                    <TouchableOpacity
                      onPress={requestCameraPermission}
                      style={[styles.scannerCloseButton, { marginTop: 0 }]}
                    >
                      <Text style={styles.scannerCloseButtonText}>Berikan Izin Kamera</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setBarcodeScannerOpen(false)}
                      style={[styles.scannerCloseButton, { marginTop: 20 }]}
                    >
                      <Text style={styles.scannerCloseButtonText}>Batal</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <CameraView
                    style={StyleSheet.absoluteFillObject}
                    facing={barcodeCameraFacing}
                    enableTorch={barcodeTorchEnabled}
                    onBarcodeScanned={({ data }) => {
                      if (data) {
                        handleBarcodeScanned(data);
                      }
                    }}
                    barcodeScannerSettings={{
                      barcodeTypes: ['qr', 'ean13', 'ean8', 'code128', 'code39', 'upc_a', 'upc_e'] }}
                  >
                    <View style={styles.scannerOverlay}>
                      <View style={styles.scannerTargetBox}>
                        <View style={styles.scannerTargetLine} />
                      </View>
                      <Text style={styles.scannerInstructionText}>
                        Arahkan kamera ke barcode SKU produk
                      </Text>
                      
                      {/* Action buttons row */}
                      <View style={{ flexDirection: 'row', gap: 10, marginHorizontal: 20 }}>
                        {/* Flip Camera Button */}
                        <TouchableOpacity
                          style={[styles.scannerFlipButton, { flex: 1, marginTop: 0 }]}
                          onPress={() => setBarcodeCameraFacing(f => f === 'back' ? 'front' : 'back')}
                        >
                          <MaterialCommunityIcons name="camera-flip-outline" size={20} color="#ffffff" />
                          <Text style={[styles.scannerFlipButtonText, { fontSize: 11 }]}>
                            {barcodeCameraFacing === 'back' ? 'Kamera Depan' : 'Kamera Belakang'}
                          </Text>
                        </TouchableOpacity>
      
                        {/* Toggle Flash/Torch Button */}
                        <TouchableOpacity
                          style={[styles.scannerFlipButton, { flex: 1, marginTop: 0, backgroundColor: barcodeTorchEnabled ? BRAND : '#374151' }]}
                          onPress={() => setBarcodeTorchEnabled(t => !t)}
                        >
                          <MaterialCommunityIcons name={barcodeTorchEnabled ? "flash" : "flash-off"} size={20} color="#ffffff" />
                          <Text style={[styles.scannerFlipButtonText, { fontSize: 11 }]}>
                            {barcodeTorchEnabled ? 'Flash ON' : 'Flash OFF'}
                          </Text>
                        </TouchableOpacity>
                      </View>
      
                      <TouchableOpacity
                        onPress={() => {
                          setBarcodeScannerOpen(false);
                          setBarcodeTorchEnabled(false); // reset
                        }}
                        style={styles.scannerCloseButton}
                      >
                        <Text style={styles.scannerCloseButtonText}>Batal</Text>
                      </TouchableOpacity>
                    </View>
                  </CameraView>
                )}
              </View>
            </Modal>
      
            {/* ── MODAL ABSENSI KARYAWAN ── */}
            <Modal
              visible={attendanceModalVisible}
              animationType="slide"
              transparent={true}
              onRequestClose={() => {
                if (!attCameraActive) {
                  setAttendanceModalVisible(false);
                }
              }}
            >
              <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
                <View style={{ width: '100%', maxWidth: 450, backgroundColor: isDark ? '#1e1e1e' : '#fff', borderRadius: 16, padding: 20 }}>
                  
                  {/* Header Modal */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <Text style={{ fontSize: 18, fontWeight: 'bold', color: textColor }}>Absensi Harian Karyawan</Text>
                    <TouchableOpacity onPress={() => { setAttendanceModalVisible(false); setAttPhoto(null); setAttCameraActive(false); }}>
                      <MaterialCommunityIcons name="close" size={24} color={textColor} />
                    </TouchableOpacity>
                  </View>
      
                  {attLoadingStatus ? (
                    <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                      <ActivityIndicator size="large" color={BRAND} />
                      <Text style={{ marginTop: 10, color: subText, fontSize: 13 }}>Memeriksa status absensi...</Text>
                    </View>
                  ) : !attStatus ? (
                    <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                      <Text style={{ color: '#EF4444', marginBottom: 12 }}>Gagal memuat status absensi.</Text>
                      <TouchableOpacity onPress={fetchTodayAttendanceStatus} style={{ backgroundColor: BRAND, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 }}>
                        <Text style={{ color: '#fff', fontWeight: 'bold' }}>Coba Lagi</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 500 }} contentContainerStyle={{ paddingBottom: 10 }}>
                      {/* Status Card */}
                      <View style={{ backgroundColor: isDark ? '#2c2c2c' : '#F1F5F9', padding: 14, borderRadius: 10, marginBottom: 16 }}>
                        <Text style={{ fontSize: 13, fontWeight: 'bold', color: textColor, marginBottom: 8 }}>
                          Status Hari Ini ({new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })})
                        </Text>
                        
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                          <View>
                            <Text style={{ fontSize: 11, color: subText }}>Clock In</Text>
                            <Text style={{ fontSize: 14, fontWeight: 'bold', color: attStatus?.attendance?.clock_in ? '#10B981' : subText, marginTop: 2 }}>
                              {attStatus?.attendance?.clock_in ? attStatus.attendance.clock_in.substring(0, 5) : 'Belum Absen'}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ fontSize: 11, color: subText }}>Clock Out</Text>
                            <Text style={{ fontSize: 14, fontWeight: 'bold', color: attStatus?.attendance?.clock_out ? '#EF4444' : subText, marginTop: 2 }}>
                              {attStatus?.attendance?.clock_out ? attStatus.attendance.clock_out.substring(0, 5) : 'Belum Absen'}
                            </Text>
                          </View>
                        </View>
                      </View>
      
                      {/* Tampilan Kondisional Berdasarkan Status Absen */}
                      {attStatus?.attendance?.clock_in && attStatus?.attendance?.clock_out ? (
                        /* SUDAH SELESAI ABSEN HARI INI */
                        <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                          <MaterialCommunityIcons name="check-circle" size={64} color="#10B981" />
                          <Text style={{ fontSize: 16, fontWeight: 'bold', color: textColor, marginTop: 12 }}>Absensi Selesai</Text>
                          <Text style={{ fontSize: 13, color: subText, textAlign: 'center', marginTop: 6 }}>
                            Anda telah melakukan absen masuk dan keluar hari ini. Selamat beristirahat!
                          </Text>
                        </View>
                      ) : (
                        /* BUTUH CLOCK-IN ATAU CLOCK-OUT */
                        <View>
                          <Text style={{ fontSize: 13, color: textColor, marginBottom: 12, lineHeight: 18 }}>
                            {attStatus?.attendance?.clock_in 
                              ? 'Silakan lakukan absen keluar (Clock Out) untuk menyelesaikan shift kerja Anda hari ini.'
                              : 'Silakan lakukan absen masuk (Clock In) untuk memulai shift kerja Anda hari ini.'
                            }
                          </Text>
      
                          {/* Persyaratan GPS & Selfie Labels */}
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
                            {attStatus?.require_location && (
                              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
                                <MaterialCommunityIcons name="map-marker" size={14} color="#2563EB" />
                                <Text style={{ fontSize: 11, color: '#2563EB', fontWeight: 'bold', marginLeft: 4 }}>Wajib GPS Aktif</Text>
                              </View>
                            )}
                            {attStatus?.require_selfie && (
                              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF2F2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
                                <MaterialCommunityIcons name="camera" size={14} color={BRAND} />
                                <Text style={{ fontSize: 11, color: BRAND, fontWeight: 'bold', marginLeft: 4 }}>Wajib Selfie Kamera Depan</Text>
                              </View>
                            )}
                          </View>
      
                          {/* Selfie Capture Section */}
                          {attStatus?.require_selfie && (
                            <View style={{ marginBottom: 16 }}>
                              {attPhoto ? (
                                <View style={{ alignItems: 'center' }}>
                                  <Image source={{ uri: attPhoto }} style={{ width: '100%', height: 240, borderRadius: 12, backgroundColor: '#000' }} resizeMode="cover" />
                                  <TouchableOpacity 
                                    onPress={() => setAttPhoto(null)} 
                                    style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#EF4444', borderRadius: 8 }}
                                  >
                                    <MaterialCommunityIcons name="refresh" size={16} color="#fff" />
                                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold', marginLeft: 4 }}>Ambil Ulang</Text>
                                  </TouchableOpacity>
                                </View>
                              ) : attCameraActive ? (
                                <View style={{ height: 300, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000', position: 'relative' }}>
                                  <CameraView
                                    style={StyleSheet.absoluteFillObject}
                                    facing="front"
                                    ref={attCameraRef}
                                  />
                                  {/* Capture Button Container overlay */}
                                  <View style={{ position: 'absolute', bottom: 16, left: 0, right: 0, alignItems: 'center' }}>
                                    <TouchableOpacity
                                      onPress={async () => {
                                        if (attCameraRef.current) {
                                          try {
                                            const photo = await attCameraRef.current.takePictureAsync({ quality: 0.8 });
                                            const manipResult = await ImageManipulator.manipulateAsync(
                                              photo.uri,
                                              [{ resize: { width: 800 } }],
                                              { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
                                            );
                                            setAttPhoto(manipResult.uri);
                                            setAttCameraActive(false);
                                          } catch (err) {
                                            console.log('Failed capturing photo:', err);
                                            showAlert('Error', 'Gagal mengambil gambar.');
                                          }
                                        }
                                      }}
                                      style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff', borderWidth: 4, borderColor: BRAND, justifyContent: 'center', alignItems: 'center' }}
                                    >
                                      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: BRAND }} />
                                    </TouchableOpacity>
                                  </View>
                                </View>
                              ) : (
                                <TouchableOpacity 
                                  onPress={() => setAttCameraActive(true)}
                                  style={{ height: 160, borderWidth: 1.5, borderColor: borderC, borderStyle: 'dashed', borderRadius: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: isDark ? '#2c2c2c' : '#F8FAFC' }}
                                >
                                  <MaterialCommunityIcons name="camera-plus-outline" size={36} color={BRAND} />
                                  <Text style={{ fontSize: 13, fontWeight: 'bold', color: textColor, marginTop: 8 }}>Buka Kamera Selfie</Text>
                                  <Text style={{ fontSize: 11, color: subText, marginTop: 2 }}>Ambil foto wajah Anda sekarang</Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          )}
      
                          {/* Submit Button */}
                          <TouchableOpacity
                            onPress={attStatus?.attendance?.clock_in ? handleClockOut : handleClockIn}
                            disabled={attSubmitting || (attStatus?.require_selfie && !attPhoto)}
                            style={{
                              backgroundColor: attStatus?.attendance?.clock_in ? '#EF4444' : '#10B981',
                              paddingVertical: 14,
                              borderRadius: 10,
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: (attStatus?.require_selfie && !attPhoto) ? 0.6 : 1,
                              flexDirection: 'row',
                              gap: 6
                            }}
                          >
                            {attSubmitting ? (
                              <ActivityIndicator size="small" color="#fff" />
                            ) : (
                              <>
                                <MaterialCommunityIcons name="fingerprint" size={20} color="#fff" />
                                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>
                                  {attStatus?.attendance?.clock_in ? 'Clock Out (Absen Keluar)' : 'Clock In (Absen Masuk)'}
                                </Text>
                              </>
                            )}
                          </TouchableOpacity>
                        </View>
                      )}
                    </ScrollView>
                  )}
                </View>
              </View>
            </Modal>
      
            {/* Scanned product success brief alert toast */}
            {scanSuccessVisible && (
              <View style={{
                position: 'absolute',
                top: '40%',
                left: '10%',
                right: '10%',
                backgroundColor: 'rgba(42, 28, 21, 0.95)',
                borderRadius: 16,
                paddingVertical: 20,
                paddingHorizontal: 24,
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 9999 }}>
                <MaterialCommunityIcons name="check-circle" size={40} color="#10B981" style={{ marginBottom: 10 }} />
                <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '800', textAlign: 'center' }}>
                  Berhasil Di-scan
                </Text>
                <Text style={{ color: '#E5E7EB', fontSize: 13, fontWeight: '600', marginTop: 6, textAlign: 'center' }}>
                  {scannedProductName}
                </Text>
              </View>
            )}
      
            {/* ── CUSTOM ADDED TO CART TOAST ── */}
            {toastVisible && (
              <Animated.View style={{
                position: 'absolute',
                top: Platform.OS === 'ios' ? 100 : 80,
                alignSelf: 'center',
                backgroundColor: 'rgba(42, 28, 21, 0.95)',
                borderRadius: 30,
                paddingVertical: 10,
                paddingHorizontal: 20,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                zIndex: 99999,
                opacity: toastOpacity,
                transform: [
                  { translateY: toastOpacity.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-20, 0]
                    })
                  }
                ] }}>
                <MaterialCommunityIcons name="check-circle" size={18} color="#10B981" />
                <Text style={{ color: '#FFF', fontSize: 13, fontWeight: '800' }}>{toastMessage}</Text>
              </Animated.View>
            )}
      
      
      
            {/* ── FLYING ITEMS ANIMATION LAYER ── */}
            {flyingItems.map(item => (
              <Animated.View
                key={item.id}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  zIndex: 999999,
                  opacity: item.opacity,
                  transform: [
                    { translateX: item.x },
                    { translateY: item.y },
                    { scale: item.scale }
                  ]
                }}
                pointerEvents="none"
              >
                <View style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: '#f06209',
                  justifyContent: 'center',
                  alignItems: 'center' }}>
                  <MaterialCommunityIcons name="cart-plus" size={18} color="#FFF" />
                </View>
              </Animated.View>
            ))}
            {/* ── MODAL: TRANSAKSI MANUAL / CUSTOM ITEM ── */}
            <Modal visible={manualTxModalVisible} animationType="slide" transparent>
              <View style={styles.modalOverlay}>
                <View style={[styles.modalSheet, { maxHeight: '90%', height: 460 }]}>
                  <View style={styles.modalHandle} />
                  
                  {/* Header */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, width: '100%' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <MaterialCommunityIcons name="keyboard-outline" size={24} color={BRAND} />
                      <Text style={[styles.modalTitle, { marginBottom: 0 }]}>Transaksi Manual (Custom Item)</Text>
                    </View>
                    <TouchableOpacity onPress={() => setManualTxModalVisible(false)} style={{ padding: 4 }}>
                      <MaterialCommunityIcons name="close" size={24} color="#5C4A41" />
                    </TouchableOpacity>
                  </View>

                  <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1, width: '100%' }}>
                    {/* Input: Nama Item / Keterangan */}
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#5C4A41', marginBottom: 6 }}>Nama Item / Keterangan</Text>
                    <View style={[styles.searchWrap, { marginHorizontal: 0, marginBottom: 16, width: '100%', height: 48 }]}>
                      <MaterialCommunityIcons name="pencil-outline" size={20} color="#A39081" style={styles.searchIcon} />
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Contoh: Nasi Goreng Spesial, Jasa Service"
                        placeholderTextColor="#CDBEB3"
                        value={manualItemName}
                        onChangeText={setManualItemName}
                      />
                    </View>

                    {/* Row: Harga Jual & Harga Modal */}
                    <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#5C4A41', marginBottom: 6 }}>Harga Jual Satuan (Rp)</Text>
                        <View style={[styles.searchWrap, { marginHorizontal: 0, marginBottom: 0, height: 48, paddingLeft: 12 }]}>
                          <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#5C4A41', marginRight: 4 }}>Rp</Text>
                          <TextInput
                            style={styles.searchInput}
                            placeholder="0"
                            placeholderTextColor="#CDBEB3"
                            keyboardType="numeric"
                            value={manualItemPrice}
                            onChangeText={(text) => {
                              const clean = text.replace(/\D/g, '');
                              setManualItemPrice(clean ? Number(clean).toLocaleString('id-ID') : '');
                            }}
                          />
                        </View>
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#5C4A41', marginBottom: 6 }}>Harga Modal Satuan (Rp)</Text>
                        <View style={[styles.searchWrap, { marginHorizontal: 0, marginBottom: 0, height: 48, paddingLeft: 12 }]}>
                          <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#5C4A41', marginRight: 4 }}>Rp</Text>
                          <TextInput
                            style={styles.searchInput}
                            placeholder="0 (opsional)"
                            placeholderTextColor="#CDBEB3"
                            keyboardType="numeric"
                            value={manualItemBasePrice}
                            onChangeText={(text) => {
                              const clean = text.replace(/\D/g, '');
                              setManualItemBasePrice(clean ? Number(clean).toLocaleString('id-ID') : '');
                            }}
                          />
                        </View>
                      </View>
                    </View>

                    {/* Input: Qty */}
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#5C4A41', marginBottom: 6 }}>Jumlah (Qty)</Text>
                    <View style={[styles.searchWrap, { marginHorizontal: 0, marginBottom: 20, width: '100%', height: 48 }]}>
                      <MaterialCommunityIcons name="numeric" size={20} color="#A39081" style={styles.searchIcon} />
                      <TextInput
                        style={styles.searchInput}
                        placeholder="1"
                        placeholderTextColor="#CDBEB3"
                        keyboardType="numeric"
                        value={manualItemQty}
                        onChangeText={(text) => setManualItemQty(text.replace(/\D/g, ''))}
                      />
                    </View>

                    {/* Action Button */}
                    <TouchableOpacity
                      onPress={handleAddManualItem}
                      style={{
                        backgroundColor: BRAND,
                        paddingVertical: 14,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginTop: 10
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>Tambahkan ke Keranjang</Text>
                    </TouchableOpacity>
                  </ScrollView>
                </View>
              </View>
            </Modal>
      </>
    );
  };

  if (!isTablet && activeMobileView === 'cart') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: isDark ? '#1C1917' : '#FDFCFB' }}>
        <StatusBar style={isDark ? "light" : "dark"} />
        {/* Header */}
        <View style={[styles.header, overrideStyles.header]}>
          <View style={styles.headerLeft}>
            <TouchableOpacity onPress={() => setActiveMobileView('catalog')} style={styles.backBtn} activeOpacity={0.7}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={themePrimary} />
            </TouchableOpacity>
            <Text style={[styles.branchTitle, overrideStyles.branchTitle]}>Detail Pesanan</Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity onPress={clearCart} style={[styles.clearBtn, overrideStyles.clearBtn]} activeOpacity={0.7}>
              <MaterialCommunityIcons name="trash-can-outline" size={22} color="#EF4444" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Cart items list */}
        <ScrollView style={{ flex: 1, padding: 20 }} showsVerticalScrollIndicator={false}>
          {cart.map((item) => (
            <View key={item.key} style={styles.cartItemRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cartItemName}>{item.name}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                  <Text style={[styles.cartItemPrice, { marginTop: 0 }]}>{formatCurrency(item.unit_price)} / {item.unit || 'pcs'}</Text>
                  {!!(item.wholesale_price && item.quantity >= item.wholesale_min_qty) && (
                    <View style={{ backgroundColor: '#E6F7FF', borderColor: '#91D5FF', borderWidth: 1, borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 }}>
                      <Text style={{ fontSize: 9, color: '#1890FF', fontWeight: 'bold' }}>Grosir</Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={styles.qtyControls}>
                <TouchableOpacity onPress={() => updateQty(item.key, item.quantity - 1)} style={styles.qtyBtn}>
                  <MaterialCommunityIcons name="minus" size={16} color={themePrimary} />
                </TouchableOpacity>
                <Text style={styles.qtyText}>{item.quantity} {item.unit || 'pcs'}</Text>
                <TouchableOpacity onPress={() => updateQty(item.key, item.quantity + 1)} style={styles.qtyBtn}>
                  <MaterialCommunityIcons name="plus" size={16} color={themePrimary} />
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {/* FnB Order Type and Table Selection */}
          {storeSettings?.settings?.business_type === 'fnb' && (
            <View style={[styles.fnbBox, { marginTop: 12 }]}>
              <Text style={styles.sectionLabel}>TIPE PESANAN</Text>
              <View style={styles.fnbTypeRow}>
                <TouchableOpacity
                  onPress={() => setOrderType('dine_in')}
                  style={[styles.fnbTypeBtn, orderType === 'dine_in' && styles.fnbTypeBtnActive]}
                >
                  <Text style={[styles.fnbTypeText, orderType === 'dine_in' && styles.fnbTypeTextActive]}>Dine In</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setOrderType('takeaway');
                    setTableNumber('');
                  }}
                  style={[styles.fnbTypeBtn, orderType === 'takeaway' && styles.fnbTypeBtnActive]}
                >
                  <Text style={[styles.fnbTypeText, orderType === 'takeaway' && styles.fnbTypeTextActive]}>Takeaway</Text>
                </TouchableOpacity>
              </View>
              {orderType === 'dine_in' && (
                <View style={{ marginTop: 8 }}>
                  <Text style={styles.inputLabelSmall}>NOMOR MEJA</Text>
                  <TouchableOpacity
                    onPress={() => setTableModalVisible(true)}
                    style={{
                      height: 40,
                      borderWidth: 1.2,
                      borderColor: tableNumber ? BRAND : '#F4EAE1',
                      borderRadius: 8,
                      paddingHorizontal: 12,
                      backgroundColor: tableNumber ? '#FDF6F0' : '#FFF',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between' }}
                    activeOpacity={0.7}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <MaterialCommunityIcons 
                        name="table-chair" 
                        size={18} 
                        color={tableNumber ? BRAND : '#A39081'} 
                      />
                      <Text style={{ 
                        fontSize: 13, 
                        fontWeight: '700', 
                        color: tableNumber ? '#2A1C15' : '#A39081' 
                      }}>
                        {tableNumber ? `Meja ${tableNumber}` : 'Pilih Nomor Meja'}
                      </Text>
                    </View>
                    {tableNumber ? (
                      <TouchableOpacity 
                        onPress={(e) => { e.stopPropagation(); setTableNumber(''); }}
                        style={{ padding: 4 }}
                      >
                        <MaterialCommunityIcons name="close-circle" size={16} color="#A39081" />
                      </TouchableOpacity>
                    ) : (
                      <MaterialCommunityIcons name="chevron-down" size={18} color="#A39081" />
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Member panel */}
          <View style={[styles.memberBox, { marginTop: 12 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.sectionLabel}>MEMBER</Text>
              <TouchableOpacity onPress={() => setMemberModalVisible(true)}>
                <Text style={styles.linkText}>{member ? 'Ganti Member' : 'Cari Member'}</Text>
              </TouchableOpacity>
            </View>
            {member && (
              <View style={{ marginTop: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={styles.memberTag}>
                    <MaterialCommunityIcons name="account-star" size={16} color={BRAND} />
                    <Text style={styles.memberTagName}>{member.name} ({Math.round(Number(member.total_points || 0)).toLocaleString('id-ID')} Poin)</Text>
                  </View>
                  {pointConfig?.is_enabled && pointConfig?.allow_redeem && Number(member.total_points || 0) > 0 && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#5C4A41' }}>Gunakan Poin</Text>
                      <Switch
                        value={usePoints}
                        onValueChange={(val) => handleToggleUsePoints(val)}
                        trackColor={{ false: '#E6D8CE', true: BRAND }}
                        thumbColor={usePoints ? '#fff' : '#f4f3f4'}
                      />
                    </View>
                  )}
                </View>

                {usePoints && maxPointsAllowed > 0 && (
                  <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F9F6F4', padding: 8, borderRadius: 8 }}>
                    <Text style={{ fontSize: 11, color: '#8C7A6F', fontWeight: '500' }}>Tukarkan Poin:</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => setPointsRedeemed(Math.max(1, pointsRedeemed - 1))}
                        style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#E6D8CE', justifyContent: 'center', alignItems: 'center' }}
                      >
                        <MaterialCommunityIcons name="minus" size={16} color="#5C4A41" />
                      </TouchableOpacity>
                      <TextInput
                        keyboardType="numeric"
                        value={String(pointsRedeemed)}
                        onChangeText={(val) => {
                          const num = parseInt(val.replace(/[^0-9]/g, ''), 10) || 0;
                          setPointsRedeemed(Math.min(maxPointsAllowed, num));
                        }}
                        style={{ width: 60, height: 28, borderWidth: 1, borderColor: '#D4C3B3', borderRadius: 4, textAlign: 'center', fontSize: 12, backgroundColor: '#fff', color: '#5C4A41', padding: 0 }}
                      />
                      <TouchableOpacity
                        onPress={() => setPointsRedeemed(Math.min(maxPointsAllowed, pointsRedeemed + 1))}
                        style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#E6D8CE', justifyContent: 'center', alignItems: 'center' }}
                      >
                        <MaterialCommunityIcons name="plus" size={16} color="#5C4A41" />
                      </TouchableOpacity>
                    </View>
                    <Text style={{ fontSize: 11, color: BRAND, fontWeight: '700' }}>
                      -{formatCurrency(Math.min(pointsRedeemed, maxPointsAllowed) * (pointConfig?.redeem_rate || 1000))}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Pricing summary */}
          <View style={[styles.summaryBox, { marginTop: 16, borderTopWidth: 0, paddingHorizontal: 0, paddingBottom: 40 }]}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryValue}>{formatCurrency(subtotal)}</Text>
            </View>
            {totalDiscount > 0 && (
              <View style={styles.summaryRow}>
                <Text style={[styles.summaryLabel, { color: '#EF4444' }]}>Diskon</Text>
                <Text style={[styles.summaryValue, { color: '#EF4444' }]}>-{formatCurrency(totalDiscount)}</Text>
              </View>
            )}
            {taxAmount > 0 && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>{taxLabel} ({taxRate}%)</Text>
                <Text style={styles.summaryValue}>+{formatCurrency(taxAmount)}</Text>
              </View>
            )}
            {pointValue > 0 && (
              <View style={styles.summaryRow}>
                <Text style={[styles.summaryLabel, { color: BRAND }]}>Poin Ditukar</Text>
                <Text style={[styles.summaryValue, { color: BRAND }]}>-{formatCurrency(pointValue)}</Text>
              </View>
            )}
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <Text style={styles.grandTotalLabel}>TOTAL AKHIR</Text>
              <Text style={styles.grandTotalValue}>{formatCurrency(grandTotal)}</Text>
            </View>

            <TouchableOpacity
              onPress={() => setActiveMobileView('payment')}
              style={[styles.payBtn, { marginTop: 16 }, getThemeBtnStyle(true)]}
              activeOpacity={0.85}
            >
              <MaterialCommunityIcons name="credit-card-outline" size={20} color={getThemeBtnTextStyle(true).color} />
              <Text style={[styles.payBtnText, getThemeBtnTextStyle(true)]}>Bayar Sekarang ({formatCurrency(grandTotal)})</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* ── CUSTOM ADDED TO CART TOAST ── */}
        {toastVisible && (
          <Animated.View style={{
            position: 'absolute',
            top: Platform.OS === 'ios' ? 100 : 80,
            alignSelf: 'center',
            backgroundColor: 'rgba(42, 28, 21, 0.95)',
            borderRadius: 30,
            paddingVertical: 10,
            paddingHorizontal: 20,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            zIndex: 99999,
            opacity: toastOpacity,
            transform: [
              { translateY: toastOpacity.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-20, 0]
                })
              }
            ] }}>
            <MaterialCommunityIcons name="check-circle" size={18} color="#10B981" />
            <Text style={{ color: '#FFF', fontSize: 13, fontWeight: '800' }}>{toastMessage}</Text>
          </Animated.View>
        )}

        {/* ── FLYING ITEMS ANIMATION LAYER ── */}
        {flyingItems.map(item => (
          <Animated.View
            key={item.id}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              zIndex: 999999,
              opacity: item.opacity,
              transform: [
                { translateX: item.x },
                { translateY: item.y },
                { scale: item.scale }
              ]
            }}
            pointerEvents="none"
          >
            <View style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: '#f06209',
              justifyContent: 'center',
              alignItems: 'center' }}>
              <MaterialCommunityIcons name="cart-plus" size={18} color="#FFF" />
            </View>
          </Animated.View>
        ))}
        {renderModalsAndOverlays()}
      </SafeAreaView>
    );
  }

  if (!isTablet && activeMobileView === 'payment') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: isDark ? '#1C1917' : '#FDFCFB' }}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          {/* Header */}
          <View style={[styles.header, overrideStyles.header]}>
            <View style={styles.headerLeft}>
              <TouchableOpacity onPress={() => setActiveMobileView('cart')} style={styles.backBtn} activeOpacity={0.7}>
                <MaterialCommunityIcons name="arrow-left" size={24} color={themePrimary} />
              </TouchableOpacity>
              <Text style={[styles.branchTitle, overrideStyles.branchTitle]}>Selesaikan Pembayaran</Text>
            </View>
          </View>

          {/* Grand Total */}
          <View style={styles.payTotalBox}>
            <Text style={styles.payTotalLabel}>TOTAL PEMBAYARAN</Text>
            <Text style={styles.payTotalValue}>{formatCurrency(grandTotal)}</Text>
          </View>

          {/* Payment method selector */}
          <View style={styles.payMethodRow}>
            {[
              { key: 'cash', label: 'Tunai', icon: 'cash', active: true },
              { key: 'qris', label: 'QRIS', icon: 'qrcode', active: storeSettings?.settings?.payment_qris_manual_active },
              { key: 'bank_transfer', label: 'Transfer', icon: 'bank', active: storeSettings?.settings?.payment_bank_active },
              { key: 'qris_ipaymu', label: 'QRIS Duitku', icon: 'qrcode-scan', active: storeSettings?.settings?.payment_ipaymu_active },
              { key: 'qris_shared', label: 'QRIS Terpusat', icon: 'qrcode-scan', active: storeSettings?.qris_status === 'approved' && storeSettings?.has_shared_qris && storeSettings?.settings?.payment_qris_shared_active },
              { key: 'kasbon', label: 'Kasbon', icon: 'account-clock', active: true },
            ].filter(m => m.active || m.key === 'cash').map((m) => {
              const isActive = paymentMethod === m.key;
              return (
                <TouchableOpacity
                  key={m.key}
                  onPress={() => {
                    if (m.key === 'kasbon') {
                      if (!hasKasbon) {
                        showAlert(
                          'Fitur Terkunci',
                          'Fitur Kasbon (Piutang Customer) memerlukan lisensi paket aktif yang mendukung modul ini. Silakan hubungi Admin atau upgrade paket Anda.'
                        );
                        return;
                      }
                      if (!member) {
                        showAlert(
                          'Pilih Member',
                          'Metode pembayaran Kasbon hanya dapat digunakan jika member terpilih.'
                        );
                        return;
                      }
                    }
                    setPaymentMethod(m.key as any);
                  }}
                  style={[styles.payMethodBtn, isActive && styles.payMethodBtnActive]}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name={m.icon as any} size={22} color={isActive ? '#fff' : '#A39081'} />
                  <Text style={[styles.payMethodBtnText, isActive && styles.payMethodBtnTextActive]} numberOfLines={1}>{m.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Cash input layout */}
          {paymentMethod === 'cash' && (
            <View style={{ flex: 1 }}>
              {/* Cash display */}
              <View style={styles.payCashDisplay}>
                <Text style={styles.payCashLabel}>UANG DITERIMA</Text>
                <View style={styles.payCashRow}>
                  <Text style={styles.payCashPrefix}>Rp</Text>
                  <Text style={[styles.payCashAmount, { color: cashInput ? '#2A1C15' : '#CDBEB3' }]}>
                    {cashInput ? Number(cashInput.replace(/\D/g, '')).toLocaleString('id-ID') : '0'}
                  </Text>
                </View>
              </View>

              {/* Quick amount chips */}
              <View style={styles.payQuickRow}>
                {[{ label: 'Pas', value: grandTotal }, { label: '20rb', value: 20000 }, { label: '50rb', value: 50000 }, { label: '100rb', value: 100000 }].map((q) => (
                  <TouchableOpacity key={q.label} onPress={() => handleQuickCash(q.value)} delayPressIn={0} style={styles.payQuickBtn} activeOpacity={0.75}>
                    <Text style={styles.payQuickBtnText}>{q.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Kembalian — muncul segera saat ada input (tampil perubahan real-time) */}
              {parsedCashInput > 0 && (
                <View style={[styles.payChangeBox, change < 0 && { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' }]}>
                  <Text style={[styles.payChangeLabel, change < 0 && { color: '#991B1B' }]}>
                    {change < 0 ? 'KURANG' : 'KEMBALIAN'}
                  </Text>
                  <Text style={[styles.payChangeValue, change < 0 && { color: '#EF4444' }]}>
                    {formatCurrency(change)}
                  </Text>
                </View>
              )}

              {/* Numpad + Action buttons */}
              <View style={styles.payNumpadArea}>
                {/* Number grid */}
                <View style={{ flex: 3 }}>
                  {[
                    ['1', '2', '3'],
                    ['4', '5', '6'],
                    ['7', '8', '9'],
                    ['00', '0', '000'],
                  ].map((row, ri) => (
                    <View key={ri} style={styles.payNumpadRow}>
                      {row.map((val) => (
                        <TouchableOpacity
                          key={val}
                          onPress={() => handleNumpadPress(val)}
                          delayPressIn={0}
                          style={styles.payNumpadBtn}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.payNumpadBtnText}>{val}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ))}
                </View>

                {/* Right col: Backspace & Check */}
                <View style={{ flex: 1, gap: 2 }}>
                  <TouchableOpacity
                    onPress={() => handleNumpadPress('DEL')}
                    delayPressIn={0}
                    style={styles.payActionBtnDel}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons name="backspace-outline" size={24} color="#5C4A41" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleNumpadPress('C')}
                    delayPressIn={0}
                    style={styles.payActionBtnClear}
                    activeOpacity={0.7}
                  >
                    <Text style={{ fontSize: 20, fontWeight: '900', color: '#EF4444' }}>C</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleCheckout}
                    disabled={paying}
                    style={[
                      styles.payActionBtnPay,
                      { backgroundColor: themePrimary, flex: 2 },
                      btnStyle === 'rounded' && { borderRadius: 999 }
                    ]}
                    activeOpacity={0.8}
                  >
                    {paying ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <>
                        <MaterialCommunityIcons name="check" size={26} color="#fff" />
                        <Text style={{ color: '#fff', fontSize: 13, fontWeight: '900', marginTop: 4 }}>SELESAI</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {paymentMethod !== 'cash' && (
            <View style={{ flex: 1, padding: 24, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
              <MaterialCommunityIcons
                name={
                  paymentMethod === 'qris'
                    ? 'qrcode'
                    : paymentMethod === 'qris_ipaymu' || paymentMethod === 'qris_shared'
                    ? 'qrcode-scan'
                    : paymentMethod === 'kasbon'
                    ? 'account-clock-outline'
                    : 'bank'
                }
                size={72}
                color={themePrimary}
              />
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#2A1C15', textAlign: 'center' }}>
                Pembayaran menggunakan {
                  paymentMethod === 'qris'
                    ? 'QRIS Manual'
                    : paymentMethod === 'qris_ipaymu' || paymentMethod === 'qris_shared'
                    ? 'QRIS Otomatis'
                    : paymentMethod === 'kasbon'
                    ? 'Kasbon (Piutang)'
                    : 'Transfer Bank'
                }
              </Text>
              {paymentMethod === 'kasbon' ? (
                <View style={{ backgroundColor: '#FFF5F0', padding: 12, borderRadius: 8, width: '100%', borderWidth: 1, borderColor: '#FFD3B6', gap: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#B24500' }}>KASBON ATAS NAMA MEMBER:</Text>
                  <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#2A1C15' }}>{member?.name}</Text>
                  <Text style={{ fontSize: 12, color: '#5C4A41' }}>Telp: {member?.phone || '-'}</Text>
                  <Text style={{ fontSize: 12, color: '#5C4A41' }}>Poin Saat Ini: {member?.total_points || 0}</Text>
                </View>
              ) : (
                <Text style={{ fontSize: 13, color: '#8A7A71', textAlign: 'center', marginHorizontal: 20 }}>
                  Pastikan pembayaran pelanggan telah diterima sebelum menyelesaikan transaksi.
                </Text>
              )}
              <TouchableOpacity
                onPress={handleCheckout}
                disabled={paying}
                style={[{ width: '100%', height: 48, justifyContent: 'center', alignItems: 'center', marginTop: 24 }, getThemeBtnStyle(true)]}
                activeOpacity={0.85}
              >
                {paying ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={[{ fontSize: 14, fontWeight: '900' }, getThemeBtnTextStyle(true)]}>
                    Konfirmasi Pembayaran
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </KeyboardAvoidingView>

        {/* ── CUSTOM ADDED TO CART TOAST ── */}
        {toastVisible && (
          <Animated.View style={{
            position: 'absolute',
            top: Platform.OS === 'ios' ? 100 : 80,
            alignSelf: 'center',
            backgroundColor: 'rgba(42, 28, 21, 0.95)',
            borderRadius: 30,
            paddingVertical: 10,
            paddingHorizontal: 20,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            zIndex: 99999,
            opacity: toastOpacity,
            transform: [
              { translateY: toastOpacity.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-20, 0]
                })
              }
            ] }}>
            <MaterialCommunityIcons name="check-circle" size={18} color="#10B981" />
            <Text style={{ color: '#FFF', fontSize: 13, fontWeight: '800' }}>{toastMessage}</Text>
          </Animated.View>
        )}

        {/* ── FLYING ITEMS ANIMATION LAYER ── */}
        {flyingItems.map(item => (
          <Animated.View
            key={item.id}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              zIndex: 999999,
              opacity: item.opacity,
              transform: [
                { translateX: item.x },
                { translateY: item.y },
                { scale: item.scale }
              ]
            }}
            pointerEvents="none"
          >
            <View style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: '#f06209',
              justifyContent: 'center',
              alignItems: 'center' }}>
              <MaterialCommunityIcons name="cart-plus" size={18} color="#FFF" />
            </View>
          </Animated.View>
        ))}
        {renderModalsAndOverlays()}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: isDark ? '#1C1917' : '#FDFCFB' }}>
      <View style={[styles.root, overrideStyles.root]}>
        <StatusBar style={isDark ? "light" : "dark"} />

      {/* ── HEADER KASIR ── */}
      <View style={[
        styles.header, 
        overrideStyles.header, 
        !isTablet && { height: 52, paddingHorizontal: 12 }
      ]}>
        <View style={[styles.headerLeft, !isTablet && { gap: 8, flexShrink: 1 }]}>
          {!user?.branch_id && (
            <TouchableOpacity 
              onPress={() => router.replace('/(tabs)')} 
              style={{ marginRight: !isTablet ? 4 : 8, padding: 4 }} 
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="arrow-left" size={!isTablet ? 20 : 26} color={themePrimary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity 
            onPress={() => setCloseModalVisible(true)} 
            style={[
              styles.backBtn, 
              isDark && { backgroundColor: '#3a2b2b' },
              !isTablet && { width: 34, height: 34, borderRadius: 8 }
            ]} 
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="power" size={!isTablet ? 18 : 24} color="#EF4444" />
          </TouchableOpacity>
          <View style={{ flexShrink: 1 }}>
            <Text 
              style={[
                styles.branchTitle, 
                overrideStyles.branchTitle, 
                !isTablet && { fontSize: 13, lineHeight: 16 }
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {register?.branch?.name || 'Kasir Outlet'}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 1 }}>
              {showCashierName && isTablet && (
                <Text style={[styles.cashierName, overrideStyles.cashierName]}>
                  Operator: {user?.name || 'Kasir'}
                </Text>
              )}
              <View style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: isOffline ? '#F59E0B' : '#10B981',
                marginLeft: (showCashierName && isTablet) ? 8 : 0,
                marginRight: 4
              }} />
              <Text style={{ fontSize: 9, fontWeight: '700', color: isOffline ? '#F59E0B' : '#10B981' }}>
                {isOffline ? 'Offline' : 'Online'}
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.headerRight, !isTablet && { gap: 6 }]}>
          {(user?.role === 'employee' || user?.roles?.includes('employee')) && attStatus?.require_attendance && (
            <TouchableOpacity
              onPress={() => {
                setAttendanceModalVisible(true);
                fetchTodayAttendanceStatus();
              }}
              style={[
                styles.clearBtn, 
                overrideStyles.clearBtn, 
                { borderColor: BRAND, borderWidth: 1 },
                !isTablet && { width: 34, height: 34, borderRadius: 8 }
              ]}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="clock-outline" size={!isTablet ? 18 : 24} color={BRAND} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => {
              setLookupModalVisible(true);
              fetchLookupProducts('');
            }}
            style={[
              styles.clearBtn, 
              overrideStyles.clearBtn,
              !isTablet && { width: 34, height: 34, borderRadius: 8 }
            ]}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="tag-text-outline" size={!isTablet ? 18 : 24} color={textColor} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setHistoryModalVisible(true);
              fetchOrders();
            }}
            style={[
              styles.clearBtn, 
              overrideStyles.clearBtn,
              !isTablet && { width: 34, height: 34, borderRadius: 8 }
            ]}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="history" size={!isTablet ? 18 : 24} color={textColor} />
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={clearCart} 
            style={[
              styles.clearBtn, 
              overrideStyles.clearBtn,
              !isTablet && { width: 34, height: 34, borderRadius: 8 }
            ]} 
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="trash-can-outline" size={!isTablet ? 18 : 22} color={isDark ? subText : '#A39081'} />
          </TouchableOpacity>
        </View>
      </View>


      {offlineQueue.length > 0 && (
        <TouchableOpacity
          onPress={() => {
            setHistoryModalVisible(true);
            fetchOrders();
          }}
          style={{
            backgroundColor: isOffline ? '#FEF3C7' : '#ECFDF5',
            paddingVertical: 8,
            paddingHorizontal: 16,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottomWidth: 1,
            borderBottomColor: isOffline ? '#FCD34D' : '#A7F3D0' }}
          activeOpacity={0.9}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <MaterialCommunityIcons
              name={isOffline ? 'cloud-off-outline' : 'cloud-sync-outline'}
              size={20}
              color={isOffline ? '#D97706' : '#059669'}
              style={{ marginRight: 8 }}
            />
            <Text style={{ fontSize: 13, fontWeight: '600', color: isOffline ? '#B45309' : '#047857', flex: 1 }}>
              {isOffline
                ? `Mode Offline: ${offlineQueue.length} transaksi tertunda belum diunggah.`
                : `Terhubung internet: ${offlineQueue.length} transaksi siap disinkronkan.`}
            </Text>
          </View>
          {!isOffline && (
            <View style={{
              backgroundColor: '#059669',
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 6 }}>
              <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '700' }}>Sinkronkan</Text>
            </View>
          )}
        </TouchableOpacity>
      )}

      {/* ── MAIN CONTENT ── */}
      <View style={styles.mainContainer}>
        {/* Left Side: Product Grid */}
        <View style={[styles.productsSide, isTablet ? { flex: 0.65 } : { flex: 1 }]}>
          {/* Tab Switch POS & PPOB */}
          {/* {storeSettings?.ppob_enabled !== false && (
            <View style={[styles.tabSwitchContainer, isDark && { backgroundColor: '#2c2c2c' }]}>
              <TouchableOpacity
                onPress={() => setActiveView('register')}
                style={[
                  styles.tabSwitchBtn, 
                  activeView === 'register' && styles.tabSwitchBtnActive,
                  activeView === 'register' && { backgroundColor: themePrimary }
                ]}
              >
                <Text style={[styles.tabSwitchText, activeView === 'register' && { color: '#ffffff' }]}>Menu POS</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (isOffline) {
                    showAlert(
                      'Mode Offline',
                      'Layanan PPOB tidak tersedia dalam mode offline. Silakan sambungkan perangkat Anda ke internet.'
                    );
                    return;
                  }
                  setActiveView('ppob');
                  fetchPpobCategories();
                  fetchPpobBalance();
                }}
                style={[
                  styles.tabSwitchBtn, 
                  activeView === 'ppob' && styles.tabSwitchBtnActive,
                  activeView === 'ppob' && { backgroundColor: themePrimary }
                ]}
              >
                <Text style={[styles.tabSwitchText, activeView === 'ppob' && { color: '#ffffff' }]}>Tagihan PPOB</Text>
              </TouchableOpacity>
            </View>
          )} */}

          {activeView === 'register' ? (
            <View style={{ flex: 1 }}>
               {/* Search bar & Camera Scan Row */}
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: storeSettings?.settings?.business_type === 'fnb' && !isTablet ? 6 : 12, paddingHorizontal: 2, gap: 10 }}>
                <View style={[styles.searchWrap, overrideStyles.searchWrap, { flex: 1, marginBottom: 0, height: 50 }]}>
                  <MaterialCommunityIcons name="magnify" size={20} color={subText} style={styles.searchIcon} />
                  <TextInput
                    style={[styles.searchInput, overrideStyles.searchInput]}
                    value={searchQuery}
                    onChangeText={handleSearch}
                    placeholder="Cari menu..."
                    placeholderTextColor={subText}
                  />
                  <TouchableOpacity 
                    onPress={() => setViewMode(prev => prev === 'grid' ? 'list' : 'grid')}
                    style={{ padding: 6, marginLeft: 4, justifyContent: 'center', alignItems: 'center' }}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons 
                      name={viewMode === 'grid' ? "view-list" : "view-grid"} 
                      size={24} 
                      color={themePrimary} 
                    />
                  </TouchableOpacity>
                  {viewMode === 'grid' && (
                    <TouchableOpacity 
                      onPress={() => setGridColumns(prev => prev >= 5 ? 2 : prev + 1)}
                      style={{ padding: 4, marginLeft: 4, flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? '#2c2c2c' : '#FFF5F0', borderRadius: 6, paddingHorizontal: 6 }}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="view-column-outline" size={20} color={themePrimary} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: themePrimary, marginLeft: 2 }}>{gridColumns}</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* Camera scanner button — always visible next to search */}
                <TouchableOpacity 
                  onPress={() => setBarcodeScannerOpen(true)}
                  style={{ 
                    width: 50, 
                    height: 50, 
                    borderRadius: 10, 
                    backgroundColor: themePrimary, 
                    justifyContent: 'center', 
                    alignItems: 'center' }}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="barcode-scan" size={26} color="#ffffff" />
                </TouchableOpacity>

                {/* AI Voice Command Button — Spinning Conic Border Animation */}
                <AnimatedVoiceButton onPress={() => setAiVoiceModalOpen(true)} />

                {/* Tablet: show all FnB buttons inline */}
                {isTablet && storeSettings?.settings?.business_type === 'fnb' && (<>
                  <TouchableOpacity 
                    onPress={openTableOrderScanner}
                    style={{ width: 50, height: 50, borderRadius: 10, backgroundColor: '#f06209', justifyContent: 'center', alignItems: 'center', marginLeft: 8 }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="qrcode-scan" size={26} color="#ffffff" />
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={openTableStatusModal}
                    style={{ width: 50, height: 50, borderRadius: 10, backgroundColor: '#10b981', justifyContent: 'center', alignItems: 'center', marginLeft: 8 }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="table-chair" size={26} color="#ffffff" />
                  </TouchableOpacity>
                </>)}

                {/* Tablet: manual transaction inline */}
                {isTablet && (
                  <TouchableOpacity 
                    onPress={() => {
                      if (!hasManualTransaction) {
                        showAlert('Fitur Terkunci', 'Fitur Transaksi Manual (Ketik Nominal / Custom Item) memerlukan lisensi paket aktif yang mendukung modul ini. Silakan hubungi Admin atau upgrade paket Anda.');
                        return;
                      }
                      setManualTxModalVisible(true);
                    }}
                    style={{ width: 50, height: 50, borderRadius: 10, backgroundColor: hasManualTransaction ? '#10B981' : '#E2E8F0', justifyContent: 'center', alignItems: 'center', position: 'relative' }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="keyboard-outline" size={26} color={hasManualTransaction ? "#ffffff" : "#94A3B8"} />
                    {!hasManualTransaction && (
                      <View style={{ position: 'absolute', top: -4, right: -4, backgroundColor: '#D97706', borderRadius: 10, width: 18, height: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: '#ffffff' }}>
                        <MaterialCommunityIcons name="lock" size={10} color="#ffffff" />
                      </View>
                    )}
                  </TouchableOpacity>
                )}
              </View>

              {/* Non-tablet FnB: 4 quick-action buttons below search bar */}
              {!isTablet && storeSettings?.settings?.business_type === 'fnb' && (
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10, paddingHorizontal: 2 }}>
                  {/* Scan QR Barcode */}
                  <TouchableOpacity
                    onPress={openTableOrderScanner}
                    style={{
                      flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                      paddingVertical: 8, borderRadius: 10,
                      backgroundColor: '#FFF5F0', borderWidth: 1.2, borderColor: '#FED7AA', gap: 3,
                    }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="qrcode-scan" size={20} color="#f06209" />
                    <Text style={{ fontSize: 9, fontWeight: '800', color: '#f06209', textAlign: 'center' }}>Scan QR</Text>
                  </TouchableOpacity>

                  {/* Cari Antrean Resto */}
                  <TouchableOpacity
                    onPress={openTableOrderScanner}
                    style={{
                      flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                      paddingVertical: 8, borderRadius: 10,
                      backgroundColor: '#FFF5F0', borderWidth: 1.2, borderColor: '#FED7AA', gap: 3,
                    }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="format-list-numbered" size={20} color="#f06209" />
                    <Text style={{ fontSize: 9, fontWeight: '800', color: '#f06209', textAlign: 'center' }}>Cari Antrean</Text>
                  </TouchableOpacity>

                  {/* Status Meja */}
                  <TouchableOpacity
                    onPress={openTableStatusModal}
                    style={{
                      flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                      paddingVertical: 8, borderRadius: 10,
                      backgroundColor: '#f0fdf4', borderWidth: 1.2, borderColor: '#86efac', gap: 3,
                    }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="table-chair" size={20} color="#10b981" />
                    <Text style={{ fontSize: 9, fontWeight: '800', color: '#10b981', textAlign: 'center' }}>Status Meja</Text>
                  </TouchableOpacity>

                  {/* Transaksi Manual */}
                  <TouchableOpacity
                    onPress={() => {
                      if (!hasManualTransaction) {
                        showAlert('Fitur Terkunci', 'Fitur Transaksi Manual (Ketik Nominal / Custom Item) memerlukan lisensi paket aktif yang mendukung modul ini. Silakan hubungi Admin atau upgrade paket Anda.');
                        return;
                      }
                      setManualTxModalVisible(true);
                    }}
                    style={{
                      flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                      paddingVertical: 8, borderRadius: 10,
                      backgroundColor: hasManualTransaction ? '#f0fdf4' : '#f8fafc',
                      borderWidth: 1.2, borderColor: hasManualTransaction ? '#86efac' : '#e2e8f0',
                      gap: 3, position: 'relative',
                    }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="keyboard-outline" size={20} color={hasManualTransaction ? '#10B981' : '#94A3B8'} />
                    <Text style={{ fontSize: 9, fontWeight: '800', color: hasManualTransaction ? '#10B981' : '#94A3B8', textAlign: 'center' }}>Trx Manual</Text>
                    {!hasManualTransaction && (
                      <View style={{ position: 'absolute', top: 2, right: 2, backgroundColor: '#D97706', borderRadius: 8, width: 14, height: 14, justifyContent: 'center', alignItems: 'center' }}>
                        <MaterialCommunityIcons name="lock" size={8} color="#ffffff" />
                      </View>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {/* Non-tablet, non-FnB: manual transaction button inline with search */}
              {!isTablet && storeSettings?.settings?.business_type !== 'fnb' && (
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 8, paddingHorizontal: 2 }}>
                  <TouchableOpacity 
                    onPress={() => {
                      if (!hasManualTransaction) {
                        showAlert('Fitur Terkunci', 'Fitur Transaksi Manual (Ketik Nominal / Custom Item) memerlukan lisensi paket aktif yang mendukung modul ini. Silakan hubungi Admin atau upgrade paket Anda.');
                        return;
                      }
                      setManualTxModalVisible(true);
                    }}
                    style={{ width: 50, height: 50, borderRadius: 10, backgroundColor: hasManualTransaction ? '#10B981' : '#E2E8F0', justifyContent: 'center', alignItems: 'center', position: 'relative' }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="keyboard-outline" size={26} color={hasManualTransaction ? "#ffffff" : "#94A3B8"} />
                    {!hasManualTransaction && (
                      <View style={{ position: 'absolute', top: -4, right: -4, backgroundColor: '#D97706', borderRadius: 10, width: 18, height: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: '#ffffff' }}>
                        <MaterialCommunityIcons name="lock" size={10} color="#ffffff" />
                      </View>
                    )}
                  </TouchableOpacity>
                </View>
              )}


              {/* Categories Chips */}
              <View style={{ height: 42, marginBottom: 12 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesScroll}>
                  <TouchableOpacity
                    onPress={() => handleCategorySelect(null)}
                    style={[
                      styles.categoryChip, 
                      overrideStyles.categoryChip, 
                      selectedCategory === null && overrideStyles.categoryChipActive
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text style={[
                      styles.categoryChipText, 
                      overrideStyles.categoryChipText, 
                      selectedCategory === null && overrideStyles.categoryChipTextActive
                    ]}>Semua</Text>
                  </TouchableOpacity>
                  {categories.map((cat) => (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => handleCategorySelect(cat.id)}
                      style={[
                        styles.categoryChip, 
                        overrideStyles.categoryChip, 
                        selectedCategory === cat.id && overrideStyles.categoryChipActive
                      ]}
                      activeOpacity={0.8}
                    >
                      <Text style={[
                        styles.categoryChipText, 
                        overrideStyles.categoryChipText, 
                        selectedCategory === cat.id && overrideStyles.categoryChipTextActive
                      ]}>{cat.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Products List */}
              {loadingProducts ? (
                <ActivityIndicator color={themePrimary} size="large" style={{ flex: 1 }} />
              ) : (
                <ScrollView 
                  contentContainerStyle={viewMode === 'grid' ? styles.productsGrid : styles.productsList} 
                  showsVerticalScrollIndicator={false}
                >
                  {products.map((prod) => (
                    <TouchableOpacity
                      key={prod.id}
                      style={viewMode === 'grid' ? [styles.productCard, overrideStyles.productCard, { width: cardWidth }] : [styles.productCardList, overrideStyles.productCard]}
                      onPress={(e) => addToCart(prod, e.nativeEvent.pageX, e.nativeEvent.pageY)}
                      activeOpacity={0.8}
                    >
                      {showImg && (prod.image ? (
                        <Image 
                          source={{ uri: getImageUrl(prod.image) }} 
                          style={viewMode === 'grid' ? [styles.productImg, { aspectRatio: 1, height: undefined }] : styles.productImgList} 
                        />
                      ) : (
                        <View style={[
                          viewMode === 'grid' ? [styles.placeholderImg, { aspectRatio: 1, height: undefined }] : styles.placeholderImgList,
                          { backgroundColor: getProductPlaceholderColors(prod.name).bg }
                        ]}>
                          <Text style={{
                            color: getProductPlaceholderColors(prod.name).text,
                            fontWeight: '900',
                            fontSize: viewMode === 'grid' ? (gridColumns >= 5 ? 20 : gridColumns >= 4 ? 24 : 32) : 26,
                            letterSpacing: 1
                          }}>
                            {getProductAbbreviation(prod.name)}
                          </Text>
                        </View>
                      ))}
                      <View style={viewMode === 'grid' ? [styles.productInfo, { padding: infoPadding }] : styles.productInfoList}>
                        <Text 
                          style={viewMode === 'grid' ? [styles.productName, overrideStyles.productName, { fontSize: nameFontSize, lineHeight: nameFontSize + 3, height: nameFontSize * 2 + 6 }] : [styles.productNameList, overrideStyles.productName]} 
                          numberOfLines={viewMode === 'grid' ? 2 : 1}
                        >
                          {prod.name}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                          <Text style={[styles.productPrice, overrideStyles.productPrice, viewMode === 'grid' && { fontSize: priceFontSize, marginTop: 0 }]}>{formatCurrency(prod.sell_price)} / {prod.unit || 'pcs'}</Text>
                          {!!(prod.wholesale_price && prod.wholesale_min_qty) && (
                            <View style={{ backgroundColor: '#E6F7FF', borderColor: '#91D5FF', borderWidth: 1, borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1, height: 16, justifyContent: 'center' }}>
                              <Text style={{ fontSize: 7, color: '#1890FF', fontWeight: 'bold', lineHeight: 10 }}>Grosir</Text>
                            </View>
                          )}
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginTop: 2 }}>
                          <Text style={[styles.productStock, overrideStyles.productStock, viewMode === 'grid' && { fontSize: stockFontSize, marginTop: 0 }]}>Stok: {prod.stock_quantity ?? '∞'} {prod.unit || 'pcs'}</Text>
                          {prod.is_bundle ? (
                            <View style={{
                              backgroundColor: '#7E22CE',
                              paddingHorizontal: 4,
                              paddingVertical: 1,
                              borderRadius: 4 }}>
                              <Text style={{ color: '#ffffff', fontSize: 8, fontWeight: '800' }}>PAKET</Text>
                            </View>
                          ) : null}
                          {prod.tiktok_product_id ? (
                            <View style={{
                              backgroundColor: '#000000',
                              paddingHorizontal: 4,
                              paddingVertical: 1,
                              borderRadius: 4 }}>
                              <Text style={{ color: '#ffffff', fontSize: 8, fontWeight: '800' }}>TIKTOK</Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              {/* ============ activePpobView === 'menu' (Mobile Services Grid) ============ */}
              {activePpobView === 'menu' && (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                  {/* PPOB Owner Balance Card */}
                  <View style={{
                    padding: 16,
                    backgroundColor: '#7C5C43',
                    borderRadius: 14,
                    marginBottom: 16,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center' }}>
                    <View>
                      <Text style={{ fontSize: 11, color: '#F4EAE1', fontWeight: '700', letterSpacing: 0.5 }}>SALDO PPOB TOKO</Text>
                      <Text style={{ fontSize: 20, color: '#FFF', fontWeight: '800', marginTop: 4 }}>
                        {formatCurrency(user?.tenant?.ppob_balance || 0)}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={fetchPpobBalance}
                        style={{
                          backgroundColor: 'rgba(255, 255, 255, 0.2)',
                          padding: 10,
                          borderRadius: 8 }}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons name="refresh" size={20} color="#FFF" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => { setActivePpobView('history'); fetchPpobHistory(''); }}
                        style={{
                          backgroundColor: 'rgba(255, 255, 255, 0.2)',
                          padding: 10,
                          borderRadius: 8 }}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons name="history" size={20} color="#FFF" />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#2A1C15', marginBottom: 12, marginLeft: 2 }}>Kategori Layanan</Text>

                  {/* Grid of Menus */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' }}>
                    {[
                      { name: 'Pulsa Seluler', slug: 'pulsa', icon: 'cellphone', bg: '#e6f7ff', iconColor: '#1890ff', disabled: false },
                      { name: 'Paket Data', slug: 'paket-data', icon: 'wifi', bg: '#f6ffed', iconColor: '#52c41a', disabled: false },
                      { name: 'Token PLN', slug: 'token-pln', icon: 'flash', bg: '#fff1f0', iconColor: '#f5222d', disabled: true },
                      { name: 'E-Money', slug: 'e-money', icon: 'wallet', bg: '#fffbe6', iconColor: '#faad14', disabled: true },
                      { name: 'Game', slug: 'game', icon: 'controller-classic', bg: '#fff0f6', iconColor: '#eb2f96', disabled: true },
                      { name: 'Lain-lain', slug: 'lain-lain', icon: 'dots-grid', bg: '#f9f0ff', iconColor: '#722ed1', disabled: true }
                    ].map((item) => {
                      return (
                        <TouchableOpacity
                          key={item.slug}
                          onPress={() => {
                            if (item.disabled) {
                              alert(`Layanan ${item.name} dinonaktifkan.`);
                              return;
                            }
                            const catId = getCategoryBySlugOrName(item.slug);
                            setSelectedPpobCategory(catId);
                            setActivePpobView('service');
                            fetchPpobProducts('', catId);
                          }}
                          style={{
                            width: '48%',
                            backgroundColor: '#FFF',
                            borderRadius: 14,
                            padding: 16,
                            alignItems: 'center',
                            borderWidth: 1.2,
                            borderColor: '#F4EAE1',
                            marginBottom: 4,
                            opacity: item.disabled ? 0.5 : 1 }}
                          activeOpacity={item.disabled ? 1 : 0.7}
                        >
                          <View style={{
                            width: 50,
                            height: 50,
                            borderRadius: 12,
                            backgroundColor: item.bg,
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginBottom: 10,
                            position: 'relative'
                          }}>
                            <MaterialCommunityIcons name={item.icon as any} size={24} color={item.iconColor} />
                            {item.disabled && (
                              <View style={{
                                position: 'absolute',
                                bottom: -2,
                                right: -2,
                                backgroundColor: '#ff4d4f',
                                borderRadius: 10,
                                width: 16,
                                height: 16,
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}>
                                <MaterialCommunityIcons name="lock" size={10} color="#FFF" />
                              </View>
                            )}
                          </View>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#2A1C15' }}>{item.name}</Text>
                          {item.disabled && <Text style={{ fontSize: 9, color: '#8c8c8c', marginTop: 2 }}>Nonaktif</Text>}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              )}

              {/* ============ activePpobView === 'service' (Active Service Form + Catalog) ============ */}
              {activePpobView === 'service' && (() => {
                const activeCat = ppobCategories.find(c => c.id === selectedPpobCategory);
                const formConfig = getCategoryFormConfig(activeCat?.name || '');
                const isGameCat = activeCat?.name?.toLowerCase().includes('game');
                
                // Get unique brands from products list
                const uniqueBrands = isGameCat 
                  ? [...new Set(ppobProducts.map(p => p.brand).filter(Boolean))]
                  : [];

                return (
                  <View style={{ flex: 1 }}>
                    {/* Header back */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                      <TouchableOpacity
                        onPress={() => {
                          if (isGameCat && selectedPpobBrand) {
                            setSelectedPpobBrand(null);
                            setPpobCustomerNo('');
                            setPpobZoneId('');
                          } else {
                            setActivePpobView('menu');
                            setSelectedPpobCategory(null);
                            setPpobCustomerNo('');
                            setPpobZoneId('');
                          }
                        }}
                        style={{ padding: 8, marginRight: 8 }}
                      >
                        <MaterialCommunityIcons name="arrow-left" size={24} color="#2A1C15" />
                      </TouchableOpacity>
                      <Text style={{ fontSize: 16, fontWeight: '800', color: '#2A1C15' }}>
                        {isGameCat && selectedPpobBrand 
                          ? `${activeCat?.name || 'Game'} - ${selectedPpobBrand}` 
                          : (activeCat?.name || 'Layanan PPOB')}
                      </Text>
                    </View>

                    {/* Balance */}
                    <View style={{
                      padding: 10,
                      backgroundColor: '#F7F4F0',
                      borderRadius: 10,
                      marginBottom: 12,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}>
                      <Text style={{ fontSize: 12, color: '#5C4A41', fontWeight: '600' }}>Saldo Toko: {formatCurrency(user?.tenant?.ppob_balance || 0)}</Text>
                      <TouchableOpacity onPress={fetchPpobBalance}>
                        <MaterialCommunityIcons name="refresh" size={16} color="#7C5C43" />
                      </TouchableOpacity>
                    </View>

                    {isGameCat && !selectedPpobBrand ? (
                      // List Game Brands View
                      <ScrollView showsVerticalScrollIndicator={false}>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingBottom: 20 }}>
                          {uniqueBrands.map(brand => {
                            const initials = brand.split(' ').map(n => n[0]).join('').slice(0, 3);
                            return (
                              <TouchableOpacity
                                key={brand}
                                onPress={() => {
                                  setSelectedPpobBrand(brand);
                                  setPpobCustomerNo('');
                                  setPpobZoneId('');
                                }}
                                activeOpacity={0.8}
                                style={{
                                  width: '47%',
                                  backgroundColor: '#FFF',
                                  borderRadius: 12,
                                  paddingVertical: 20,
                                  paddingHorizontal: 12,
                                  borderWidth: 1,
                                  borderColor: '#F4EAE1',
                                  alignItems: 'center',
                                  marginBottom: 6,
                                }}
                              >
                                <View style={{
                                  width: 50,
                                  height: 50,
                                  borderRadius: 12,
                                  backgroundColor: '#FFF7ED',
                                  justifyContent: 'center',
                                  alignItems: 'center',
                                  marginBottom: 10,
                                  borderWidth: 1.5,
                                  borderColor: '#FFEDD5'
                                }}>
                                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#C23A00' }}>
                                    {initials}
                                  </Text>
                                </View>
                                <Text style={{ fontSize: 13, fontWeight: '700', color: '#2A1C15', textAlign: 'center', textTransform: 'capitalize' }}>
                                  {brand.toLowerCase()}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </ScrollView>
                    ) : (
                      // Normal Form + Catalog List
                      <>
                        {/* Dynamic Customer Input Form */}
                        <View style={{ padding: 14, backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1.2, borderColor: '#F4EAE1', marginBottom: 12 }}>
                          {isGameCat ? (
                            <View style={{ marginBottom: 4 }}>
                              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 8 }}>
                                <View style={{ flex: 2 }}>
                                  <Text style={[styles.inputLabel, { marginBottom: 6, fontSize: 11 }]}>User ID / Player ID</Text>
                                  <TextInput
                                    value={ppobCustomerNo}
                                    onChangeText={(text) => { setPpobCustomerNo(text); setPpobNickname(null); }}
                                    placeholder="Masukkan Player ID"
                                    keyboardType="numeric"
                                    placeholderTextColor="#A39081"
                                    style={{ height: 44, borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 8, paddingHorizontal: 12, fontSize: 14, color: '#2A1C15', fontWeight: '600', backgroundColor: '#FDFCFB' }}
                                  />
                                </View>
                                {(selectedPpobBrand?.toLowerCase().includes('mobile legend') || selectedPpobBrand?.toLowerCase().includes('ml')) && (
                                  <View style={{ flex: 1 }}>
                                    <Text style={[styles.inputLabel, { marginBottom: 6, fontSize: 11 }]}>Zone ID (ML)</Text>
                                    <TextInput
                                      value={ppobZoneId}
                                      onChangeText={(text) => { setPpobZoneId(text); setPpobNickname(null); }}
                                      placeholder="Zone ID"
                                      keyboardType="numeric"
                                      placeholderTextColor="#A39081"
                                      style={{ height: 44, borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 8, paddingHorizontal: 12, fontSize: 14, color: '#2A1C15', fontWeight: '600', backgroundColor: '#FDFCFB' }}
                                    />
                                  </View>
                                )}
                              </View>
                              
                              <TouchableOpacity
                                onPress={handleCheckGameId}
                                disabled={verifyingGameId}
                                style={{
                                  backgroundColor: BRAND,
                                  paddingVertical: 12,
                                  borderRadius: 8,
                                  alignItems: 'center',
                                  marginTop: 4,
                                  opacity: verifyingGameId ? 0.7 : 1
                                }}
                              >
                                <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 13 }}>
                                  {verifyingGameId ? 'Memeriksa ID...' : 'Periksa ID Game'}
                                </Text>
                              </TouchableOpacity>

                              {ppobNickname && (
                                <View style={{
                                  marginTop: 10,
                                  padding: 10,
                                  borderRadius: 8,
                                  backgroundColor: '#F0FDF4',
                                  borderWidth: 1,
                                  borderColor: '#BBF7D0'
                                }}>
                                  <Text style={{ color: '#16A34A', fontWeight: '800', fontSize: 13 }}>
                                    Nickname Valid: {ppobNickname}
                                  </Text>
                                </View>
                              )}
                            </View>
                          ) : (
                            <View style={{ marginBottom: 4 }}>
                              <Text style={[styles.inputLabel, { marginBottom: 6, fontSize: 11 }]}>{formConfig.label}</Text>
                              <TextInput
                                value={ppobCustomerNo}
                                onChangeText={setPpobCustomerNo}
                                placeholder={formConfig.placeholder}
                                keyboardType="numeric"
                                placeholderTextColor="#A39081"
                                style={{ height: 44, borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 8, paddingHorizontal: 12, fontSize: 14, color: '#2A1C15', fontWeight: '600', backgroundColor: '#FDFCFB' }}
                              />
                            </View>
                          )}
                          <Text style={{ fontSize: 10, color: '#A39081', marginTop: 4 }}>
                            {isGameCat
                              ? 'Masukkan Player ID' + ((selectedPpobBrand?.toLowerCase().includes('mobile legend') || selectedPpobBrand?.toLowerCase().includes('ml')) ? ' dan Zone ID secara terpisah.' : '.')
                              : formConfig.helpText}
                          </Text>
                          {selectedPpobCategory !== null && (activeCat?.slug === 'pulsa' || activeCat?.slug === 'paket-data' || activeCat?.name.toLowerCase().includes('pulsa') || activeCat?.name.toLowerCase().includes('data')) && detectedProvider && (
                            <View style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              marginTop: 8,
                              backgroundColor: '#FDF0EA',
                              paddingVertical: 6,
                              paddingHorizontal: 10,
                              borderRadius: 6,
                              alignSelf: 'flex-start'
                            }}>
                              <MaterialCommunityIcons name="cellphone-wireless" size={16} color={BRAND} style={{ marginRight: 6 }} />
                              <Text style={{ fontSize: 12, fontWeight: '700', color: '#5C4A41' }}>
                                Operator: <Text style={{ color: BRAND }}>{getProviderDisplayName(detectedProvider)}</Text>
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* PPOB Products Catalog */}
                        {loadingPpobProducts ? (
                          <ActivityIndicator color={BRAND} size="large" style={{ flex: 1 }} />
                        ) : (
                          <ScrollView contentContainerStyle={styles.productsGrid} showsVerticalScrollIndicator={false}>
                            {(() => {
                              const displayProducts = isGameCat
                                ? filteredPpobProducts.filter(p => p.brand === selectedPpobBrand)
                                : filteredPpobProducts;

                              return displayProducts.length === 0 ? (
                                <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                                  <Text style={{ fontSize: 12, color: '#A39081' }}>Tidak ada produk aktif.</Text>
                                </View>
                              ) : (
                                displayProducts.map((prod) => {
                                  const finalPrice = prod.final_price || (Number(prod.base_price) + Number(prod.admin_fee));
                                  return (
                                    <TouchableOpacity
                                      key={prod.id}
                                      style={styles.productCard}
                                      onPress={() => {
                                        if (!ppobCustomerNo.trim()) {
                                          showAlert('Perhatian', isGameCat ? 'Harap masukkan Player ID terlebih dahulu.' : `Harap masukkan ${formConfig.label.toLowerCase()} terlebih dahulu.`);
                                          return;
                                        }
                                        if (isGameCat && !ppobNickname) {
                                          showAlert('Perhatian', 'Harap periksa ID Game terlebih dahulu sampai nama akun terverifikasi.');
                                          return;
                                        }
                                        setSelectedPpobProduct(prod);
                                        setPpobCashInput(String(finalPrice).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
                                        setPpobPayModalVisible(true);
                                      }}
                                      activeOpacity={0.8}
                                    >
                                      <View style={styles.placeholderImg}>
                                        <MaterialCommunityIcons name="wallet-membership" size={32} color="#00A877" />
                                      </View>
                                      <View style={styles.productInfo}>
                                        <Text style={styles.productName} numberOfLines={2}>{prod.name}</Text>
                                        <Text style={styles.productPrice}>{formatCurrency(finalPrice)}</Text>
                                        <Text style={styles.productStock}>Admin: {formatCurrency(prod.admin_fee)}</Text>
                                      </View>
                                    </TouchableOpacity>
                                  );
                                })
                              );
                            })()}
                          </ScrollView>
                        )}
                      </>
                    )}
                  </View>
                );
              })()}

              {/* ============ activePpobView === 'history' (Mobile PPOB Transaction History) ============ */}
              {activePpobView === 'history' && (
                <View style={{ flex: 1 }}>
                  {/* Header back */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <TouchableOpacity
                        onPress={() => setActivePpobView('menu')}
                        style={{ padding: 8, marginRight: 8 }}
                      >
                        <MaterialCommunityIcons name="arrow-left" size={24} color="#2A1C15" />
                      </TouchableOpacity>
                      <Text style={{ fontSize: 16, fontWeight: '800', color: '#2A1C15' }}>
                        Riwayat Transaksi PPOB
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => fetchPpobHistory(ppobHistorySearch)}
                      style={{ padding: 8 }}
                    >
                      <MaterialCommunityIcons name="refresh" size={20} color="#7C5C43" />
                    </TouchableOpacity>
                  </View>

                  {/* Search bar */}
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                    <TextInput
                      value={ppobHistorySearch}
                      onChangeText={setPpobHistorySearch}
                      onSubmitEditing={() => fetchPpobHistory(ppobHistorySearch)}
                      placeholder="Cari nomor HP / Ref ID..."
                      placeholderTextColor="#A39081"
                      style={{ flex: 1, height: 40, borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 8, paddingHorizontal: 12, fontSize: 13, color: '#2A1C15', backgroundColor: '#FFF' }}
                    />
                    <TouchableOpacity
                      onPress={() => fetchPpobHistory(ppobHistorySearch)}
                      style={{ backgroundColor: '#7C5C43', paddingHorizontal: 16, borderRadius: 8, justifyContent: 'center' }}
                    >
                      <Text style={{ color: '#FFF', fontSize: 13, fontWeight: '700' }}>Cari</Text>
                    </TouchableOpacity>
                  </View>

                  {/* List of History */}
                  {loadingPpobHistory ? (
                    <ActivityIndicator color={BRAND} size="large" style={{ flex: 1 }} />
                  ) : (
                    <ScrollView showsVerticalScrollIndicator={false}>
                      {ppobHistory.length === 0 ? (
                        <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                          <Text style={{ fontSize: 12, color: '#A39081' }}>Tidak ada riwayat transaksi PPOB.</Text>
                        </View>
                      ) : (
                        ppobHistory.map((record) => {
                          const dateStr = new Date(record.created_at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
                          const isPending = record.status === 'pending' || record.status === 'processing';
                          return (
                            <View key={record.id} style={{ backgroundColor: '#FFF', padding: 12, borderRadius: 12, borderWidth: 1.2, borderColor: '#F4EAE1', marginBottom: 10 }}>
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                <Text style={{ fontSize: 10, color: '#A39081' }}>{dateStr} • {record.ref_id}</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                  <View style={{
                                    backgroundColor: record.status === 'success' ? '#E6F7FF' : record.status === 'failed' ? '#FFF1F0' : '#FFFBE6',
                                    paddingHorizontal: 8,
                                    paddingVertical: 2,
                                    borderRadius: 4
                                  }}>
                                    <Text style={{
                                      fontSize: 10,
                                      fontWeight: '700',
                                      color: record.status === 'success' ? '#1890FF' : record.status === 'failed' ? '#F5222D' : '#FAAD14'
                                    }}>
                                      {record.status === 'success' ? 'Sukses' : record.status === 'failed' ? 'Gagal' : 'Pending'}
                                    </Text>
                                  </View>
                                  {isPending && (
                                    <TouchableOpacity
                                      onPress={async () => {
                                        try {
                                          await api.post(`/pos/ppob/transactions/${record.ref_id}/check`);
                                          showAlert('Berhasil', 'Status transaksi diperbarui.');
                                          fetchPpobHistory(ppobHistorySearch);
                                        } catch (err: any) {
                                          showAlert('Gagal', err.response?.data?.message || 'Gagal memeriksa status');
                                        }
                                      }}
                                    >
                                      <MaterialCommunityIcons name="sync" size={16} color="#7C5C43" />
                                    </TouchableOpacity>
                                  )}
                                </View>
                              </View>

                              <Text style={{ fontSize: 13, fontWeight: '700', color: '#2A1C15' }}>{record.ppob_product?.name || 'Produk PPOB'}</Text>
                              <Text style={{ fontSize: 11, color: '#5C4A41', marginTop: 2 }}>{record.ppob_product?.category?.name || 'Kategori'} • <Text style={{ fontWeight: '700' }}>{record.customer_no}</Text></Text>

                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: '#F4EAE1' }}>
                                <Text style={{ fontSize: 13, fontWeight: '800', color: BRAND }}>{formatCurrency(record.sell_price)}</Text>
                                {record.serial_number ? (
                                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: BRAND, fontFamily: 'monospace' }}>SN: {record.serial_number}</Text>
                                    <TouchableOpacity
                                      onPress={() => {
                                        showAlert('Tersalin', `Nomor SN/Token ${record.serial_number} berhasil dicatat.`);
                                      }}
                                    >
                                      <MaterialCommunityIcons name="content-copy" size={14} color="#7C5C43" />
                                    </TouchableOpacity>
                                  </View>
                                ) : null}
                              </View>
                            </View>
                          );
                        })
                      )}
                    </ScrollView>
                  )}
                </View>
              )}
            </View>
          )}
        </View>

        {/* Right Side: Cart Panel (Only visible on Tablet/iPad) */}
        {isTablet && (
          <View style={styles.cartSide}>
            <Text style={styles.cartTitle}>Pesanan Saat Ini</Text>
            
            {cart.length === 0 ? (
              <View style={styles.emptyCartBox}>
                <MaterialCommunityIcons name="cart-outline" size={48} color="#CDBEB3" />
                <Text style={styles.emptyCartText}>Keranjang masih kosong</Text>
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                {/* Cart Items List */}
                <ScrollView style={styles.cartItemsScroll} showsVerticalScrollIndicator={false}>
                  {cart.map((item) => (
                    <View key={item.key} style={styles.cartItemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cartItemName}>{item.name}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                          <Text style={[styles.cartItemPrice, { marginTop: 0 }]}>{formatCurrency(item.unit_price)} / {item.unit || 'pcs'}</Text>
                          {!!(item.wholesale_price && item.quantity >= item.wholesale_min_qty) && (
                            <View style={{ backgroundColor: '#E6F7FF', borderColor: '#91D5FF', borderWidth: 1, borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 }}>
                              <Text style={{ fontSize: 9, color: '#1890FF', fontWeight: 'bold' }}>Grosir</Text>
                            </View>
                          )}
                        </View>
                      </View>
                      <View style={styles.qtyControls}>
                        <TouchableOpacity onPress={() => updateQty(item.key, item.quantity - 1)} style={styles.qtyBtn}>
                          <MaterialCommunityIcons name="minus" size={16} color={themePrimary} />
                        </TouchableOpacity>
                        <Text style={styles.qtyText}>{item.quantity} {item.unit || 'pcs'}</Text>
                        <TouchableOpacity onPress={() => updateQty(item.key, item.quantity + 1)} style={styles.qtyBtn}>
                          <MaterialCommunityIcons name="plus" size={16} color={themePrimary} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </ScrollView>

                {/* FnB Order Type and Table Selection */}
                {storeSettings?.settings?.business_type === 'fnb' && (
                  <View style={styles.fnbBox}>
                    <Text style={styles.sectionLabel}>TIPE PESANAN</Text>
                    <View style={styles.fnbTypeRow}>
                      <TouchableOpacity
                        onPress={() => setOrderType('dine_in')}
                        style={[styles.fnbTypeBtn, orderType === 'dine_in' && styles.fnbTypeBtnActive]}
                      >
                        <Text style={[styles.fnbTypeText, orderType === 'dine_in' && styles.fnbTypeTextActive]}>Dine In</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          setOrderType('takeaway');
                          setTableNumber('');
                        }}
                        style={[styles.fnbTypeBtn, orderType === 'takeaway' && styles.fnbTypeBtnActive]}
                      >
                        <Text style={[styles.fnbTypeText, orderType === 'takeaway' && styles.fnbTypeTextActive]}>Takeaway</Text>
                      </TouchableOpacity>
                    </View>
                    {orderType === 'dine_in' && (
                      <View style={{ marginTop: 8 }}>
                        <Text style={styles.inputLabelSmall}>NOMOR MEJA</Text>
                        <TouchableOpacity
                          onPress={() => setTableModalVisible(true)}
                          style={{
                            height: 40,
                            borderWidth: 1.2,
                            borderColor: tableNumber ? BRAND : '#F4EAE1',
                            borderRadius: 8,
                            paddingHorizontal: 12,
                            backgroundColor: tableNumber ? '#FDF6F0' : '#FFF',
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between' }}
                          activeOpacity={0.7}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <MaterialCommunityIcons 
                              name="table-chair" 
                              size={18} 
                              color={tableNumber ? BRAND : '#A39081'} 
                            />
                            <Text style={{ 
                              fontSize: 13, 
                              fontWeight: '700', 
                              color: tableNumber ? '#2A1C15' : '#A39081' 
                            }}>
                              {tableNumber ? `Meja ${tableNumber}` : 'Pilih Nomor Meja'}
                            </Text>
                          </View>
                          {tableNumber ? (
                            <TouchableOpacity 
                              onPress={(e) => { e.stopPropagation(); setTableNumber(''); }}
                              style={{ padding: 4 }}
                            >
                              <MaterialCommunityIcons name="close-circle" size={16} color="#A39081" />
                            </TouchableOpacity>
                          ) : (
                            <MaterialCommunityIcons name="chevron-down" size={18} color="#A39081" />
                          )}
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}

                {/* Member Section */}
                <View style={styles.memberBox}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.sectionLabel}>MEMBER</Text>
                    <TouchableOpacity onPress={() => setMemberModalVisible(true)}>
                      <Text style={styles.linkText}>{member ? 'Ganti Member' : 'Cari Member'}</Text>
                    </TouchableOpacity>
                  </View>
                  {member && (
                    <View style={{ marginTop: 8 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={styles.memberTag}>
                          <MaterialCommunityIcons name="account-star" size={16} color={BRAND} />
                          <Text style={styles.memberTagName}>{member.name} ({Math.round(Number(member.total_points || 0)).toLocaleString('id-ID')} Poin)</Text>
                        </View>
                        {pointConfig?.is_enabled && pointConfig?.allow_redeem && Number(member.total_points || 0) > 0 && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#5C4A41' }}>Gunakan Poin</Text>
                            <Switch
                              value={usePoints}
                              onValueChange={(val) => handleToggleUsePoints(val)}
                              trackColor={{ false: '#E6D8CE', true: BRAND }}
                              thumbColor={usePoints ? '#fff' : '#f4f3f4'}
                            />
                          </View>
                        )}
                      </View>

                      {usePoints && maxPointsAllowed > 0 && (
                        <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F9F6F4', padding: 8, borderRadius: 8 }}>
                          <Text style={{ fontSize: 11, color: '#8C7A6F', fontWeight: '500' }}>Tukarkan Poin:</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <TouchableOpacity
                              onPress={() => setPointsRedeemed(Math.max(1, pointsRedeemed - 1))}
                              style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#E6D8CE', justifyContent: 'center', alignItems: 'center' }}
                            >
                              <MaterialCommunityIcons name="minus" size={16} color="#5C4A41" />
                            </TouchableOpacity>
                            <TextInput
                              keyboardType="numeric"
                              value={String(pointsRedeemed)}
                              onChangeText={(val) => {
                                const num = parseInt(val.replace(/[^0-9]/g, ''), 10) || 0;
                                setPointsRedeemed(Math.min(maxPointsAllowed, num));
                              }}
                              style={{ width: 60, height: 28, borderWidth: 1, borderColor: '#D4C3B3', borderRadius: 4, textAlign: 'center', fontSize: 12, backgroundColor: '#fff', color: '#5C4A41', padding: 0 }}
                            />
                            <TouchableOpacity
                              onPress={() => setPointsRedeemed(Math.min(maxPointsAllowed, pointsRedeemed + 1))}
                              style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#E6D8CE', justifyContent: 'center', alignItems: 'center' }}
                            >
                              <MaterialCommunityIcons name="plus" size={16} color="#5C4A41" />
                            </TouchableOpacity>
                          </View>
                          <Text style={{ fontSize: 11, color: BRAND, fontWeight: '700' }}>
                            -{formatCurrency(Math.min(pointsRedeemed, maxPointsAllowed) * (pointConfig?.redeem_rate || 1000))}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                </View>

                {/* Subtotal, discount & pay action */}
                <View style={styles.summaryBox}>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Subtotal</Text>
                    <Text style={styles.summaryValue}>{formatCurrency(subtotal)}</Text>
                  </View>
                  {totalDiscount > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={[styles.summaryLabel, { color: '#EF4444' }]}>Diskon</Text>
                      <Text style={[styles.summaryValue, { color: '#EF4444' }]}>-{formatCurrency(totalDiscount)}</Text>
                    </View>
                  )}
                  {taxAmount > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>{taxLabel} ({taxRate}%)</Text>
                      <Text style={styles.summaryValue}>+{formatCurrency(taxAmount)}</Text>
                    </View>
                  )}
                  {pointValue > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={[styles.summaryLabel, { color: BRAND }]}>Poin Ditukar</Text>
                      <Text style={[styles.summaryValue, { color: BRAND }]}>-{formatCurrency(pointValue)}</Text>
                    </View>
                  )}
                  <View style={styles.divider} />
                  <View style={styles.summaryRow}>
                    <Text style={styles.grandTotalLabel}>TOTAL AKHIR</Text>
                    <Text style={styles.grandTotalValue}>{formatCurrency(grandTotal)}</Text>
                  </View>

                  <TouchableOpacity
                    onPress={openPayModal}
                    style={[styles.payBtn, getThemeBtnStyle(true)]}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="credit-card-outline" size={20} color={getThemeBtnTextStyle(true).color} />
                    <Text style={[styles.payBtnText, getThemeBtnTextStyle(true)]}>Proses Pembayaran ({formatCurrency(grandTotal)})</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        )}
      </View>

      {/* ── MOBILE FLOATING CART BAR ── */}
      {!isTablet && cart.length > 0 && (
        <TouchableOpacity
          style={[
            styles.mobileFloatingBar,
            { backgroundColor: themePrimary },
            btnStyle === 'rounded' && { borderRadius: 999 }
          ]}
          onPress={() => setActiveMobileView('cart')}
          activeOpacity={0.9}
        >
          <View style={styles.floatingLeft}>
            <View style={styles.floatingBadge}>
              <Text style={[styles.floatingBadgeText, { color: themePrimary }]}>{cart.reduce((s, i) => s + i.quantity, 0)}</Text>
            </View>
            <View>
              <Text style={styles.floatingTitle}>Tinjau Pesanan</Text>
              <Text style={styles.floatingTotal}>{formatCurrency(grandTotal)}</Text>
            </View>
          </View>
          <View style={styles.floatingRight}>
            <Text style={styles.floatingActionText}>Lanjut</Text>
            <MaterialCommunityIcons name="arrow-right" size={18} color="#fff" />
          </View>
        </TouchableOpacity>
      )}

      {/* ── MOBILE CART MODAL SHEET ── */}
    </View>
      {renderModalsAndOverlays()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG },
  manualPayContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12 },
  manualPayTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 10,
    textAlign: 'center' },
  qrisImageWrapper: {
    width: 200,
    height: 200,
    borderWidth: 1.2,
    borderColor: '#E2D8D0',
    borderRadius: 16,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 10,
    
    marginBottom: 16 },
  manualQrisImage: {
    width: '100%',
    height: '100%' },
  noImageFallback: {
    width: 200,
    height: 200,
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    backgroundColor: '#FDFCFB',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    marginBottom: 16 },
  noImageText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#8A7A71',
    marginTop: 10,
    textAlign: 'center' },
  noImageSub: {
    fontSize: 10,
    color: '#A39081',
    marginTop: 4,
    textAlign: 'center' },
  manualInstruction: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 16 },
  bankInfoCard: {
    backgroundColor: '#FAF8F5',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 12,
    padding: 16,
    gap: 12 },
  bankDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center' },
  bankLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#8A7A71',
    letterSpacing: 0.5 },
  bankValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2A1C15' },
  scannerModalContainer: {
    flex: 1,
    backgroundColor: '#000000' },
  scannerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center' },
  scannerTargetBox: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: '#f06209',
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16 },
  scannerTargetLine: {
    width: '90%',
    height: 2,
    backgroundColor: '#EF4444' },
  scannerInstructionText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 24,
    textAlign: 'center' },
  scannerCloseButton: {
    marginTop: 40,
    paddingHorizontal: 28,
    paddingVertical: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 24 },
  scannerCloseButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700' },
  scannerFlipButton: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)' },
  scannerFlipButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700' },
  permissionFallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000000' },
  header: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1' },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center' },
  branchTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2A1C15' },
  cashierName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#A39081',
    marginTop: 1 },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8 },
  clearBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FDFCFB',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    justifyContent: 'center',
    alignItems: 'center' },

  mainContainer: {
    flex: 1,
    flexDirection: 'row' },

  // Left Side Products Grid
  productsSide: {
    padding: 16 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12 },
  searchIcon: {
    marginRight: 8 },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#2A1C15' },
  categoriesScroll: {
    gap: 8,
    paddingRight: 20 },
  categoryChip: {
    paddingHorizontal: 16,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#fff',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    justifyContent: 'center' },
  categoryChipActive: {
    backgroundColor: BRAND,
    borderColor: BRAND },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5C4A41' },
  categoryChipTextActive: {
    color: '#fff' },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingBottom: 60 },
  productsList: {
    flexDirection: 'column',
    gap: 10,
    paddingBottom: 60 },
  productCard: {
    width: '47.5%',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    overflow: 'hidden' },
  productCardList: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    overflow: 'hidden',
    alignItems: 'center' },
  productImg: {
    width: '100%',
    height: 100,
    resizeMode: 'cover' },
  productImgList: {
    width: 70,
    height: 70,
    resizeMode: 'cover' },
  placeholderImg: {
    width: '100%',
    height: 100,
    backgroundColor: '#FDFCFB',
    justifyContent: 'center',
    alignItems: 'center' },
  placeholderImgList: {
    width: 70,
    height: 70,
    backgroundColor: '#FDFCFB',
    justifyContent: 'center',
    alignItems: 'center' },
  productInfo: {
    padding: 10,
    gap: 3 },
  productInfoList: {
    flex: 1,
    padding: 10,
    gap: 2,
    justifyContent: 'center' },
  productName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15',
    height: 36 },
  productNameList: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1C15' },
  productPrice: {
    fontSize: 13,
    fontWeight: '900',
    color: BRAND },
  productStock: {
    fontSize: 10,
    fontWeight: '700',
    color: '#A39081' },

  // Right Side Cart Panel
  cartSide: {
    flex: 0.35,
    backgroundColor: '#FFFFFF',
    borderLeftWidth: 1.2,
    borderLeftColor: '#F4EAE1',
    padding: 16 },
  cartTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 14 },
  emptyCartBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8 },
  emptyCartText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#A39081' },
  cartItemsScroll: {
    flex: 1 },
  cartItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#FDFCFB' },
  cartItemName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15' },
  cartItemPrice: {
    fontSize: 11,
    fontWeight: '700',
    color: BRAND,
    marginTop: 2 },

  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FDFCFB',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 3 },
  qtyBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FEF0ED',
    borderWidth: 1,
    borderColor: '#FCDAD0',
    justifyContent: 'center',
    alignItems: 'center' },
  qtyText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#2A1C15',
    minWidth: 24,
    textAlign: 'center' },

  memberBox: {
    backgroundColor: '#FDFCFB',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 10,
    marginBottom: 14 },
  sectionLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#A39081',
    letterSpacing: 1 },
  linkText: {
    fontSize: 11,
    fontWeight: '800',
    color: BRAND },
  memberTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    backgroundColor: '#FEF0ED',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6 },
  memberTagName: {
    fontSize: 11,
    fontWeight: '800',
    color: BRAND },
  summaryBox: {
    borderTopWidth: 1.2,
    borderTopColor: '#F4EAE1',
    paddingTop: 12,
    gap: 8 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center' },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5C4A41' },
  summaryValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15' },
  divider: {
    height: 1,
    backgroundColor: '#F4EAE1',
    marginVertical: 4 },
  grandTotalLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: '#2A1C15' },
  grandTotalValue: {
    fontSize: 16,
    fontWeight: '900',
    color: BRAND },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BRAND,
    borderRadius: 12,
    height: 56,
    marginTop: 6 },
  payBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#fff' },

  // Mobile Bottom Bar
  mobileFloatingBar: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    height: 56,
    borderRadius: 16,
    backgroundColor: BRAND,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16 },
  floatingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12 },
  floatingBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center' },
  floatingBadgeText: {
    fontSize: 12,
    fontWeight: '900',
    color: BRAND },
  floatingTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.7)' },
  floatingTotal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#fff',
    marginTop: 1 },
  floatingRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6 },
  floatingActionText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#fff' },

  // Mobile Cart Sheet
  mobileModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(42, 28, 21, 0.4)',
    justifyContent: 'flex-end' },
  mobileCartSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '75%' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1' },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2A1C15' },
  modalCloseBtn: {
    padding: 4 },

  // Modal Overlays
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(42, 28, 21, 0.4)',
    justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    gap: 12 },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#F4EAE1',
    alignSelf: 'center',
    marginBottom: 8 },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    textAlign: 'center',
    marginBottom: 4 },
  grandTotalValueCenter: {
    fontSize: 28,
    fontWeight: '900',
    color: BRAND,
    textAlign: 'center',
    marginVertical: 8 },
  paymentMethodRow: {
    flexDirection: 'row',
    gap: 8 },
  methodBtn: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6 },
  methodBtnActive: {
    borderColor: BRAND,
    backgroundColor: '#FEF0ED' },
  methodBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5C4A41' },
  methodBtnTextActive: {
    color: BRAND },
  inputLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#A39081',
    letterSpacing: 1.2,
    marginBottom: 6 },
  cashInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    height: 46 },
  cashPrefix: {
    fontSize: 14,
    fontWeight: '800',
    color: '#A39081',
    marginRight: 6 },
  cashTextInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15' },
  quickCashContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8 },
  quickCashChip: {
    backgroundColor: '#FDFCFB',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minWidth: 72 },
  quickCashChipText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#5C4A41' },
  changeBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#E6F7F0',
    borderRadius: 8,
    padding: 12,
    marginTop: 12 },
  changeLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: GREEN },
  changeValue: {
    fontSize: 14,
    fontWeight: '900',
    color: GREEN },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10 },
  modalActionBtn: {
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center' },
  modalActionText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#fff' },
  // ── NEW PAYMENT FULL-SCREEN STYLES ──
  payFullSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '95%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: Platform.OS === 'ios' ? 30 : 12,
    overflow: 'hidden' },
  payHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F4EAE1' },
  payHeaderTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#2A1C15',
    flex: 1,
    textAlign: 'center' },
  payHeaderClose: {
    position: 'absolute',
    right: 16,
    padding: 6 },
  payTotalBox: {
    backgroundColor: BRAND,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center' },
  payTotalLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.75)',
    letterSpacing: 1.5,
    marginBottom: 2 },
  payTotalValue: {
    fontSize: 38,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: -1 },
  payMethodRow: {
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 8 },
  payMethodBtn: {
    flex: 1,
    height: 56,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#E2D8D0',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FAFAFA' },
  payMethodBtnActive: {
    backgroundColor: BRAND,
    borderColor: BRAND },
  payMethodBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#A39081' },
  payMethodBtnTextActive: {
    color: '#fff' },
  payCashDisplay: {
    marginHorizontal: 12,
    marginBottom: 4,
    backgroundColor: '#F9F6F3',
    borderWidth: 1,
    borderColor: '#EFE6DE',
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 10 },
  payCashLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#A39081',
    letterSpacing: 1.2,
    marginBottom: 4 },
  payCashRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8 },
  payCashPrefix: {
    fontSize: 20,
    fontWeight: '800',
    color: '#A39081',
    marginBottom: 2 },
  payCashAmount: {
    fontSize: 32,
    fontWeight: '900',
    color: '#2A1C15',
    letterSpacing: -0.5 },
  payQuickRow: {
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: 12,
    marginBottom: 4 },
  payQuickBtn: {
    flex: 1,
    height: 44,
    borderRadius: 4,
    backgroundColor: '#F4EAE1',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EFE6DE' },
  payQuickBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#5C4A41' },
  payNumpadArea: {
    flex: 1,
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: 12 },
  payNumpadRow: {
    flexDirection: 'row',
    gap: 2,
    flex: 1 },
  payNumpadBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE6DE',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 2 },
  payNumpadBtnPressed: {
    backgroundColor: '#F0E8E3',
    borderColor: '#D4C5BB' },
  payNumpadBtnText: {
    fontSize: 26,
    fontWeight: '700',
    color: '#2A1C15' },
  payActionBtnDel: {
    flex: 1,
    backgroundColor: '#F4EAE1',
    borderWidth: 1,
    borderColor: '#EFE6DE',
    borderRadius: 2,
    justifyContent: 'center',
    alignItems: 'center' },
  payActionBtnClear: {
    flex: 1,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 2,
    justifyContent: 'center',
    alignItems: 'center' },
  payActionBtnClearText: {
    fontSize: 24,
    fontWeight: '900',
    color: '#EF4444' },
  payActionBtnPay: {
    flex: 2,
    backgroundColor: BRAND,
    borderRadius: 2,
    justifyContent: 'center',
    alignItems: 'center' },
  payActionBtnPayText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: 1 },
  payChangeBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginHorizontal: 12,
    marginTop: 4,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#6EE7B7' },
  payChangeLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: '#065F46',
    letterSpacing: 1 },
  payChangeValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#10B981' },
  payNonCashFooter: {
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: 12,
    paddingTop: 12 },
  payNonCashBtnCancel: {
    flex: 1,
    height: 60,
    borderRadius: 4,
    backgroundColor: '#F4EAE1',
    justifyContent: 'center',
    alignItems: 'center' },
  payNonCashBtnCancelText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#5C4A41' },
  payNonCashBtnPay: {
    flex: 2,
    height: 60,
    borderRadius: 4,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center' },
  payNonCashBtnPayText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#fff' },
  textInput: {
    height: 46,
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#2A1C15',
    fontWeight: '600' },
  sectionSubtitle: {
    fontSize: 12,
    color: '#5C4A41',
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 8 },
  variantItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    backgroundColor: '#FDFCFB',
    marginBottom: 10 },
  variantLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2A1C15' },
  variantPrice: {
    fontSize: 14,
    fontWeight: '800',
    color: '#f06209',
    marginTop: 2 },
  variantStock: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8A7A71' },
  // Tab Switch styles
  tabSwitchContainer: {
    flexDirection: 'row',
    backgroundColor: '#F4EAE1',
    borderRadius: 10,
    padding: 3,
    marginBottom: 14 },
  tabSwitchBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center' },
  tabSwitchBtnActive: {
    backgroundColor: '#fff' },
  tabSwitchText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#5C4A41' },
  tabSwitchTextActive: {
    color: BRAND },
  // FnB Mode Styles
  fnbBox: {
    backgroundColor: '#FDFCFB',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 10,
    marginBottom: 14 },
  fnbTypeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6 },
  fnbTypeBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center' },
  fnbTypeBtnActive: {
    borderColor: BRAND,
    backgroundColor: '#FEF0ED' },
  fnbTypeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5C4A41' },
  fnbTypeTextActive: {
    color: BRAND },
  inputLabelSmall: {
    fontSize: 9,
    fontWeight: '900',
    color: '#A39081',
    letterSpacing: 1,
    marginTop: 6,
    marginBottom: 4 },
  textInputSmall: {
    height: 36,
    backgroundColor: '#fff',
    borderRadius: 6,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 10,
    fontSize: 12,
    color: '#2A1C15',
    fontWeight: '600' },
  numpadContainer: {
    marginTop: 14,
    backgroundColor: '#F9F6F3',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#EFE6DE',
    padding: 8,
    gap: 8 },
  numpadRow: {
    flexDirection: 'row',
    gap: 8 },
  numpadBtn: {
    flex: 1,
    height: 64,
    backgroundColor: '#fff',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EFE6DE' },
  numpadBtnText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#2A1C15' } });
