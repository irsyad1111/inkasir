import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { usePrinterStore } from '../store/printerStore';
import { scanPrinters, connectToPrinter, printTestPage } from '../utils/printer-utility';
import { showAlert } from '../utils/showAlert';
import api from '../services/api';

const BRAND = '#f06209';
const BG = '#FCFCFC';

export default function PrinterSettingsScreen() {
  const router = useRouter();
  const printerStore = usePrinterStore();

  const [scanning, setScanning] = useState(false);
  const [devices, setDevices] = useState<any[]>([]);
  const [connectingMac, setConnectingMac] = useState(null);
  const [testPrinting, setTestPrinting] = useState(false);
  const [testPrintingKitchen, setTestPrintingKitchen] = useState(false);
  const [businessType, setBusinessType] = useState('retail');

  useEffect(() => {
    printerStore.loadSettings();
  }, []);

  useEffect(() => {
    const fetchBusinessType = async () => {
      try {
        const { data } = await api.get('/admin/store-settings');
        const type = data.settings?.business_type || 'retail';
        setBusinessType(type);
        if (type !== 'fnb' && printerStore.isKitchenEnabled) {
          printerStore.setKitchenEnabled(false);
        }
      } catch (err) {
        console.log('Failed fetching business type in printer settings:', err);
      }
    };
    fetchBusinessType();
  }, [printerStore.isKitchenEnabled]);

  const handleScanPrinters = async () => {
    setScanning(true);
    try {
      const list = await scanPrinters();
      setDevices(list);
      if (list.length === 0) {
        showAlert('Scan Selesai', 'Tidak ditemukan printer Bluetooth. Pastikan printer menyala dan bluetooth aktif.');
      }
    } catch (err: any) {
      showAlert('Gagal Scan', err.message || 'Gagal memindai perangkat Bluetooth.');
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    handleScanPrinters();
  }, []);

  const handleConnectPrinter = async (device: any, role: 'cashier' | 'kitchen') => {
    setConnectingMac(device.mac_address);
    try {
      await connectToPrinter(device.mac_address);
      if (role === 'cashier') {
        await printerStore.setSelectedPrinter(device);
        await printerStore.setEnabled(true);
      } else {
        await printerStore.setSelectedKitchenPrinter(device);
        await printerStore.setKitchenEnabled(true);
      }
      showAlert('Tersambung', `Berhasil menyambungkan ke ${device.device_name} sebagai Printer ${role === 'cashier' ? 'Kasir' : 'Dapur'}`);
    } catch (err: any) {
      showAlert('Gagal Sambung', err.message || 'Gagal menyambungkan ke printer.');
    } finally {
      setConnectingMac(null);
    }
  };

  const handleTestPrint = async () => {
    setTestPrinting(true);
    try {
      await printTestPage(printerStore.paperSize);
      showAlert('Sukses', 'Halaman test telah dikirim ke Printer Kasir!');
    } catch (err: any) {
      showAlert('Gagal Print', err.message || 'Gagal mencetak halaman test.');
    } finally {
      setTestPrinting(false);
    }
  };

  const handleTestPrintKitchen = async () => {
    if (!printerStore.selectedKitchenPrinter) return;
    setTestPrintingKitchen(true);
    try {
      await connectToPrinter(printerStore.selectedKitchenPrinter.mac_address);
      await printTestPage(printerStore.kitchenPaperSize);
      showAlert('Sukses', 'Halaman test telah dikirim ke Printer Dapur!');
    } catch (err: any) {
      showAlert('Gagal Print', err.message || 'Gagal mencetak halaman test.');
    } finally {
      setTestPrintingKitchen(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: BG }}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Pengaturan Printer</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          {/* Toggle Enable Printer */}
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Aktifkan Printer</Text>
              <Text style={styles.toggleSub}>Gunakan printer thermal untuk cetak struk kasir.</Text>
            </View>
            <TouchableOpacity 
              onPress={() => printerStore.setEnabled(!printerStore.isEnabled)}
              activeOpacity={0.8}
              style={[styles.toggleBtn, { backgroundColor: printerStore.isEnabled ? BRAND : '#E2E8F0' }]}
            >
              <View style={[styles.toggleCircle, { transform: [{ translateX: printerStore.isEnabled ? 18 : 2 }] }]} />
            </TouchableOpacity>
          </View>

          {printerStore.isEnabled && (
            <>
              {/* Toggle Auto Print */}
              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleTitle}>Cetak Otomatis</Text>
                  <Text style={styles.toggleSub}>Langsung cetak struk setelah transaksi berhasil.</Text>
                </View>
                <TouchableOpacity 
                  onPress={() => printerStore.setAutoPrint(!printerStore.isAutoPrint)}
                  activeOpacity={0.8}
                  style={[styles.toggleBtn, { backgroundColor: printerStore.isAutoPrint ? BRAND : '#E2E8F0' }]}
                >
                  <View style={[styles.toggleCircle, { transform: [{ translateX: printerStore.isAutoPrint ? 18 : 2 }] }]} />
                </TouchableOpacity>
              </View>

              {/* Printer Paper Size Option */}
              <Text style={styles.inputLabel}>Ukuran Kertas Printer Kasir</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                {[
                  { key: '58mm', label: '58 mm' },
                  { key: '80mm', label: '80 mm' }
                ].map((sz) => (
                  <TouchableOpacity
                    key={sz.key}
                    style={[
                      styles.tabButton,
                      { flex: 1, height: 42, justifyContent: 'center', alignItems: 'center' },
                      printerStore.paperSize === sz.key && { backgroundColor: BRAND, borderColor: BRAND }
                    ]}
                    onPress={() => printerStore.setPaperSize(sz.key as any)}
                  >
                    <Text style={[styles.tabButtonText, printerStore.paperSize === sz.key && styles.tabButtonTextActiveInverse]}>
                      {sz.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Toggle Kitchen Printer */}
              {businessType === 'fnb' && (
                <>
                  <View style={styles.toggleRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.toggleTitle}>Aktifkan Printer Dapur</Text>
                      <Text style={styles.toggleSub}>Gunakan printer tambahan untuk orderan dapur.</Text>
                    </View>
                    <TouchableOpacity 
                      onPress={() => printerStore.setKitchenEnabled(!printerStore.isKitchenEnabled)}
                      activeOpacity={0.8}
                      style={[styles.toggleBtn, { backgroundColor: printerStore.isKitchenEnabled ? BRAND : '#E2E8F0' }]}
                    >
                      <View style={[styles.toggleCircle, { transform: [{ translateX: printerStore.isKitchenEnabled ? 18 : 2 }] }]} />
                    </TouchableOpacity>
                  </View>

                  {printerStore.isKitchenEnabled && (
                    <>
                      <Text style={styles.inputLabel}>Ukuran Kertas Printer Dapur</Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                        {[
                          { key: '58mm', label: '58 mm' },
                          { key: '80mm', label: '80 mm' }
                        ].map((sz) => (
                          <TouchableOpacity
                            key={sz.key}
                            style={[
                              styles.tabButton,
                              { flex: 1, height: 42, justifyContent: 'center', alignItems: 'center' },
                              printerStore.kitchenPaperSize === sz.key && { backgroundColor: BRAND, borderColor: BRAND }
                            ]}
                            onPress={() => printerStore.setKitchenPaperSize(sz.key as any)}
                          >
                            <Text style={[styles.tabButtonText, printerStore.kitchenPaperSize === sz.key && styles.tabButtonTextActiveInverse]}>
                              {sz.label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </>
                  )}
                </>
              )}

              {/* Print Action Buttons */}
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
                <TouchableOpacity 
                  onPress={handleTestPrint}
                  disabled={testPrinting}
                  style={{ flex: 1, backgroundColor: '#FFF7ED', borderWidth: 1.2, borderColor: '#FED7AA', paddingVertical: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
                >
                  {testPrinting ? (
                    <ActivityIndicator size="small" color={BRAND} />
                  ) : (
                    <Text style={{ fontSize: 13, color: BRAND, fontWeight: '800' }}>Test Print Kasir</Text>
                  )}
                </TouchableOpacity>

                {printerStore.isKitchenEnabled && printerStore.selectedKitchenPrinter && (
                  <TouchableOpacity 
                    onPress={handleTestPrintKitchen}
                    disabled={testPrintingKitchen}
                    style={{ flex: 1, backgroundColor: '#F3E8FF', borderWidth: 1.2, borderColor: '#D8B4FE', paddingVertical: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
                  >
                    {testPrintingKitchen ? (
                      <ActivityIndicator size="small" color="#722ED1" />
                    ) : (
                      <Text style={{ fontSize: 13, color: '#722ED1', fontWeight: '800' }}>Test Print Dapur</Text>
                    )}
                  </TouchableOpacity>
                )}
              </View>

              {/* Bluetooth scan results */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, marginTop: 10 }}>
                <Text style={[styles.inputLabel, { marginBottom: 0 }]}>Perangkat Bluetooth Tersedia</Text>
                <TouchableOpacity 
                  onPress={handleScanPrinters}
                  disabled={scanning}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                >
                  {scanning ? (
                    <ActivityIndicator size="small" color={BRAND} />
                  ) : (
                    <>
                      <MaterialCommunityIcons name="cached" size={16} color={BRAND} />
                      <Text style={{ fontSize: 12, color: BRAND, fontWeight: '700' }}>Pindai Ulang</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {scanning ? (
                <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color={BRAND} />
                  <Text style={{ fontSize: 12, color: '#A39081', marginTop: 8, fontWeight: '600' }}>Mencari printer Bluetooth...</Text>
                </View>
              ) : devices.length === 0 ? (
                <View style={{ paddingVertical: 20, alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 10, marginBottom: 16 }}>
                  <Text style={{ fontSize: 12, color: '#A39081', fontWeight: '600' }}>Tidak ada perangkat terdeteksi.</Text>
                </View>
              ) : (
                <View style={{ marginBottom: 16, gap: 8 }}>
                  {devices.map((device: any, idx) => {
                    const isConnecting = connectingMac === device.mac_address;
                    const isSelectedCashier = printerStore.selectedPrinter?.mac_address === device.mac_address;
                    const isSelectedKitchen = printerStore.selectedKitchenPrinter?.mac_address === device.mac_address;
                    
                    return (
                      <View
                        key={idx}
                        style={[
                          styles.contactItem,
                          (isSelectedCashier || isSelectedKitchen) && { borderColor: isSelectedCashier ? '#10B981' : '#722ED1', backgroundColor: isSelectedCashier ? '#ECFDF5' : '#F3E8FF' }
                        ]}
                      >
                        <MaterialCommunityIcons 
                          name="bluetooth" 
                          size={20} 
                          color={isSelectedCashier ? '#10B981' : (isSelectedKitchen ? '#722ED1' : '#A39081')} 
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.contactTitle}>{device.device_name}</Text>
                          <Text style={styles.contactDetail}>{device.mac_address}</Text>
                        </View>
                        {isConnecting ? (
                          <ActivityIndicator size="small" color={BRAND} />
                        ) : (
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            {isSelectedCashier ? (
                              <View style={{ backgroundColor: '#10B981', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 }}>
                                <Text style={{ fontSize: 9, color: '#FFF', fontWeight: '800' }}>KASIR</Text>
                              </View>
                            ) : isSelectedKitchen ? (
                              <View style={{ backgroundColor: '#722ED1', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 }}>
                                <Text style={{ fontSize: 9, color: '#FFF', fontWeight: '800' }}>DAPUR</Text>
                              </View>
                            ) : (
                              <>
                                <TouchableOpacity 
                                  onPress={() => handleConnectPrinter(device, 'cashier')}
                                  style={{ backgroundColor: '#ECFDF5', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#A7F3D0' }}
                                >
                                  <Text style={{ fontSize: 9, color: '#10B981', fontWeight: '800' }}>+ Kasir</Text>
                                </TouchableOpacity>
                                {printerStore.isKitchenEnabled && businessType === 'fnb' && (
                                  <TouchableOpacity 
                                    onPress={() => handleConnectPrinter(device, 'kitchen')}
                                    style={{ backgroundColor: '#F3E8FF', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#D8B4FE' }}
                                  >
                                    <Text style={{ fontSize: 9, color: '#722ED1', fontWeight: '800' }}>+ Dapur</Text>
                                  </TouchableOpacity>
                                )}
                              </>
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EFE8E3' },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center' },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: BRAND },
  scroll: {
    padding: 20 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 14,
    marginBottom: 16 },
  toggleTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 2 },
  toggleSub: {
    fontSize: 11,
    color: '#A39081',
    fontWeight: '500' },
  toggleBtn: {
    width: 44,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center' },
  toggleCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fff' },
  inputLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5C4A41',
    marginBottom: 6,
    paddingHorizontal: 2,
    textTransform: 'uppercase' },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    backgroundColor: '#FFFFFF' },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#A39081' },
  tabButtonTextActiveInverse: {
    color: '#FFFFFF' },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    gap: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1' },
  contactTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15' },
  contactDetail: {
    fontSize: 11,
    color: '#A39081',
    fontWeight: '600',
    marginTop: 1 } });
