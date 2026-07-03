import React, { useState, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, RefreshControl,
  Linking, TextInput as RNTextInput, TouchableOpacity,
  Platform, StatusBar as RNStatusBar
} from 'react-native';
import { Text, Avatar, ActivityIndicator, Snackbar, Portal, Dialog, Button, Divider, ProgressBar } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import api from '../../services/api';
import { showAlert } from '../../utils/showAlert';
import * as SecureStore from 'expo-secure-store';

const BRAND = '#f06209';
const BG = '#F7F7F7';

const formatCurrency = (val: number | string) => {
  const num = Math.round(Number(val || 0));
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export default function CRMScreen() {
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [members, setMembers] = useState<any[]>([]);
  const [filteredMembers, setFilteredMembers] = useState<any[]>([]);
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [activeActionMemberId, setActiveActionMemberId] = useState<number | null>(null);

  // Delete Member verification states
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteSelectedMember, setDeleteSelectedMember] = useState<any>(null);
  const [deleteConfirmCode, setDeleteConfirmCode] = useState('');
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deletingLoading, setDeletingLoading] = useState(false);

  const [viewMode, setViewMode] = useState<'list' | 'blast'>('list');
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<'template_1' | 'template_2' | 'template_3'>('template_1');
  const [blastTemplates, setBlastTemplates] = useState({
    template_1: 'Halo {name},\n\nKami memiliki penawaran spesial minggu ini khusus untuk member kami! Sisa poin loyalitas Anda saat ini adalah {total_points} poin.\n\nSelamat berbelanja kembali!',
    template_2: 'Halo {name},\n\nTerima kasih telah menjadi pelanggan setia di toko kami! Kode member Anda adalah {member_code}.\n\nSemoga harimu menyenangkan!',
    template_3: 'Halo {name},\n\nYuk tukarkan poin loyalitas Anda ({total_points} poin) dengan reward menarik di outlet kami.\n\nSampai jumpa!'
  });
  const [blastMessage, setBlastMessage] = useState('');
  const [blastDelay, setBlastDelay] = useState(15);
  const [blastProgress, setBlastProgress] = useState(0);
  const [blastLogs, setBlastLogs] = useState<string[]>([]);
  const [isBlasting, setIsBlasting] = useState(false);
  const blastCancelRef = React.useRef(false);

  // InWhatsApp connection status
  const [inwhatsappStatus, setInwhatsappStatus] = useState<'idle' | 'checking' | 'connected' | 'disconnected'>('idle');
  const [inwhatsappMessage, setInwhatsappMessage] = useState('');
  const [inwhatsappDevice, setInwhatsappDevice] = useState('');

  const checkInwhatsappStatus = async () => {
    setInwhatsappStatus('checking');
    setInwhatsappMessage('');
    try {
      const res = await api.get('/admin/inwhatsapp/status');
      const data = res.data;
      setInwhatsappStatus(data.status === 'connected' ? 'connected' : 'disconnected');
      setInwhatsappMessage(data.message || '');
      setInwhatsappDevice(data.device || data.name || '');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal cek status InWhatsApp.';
      setInwhatsappStatus('disconnected');
      setInwhatsappMessage(msg);
    }
  };

  const handleOpenBlastModal = async () => {
    setBlastProgress(0);
    setBlastLogs([]);
    setIsBlasting(false);
    blastCancelRef.current = false;
    
    // Load saved templates from SecureStore
    try {
      const savedT1 = await SecureStore.getItemAsync('blast_template_1');
      const savedT2 = await SecureStore.getItemAsync('blast_template_2');
      const savedT3 = await SecureStore.getItemAsync('blast_template_3');
      
      const updated = {
        template_1: savedT1 || 'Halo {name},\n\nKami memiliki penawaran spesial minggu ini khusus untuk member kami! Sisa poin loyalitas Anda saat ini adalah {total_points} poin.\n\nSelamat berbelanja kembali!',
        template_2: savedT2 || 'Halo {name},\n\nTerima kasih telah menjadi pelanggan setia di toko kami! Kode member Anda adalah {member_code}.\n\nSemoga harimu menyenangkan!',
        template_3: savedT3 || 'Halo {name},\n\nYuk tukarkan poin loyalitas Anda ({total_points} poin) dengan reward menarik di outlet kami.\n\nSampai jumpa!'
      };
      
      setBlastTemplates(updated);
      setSelectedTemplateKey('template_1');
      setBlastMessage(updated.template_1);
    } catch (err) {
      setBlastMessage('Halo {name},\n\nKami memiliki penawaran spesial minggu ini khusus untuk member kami! Sisa poin loyalitas Anda saat ini adalah {total_points} poin.\n\nSelamat berbelanja kembali!');
    }
    
    setViewMode('blast');
    checkInwhatsappStatus();
  };

  const handleTemplateChange = (key: 'template_1' | 'template_2' | 'template_3') => {
    setSelectedTemplateKey(key);
    setBlastMessage(blastTemplates[key]);
  };

  const handleSaveCurrentTemplate = async () => {
    const updated = {
      ...blastTemplates,
      [selectedTemplateKey]: blastMessage
    };
    setBlastTemplates(updated);
    
    const storageKey = selectedTemplateKey === 'template_1' ? 'blast_template_1' :
                       selectedTemplateKey === 'template_2' ? 'blast_template_2' : 'blast_template_3';
    try {
      await SecureStore.setItemAsync(storageKey, blastMessage);
      showToast('Template berhasil disimpan.');
    } catch (err) {
      showToast('Gagal menyimpan template.');
    }
  };

  const handleStartBlast = async () => {
    if (!blastMessage.trim()) {
      showToast('Pesan blast tidak boleh kosong!');
      return;
    }
    setIsBlasting(true);
    setBlastProgress(0);
    setBlastLogs(['Memulai proses blast WhatsApp...']);
    blastCancelRef.current = false;

    // Filter members that have valid phone numbers
    const validMembers = members.filter(m => m.phone && m.phone !== '-' && m.phone.trim() !== '');
    if (validMembers.length === 0) {
      setBlastLogs(prev => [...prev, '[GAGAL] Tidak ada member dengan nomor HP valid untuk diblast.']);
      setIsBlasting(false);
      return;
    }

    setBlastLogs(prev => [...prev, `Ditemukan ${validMembers.length} member penerima.`]);

    let sentCount = 0;
    for (let i = 0; i < validMembers.length; i++) {
      if (blastCancelRef.current) {
        setBlastLogs(prev => [...prev, '[BATAL] Blast WhatsApp dibatalkan oleh pengguna.']);
        break;
      }

      const member = validMembers[i];

      // Replaces dynamic tags
      const formattedMsg = blastMessage
        .replace(/{name}/g, member.name || '')
        .replace(/{member_code}/g, member.member_code || '')
        .replace(/{total_points}/g, member.points || '0');

      setBlastLogs(prev => [...prev, `[KIRIM] Mengirim ke ${member.name} (${member.phone})...`]);

      try {
        await api.post(`/admin/members/${member.id}/send-whatsapp`, { message: formattedMsg });
        sentCount++;
        setBlastLogs(prev => [...prev, `[SUKSES] Berhasil dikirim ke ${member.name}.`]);
      } catch (err: any) {
        const errMsg = err.response?.data?.message || 'Gagal mengirim';
        setBlastLogs(prev => [...prev, `[GAGAL] Gagal ke ${member.name}: ${errMsg}`]);
      }

      const progressPercent = Math.round(((i + 1) / validMembers.length) * 100);
      setBlastProgress(progressPercent / 100); // ProgressBar in react-native-paper accepts 0 to 1 value!

      if (i < validMembers.length - 1 && !blastCancelRef.current) {
        setBlastLogs(prev => [...prev, `[PROSES] Menunggu ${blastDelay} detik sebelum kontak berikutnya...`]);
        // wait for configured delay
        for (let sec = 0; sec < blastDelay; sec++) {
          if (blastCancelRef.current) break;
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
    }

    setBlastLogs(prev => [...prev, `[SELESAI] Selesai! Berhasil mengirim ${sentCount} dari ${validMembers.length} pesan.`]);
    setIsBlasting(false);
  };

  const [historyVisible, setHistoryVisible] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [memberHistory, setMemberHistory] = useState<any[]>([]);
  const [activeMember, setActiveMember] = useState<any>(null);

  const [waModalVisible, setWaModalVisible] = useState(false);
  const [waSelectedMember, setWaSelectedMember] = useState<any>(null);
  const [waMessage, setWaMessage] = useState('');
  const [sendingWa, setSendingWa] = useState(false);

  const applyTemplate = (type: string, member: any) => {
    let text = '';
    if (type === 'greet') {
      text = `Halo ${member.name}, terima kasih telah menjadi pelanggan setia kami! Semoga harimu menyenangkan.`;
    } else if (type === 'points') {
      text = `Halo ${member.name}, sisa poin loyalitas Anda saat ini adalah ${formatCurrency(member.points || 0)} poin. Kumpulkan terus poin Anda dan tukarkan dengan promo menarik!`;
    } else if (type === 'promo') {
      text = `Halo ${member.name}, ada promo spesial khusus member hari ini di toko kami! Kunjungi outlet terdekat untuk info selengkapnya.`;
    }
    setWaMessage(text);
  };

  const handleSendWa = async () => {
    if (!waMessage.trim()) {
      showToast('Pesan tidak boleh kosong!');
      return;
    }
    setSendingWa(true);
    try {
      await api.post(`/admin/members/${waSelectedMember.id}/send-whatsapp`, { message: waMessage });
      showToast(`Berhasil mengirim WhatsApp ke ${waSelectedMember.name}`);
      setWaModalVisible(false);
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Gagal mengirim WhatsApp';
      showToast(errMsg);
    } finally {
      setSendingWa(false);
    }
  };

  const handleOpenHistory = async (member: any) => {
    setActiveMember(member);
    setHistoryVisible(true);
    setHistoryLoading(true);
    try {
      const response = await api.get('/admin/transactions', { params: { member_id: member.id, per_page: 50 } });
      const rawData = response.data.data ? response.data.data : response.data;
      setMemberHistory(rawData || []);
    } catch (err) {
      showToast('Gagal memuat riwayat belanja member.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const showToast = (msg: string) => {
    setSnackbarMessage(msg);
    setSnackbarVisible(true);
  };

  const fetchMembers = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/members');
      const rawData = response.data.data ? response.data.data : response.data;
      const mapped = rawData.map((m: any) => ({
        id: m.id,
        name: m.name || 'Member Tanpa Nama',
        phone: m.phone || '-',
        member_code: m.member_code || '-',
        tier: m.tier || 'Bronze Member',
        points: Math.round(Number(m.total_points || 0)),
        color: m.tier === 'Gold' || m.tier === 'Gold Member' ? '#eab308' : 
               m.tier === 'Silver' || m.tier === 'Silver Member' ? '#94a3b8' : '#b45309',
      }));
      setMembers(mapped);
      setFilteredMembers(mapped);
    } catch (e) {
      console.log('Failed fetching member list:', e);
      showToast('Gagal menghubungkan ke database CRM.');
      setMembers([]);
      setFilteredMembers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  const handleDeleteMember = async () => {
    if (!deleteSelectedMember) return;
    if (deleteConfirmInput !== deleteConfirmCode) {
      showToast('Kode verifikasi salah.');
      return;
    }
    setDeletingLoading(true);
    try {
      await api.delete(`/admin/members/${deleteSelectedMember.id}`);
      showToast('Member berhasil dihapus.');
      setDeleteModalVisible(false);
      setActiveActionMemberId(null);
      fetchMembers();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Gagal menghapus member.';
      showToast(errMsg);
    } finally {
      setDeletingLoading(false);
    }
  };

  const handleConfirmDelete = (member: any) => {
    const randomCode = Math.floor(1000 + Math.random() * 9000).toString();
    setDeleteSelectedMember(member);
    setDeleteConfirmCode(randomCode);
    setDeleteConfirmInput('');
    setDeleteModalVisible(true);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchMembers();
    setRefreshing(false);
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (!query) {
      setFilteredMembers(members);
      return;
    }
    const filtered = members.filter((member) =>
      member.name.toLowerCase().includes(query.toLowerCase()) ||
      member.phone.includes(query)
    );
    setFilteredMembers(filtered);
  };

  const handleContactMember = (member: any) => {
    if (!member.phone || member.phone === '-') {
      showToast('Nomor HP member tidak valid!');
      return;
    }
    setWaSelectedMember(member);
    setWaMessage(`Halo ${member.name}, terima kasih telah menjadi pelanggan setia kami! Semoga harimu menyenangkan.`);
    setWaModalVisible(true);
  };

  if (loading && members.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={BRAND} />
        <Text style={styles.loadingText}>Menghubungkan ke database CRM...</Text>
      </View>
    );
  }

  if (viewMode === 'blast') {
    return (
      <View style={[styles.container, { backgroundColor: '#FDFCFB' }]}>
        <StatusBar style="dark" />

        {/* Header */}
        <View style={styles.whiteHeader}>
          <TouchableOpacity onPress={() => {
            if (isBlasting) {
              showAlert('Peringatan', 'Harap batalkan pengiriman terlebih dahulu sebelum kembali.');
              return;
            }
            setViewMode('list');
          }} style={styles.headerIconBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color="#f06209" />
          </TouchableOpacity>
          <Text style={[styles.whiteHeaderTitle, { color: '#f06209', fontWeight: '900' }]}>
            Blast WhatsApp Massal
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Form area / Log area */}
        <View style={{ flex: 1, paddingHorizontal: 16, marginTop: 12 }}>
          {!isBlasting ? (
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 4, paddingBottom: 40 }}>
              
              {/* InWhatsApp Status Card */}
              <View style={{
                borderRadius: 12,
                padding: 12,
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 10,
                backgroundColor:
                  inwhatsappStatus === 'connected' ? '#ECFDF5' :
                  inwhatsappStatus === 'disconnected' ? '#FEF2F2' :
                  inwhatsappStatus === 'checking' ? '#EFF6FF' : '#F8FAFC',
                borderWidth: 1.2,
                borderColor:
                  inwhatsappStatus === 'connected' ? '#10B981' :
                  inwhatsappStatus === 'disconnected' ? '#EF4444' :
                  inwhatsappStatus === 'checking' ? '#3B82F6' : '#E2E8F0',
                marginBottom: 16,
              }}>
                {inwhatsappStatus === 'checking' ? (
                  <ActivityIndicator size={16} color="#3B82F6" />
                ) : (
                  <MaterialCommunityIcons
                    name={
                      inwhatsappStatus === 'connected' ? 'check-circle' :
                      inwhatsappStatus === 'disconnected' ? 'close-circle' : 'help-circle-outline'
                    }
                    size={20}
                    color={
                      inwhatsappStatus === 'connected' ? '#10B981' :
                      inwhatsappStatus === 'disconnected' ? '#EF4444' : '#94A3B8'
                    }
                  />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={{
                    fontSize: 12,
                    fontWeight: '800',
                    color:
                      inwhatsappStatus === 'connected' ? '#059669' :
                      inwhatsappStatus === 'disconnected' ? '#DC2626' :
                      inwhatsappStatus === 'checking' ? '#2563EB' : '#64748B',
                  }}>
                    {inwhatsappStatus === 'checking' ? 'Mengecek koneksi InWhatsApp...' :
                     inwhatsappStatus === 'connected' ? `InWhatsApp Terhubung${inwhatsappDevice ? ` (${inwhatsappDevice})` : ''}` :
                     inwhatsappStatus === 'disconnected' ? 'InWhatsApp Tidak Terhubung' :
                     'Status InWhatsApp belum dicek'}
                  </Text>
                  {inwhatsappMessage !== '' && inwhatsappStatus !== 'checking' && (
                    <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2, lineHeight: 15 }}>{inwhatsappMessage}</Text>
                  )}
                </View>
                <TouchableOpacity
                  onPress={checkInwhatsappStatus}
                  disabled={inwhatsappStatus === 'checking'}
                  style={{ padding: 4 }}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons
                    name="refresh"
                    size={18}
                    color={inwhatsappStatus === 'checking' ? '#CBD5E1' : '#64748B'}
                  />
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                <MaterialCommunityIcons name="account-group-outline" size={18} color="#f06209" />
                <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '700' }}>
                  Penerima Terdeteksi: {members.filter(m => m.phone && m.phone !== '-' && m.phone.trim() !== '').length} Member
                </Text>
              </View>

              <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '800', marginBottom: 6 }}>Pilih Template Blast:</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                {(['template_1', 'template_2', 'template_3'] as const).map((key, idx) => (
                  <TouchableOpacity
                    key={key}
                    onPress={() => handleTemplateChange(key)}
                    style={{
                      flex: 1,
                      backgroundColor: selectedTemplateKey === key ? '#FFF5EB' : '#F8FAFC',
                      borderColor: selectedTemplateKey === key ? '#f06209' : '#E2E8F0',
                      borderWidth: 1.2,
                      borderRadius: 10,
                      paddingVertical: 10,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={{
                      fontSize: 12,
                      fontWeight: '800',
                      color: selectedTemplateKey === key ? '#f06209' : '#64748B'
                    }}>
                      Template {idx + 1}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                onPress={handleSaveCurrentTemplate}
                style={{
                  backgroundColor: '#FAF5F1',
                  borderColor: '#F0E5DE',
                  borderWidth: 1.2,
                  borderRadius: 10,
                  paddingVertical: 10,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  marginBottom: 16,
                }}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="content-save-outline" size={16} color="#f06209" />
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#f06209' }}>
                  Simpan Perubahan Template
                </Text>
              </TouchableOpacity>

              <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '800', marginBottom: 6 }}>Pesan Template:</Text>
              <RNTextInput
                multiline
                numberOfLines={8}
                value={blastMessage}
                onChangeText={setBlastMessage}
                style={{
                  borderWidth: 1.2,
                  borderColor: '#F4EAE1',
                  borderRadius: 12,
                  padding: 12,
                  height: 180,
                  textAlignVertical: 'top',
                  color: '#1E293B',
                  backgroundColor: '#FFF',
                  fontSize: 13,
                  lineHeight: 20,
                  fontWeight: '600',
                }}
                placeholder="Ketik template pesan di sini..."
              />

              {/* Dynamic tag helper buttons */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, marginBottom: 16 }}>
                <TouchableOpacity
                  onPress={() => setBlastMessage(prev => prev + ' {name}')}
                  style={{ backgroundColor: '#E0F2FE', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="account-outline" size={14} color="#0369A1" />
                  <Text style={{ fontSize: 11, color: '#0369A1', fontWeight: 'bold' }}>Tag Nama</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setBlastMessage(prev => prev + ' {member_code}')}
                  style={{ backgroundColor: '#F3E8FF', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="barcode-scan" size={14} color="#6B21A8" />
                  <Text style={{ fontSize: 11, color: '#6B21A8', fontWeight: 'bold' }}>Tag Kode</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setBlastMessage(prev => prev + ' {total_points}')}
                  style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="star-outline" size={14} color="#B45309" />
                  <Text style={{ fontSize: 11, color: '#B45309', fontWeight: 'bold' }}>Tag Poin</Text>
                </TouchableOpacity>
              </View>

              <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '800', marginBottom: 6 }}>Interval Jeda (Detik):</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <RNTextInput
                  keyboardType="numeric"
                  value={String(blastDelay)}
                  onChangeText={(val) => setBlastDelay(Number(val.replace(/[^0-9]/g, '')) || 5)}
                  style={{
                    borderWidth: 1.2,
                    borderColor: '#F4EAE1',
                    borderRadius: 10,
                    padding: 10,
                    color: '#1E293B',
                    backgroundColor: '#FFF',
                    fontSize: 13,
                    width: 80,
                    fontWeight: '600',
                  }}
                />
                <Text style={{ flex: 1, fontSize: 11, color: '#8A7A71', lineHeight: 15, fontWeight: '600' }}>
                  Jeda waktu antar pesan bertujuan untuk meminimalisir risiko pemblokiran nomor WhatsApp Anda oleh pihak WhatsApp (anti-spam). Disarankan menggunakan jeda minimal 15 detik.
                </Text>
              </View>
            </ScrollView>
          ) : (
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1E293B', marginBottom: 6 }}>
                Mengirim WhatsApp... ({Math.round(blastProgress * 100)}%)
              </Text>
              <ProgressBar progress={blastProgress} color="#25D366" style={{ height: 8, borderRadius: 4, marginBottom: 16 }} />

              <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '800', marginBottom: 6 }}>Log Pengiriman:</Text>
              <ScrollView
                style={{
                  flex: 1,
                  backgroundColor: '#1E1B18',
                  borderRadius: 12,
                  padding: 12,
                  borderWidth: 1.2,
                  borderColor: '#E6D8CE',
                }}
                contentContainerStyle={{ paddingBottom: 10 }}
              >
                {blastLogs.map((log, idx) => {
                  let color = '#E6D8CE';
                  let logText = log;
                  
                  if (log.includes('[SUKSES]')) {
                    color = '#10B981';
                    logText = log.replace('[SUKSES]', 'Sukses:');
                  } else if (log.includes('[GAGAL]')) {
                    color = '#EF4444';
                    logText = log.replace('[GAGAL]', 'Gagal:');
                  } else if (log.includes('[BATAL]')) {
                    color = '#F59E0B';
                    logText = log.replace('[BATAL]', 'Batal:');
                  } else if (log.includes('[PROSES]')) {
                    color = '#FBBF24';
                    logText = log.replace('[PROSES]', 'Menunggu:');
                  } else if (log.includes('[SELESAI]')) {
                    color = '#10B981';
                    logText = log.replace('[SELESAI]', 'Selesai:');
                  } else if (log.includes('[KIRIM]')) {
                    color = '#3B82F6';
                    logText = log.replace('[KIRIM]', 'Kirim:');
                  }
                  
                  return (
                    <Text key={idx} style={{ color, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
                      {logText}
                    </Text>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Sticky Action Footer */}
        <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 10, borderTopWidth: 1.2, borderTopColor: '#F4EAE1', backgroundColor: '#FFF' }}>
          {!isBlasting ? (
            <>
              <TouchableOpacity
                style={{
                  backgroundColor: inwhatsappStatus === 'connected' ? BRAND : '#CBD5E1',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                  gap: 8,
                }}
                onPress={handleStartBlast}
                activeOpacity={0.85}
                disabled={inwhatsappStatus !== 'connected'}
              >
                <MaterialCommunityIcons name="whatsapp" size={20} color="#FFF" />
                <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 14 }}>Mulai Blast WhatsApp</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  backgroundColor: '#F1F5F9',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() => setViewMode('list')}
                activeOpacity={0.8}
              >
                <Text style={{ color: '#64748B', fontWeight: '800', fontSize: 14 }}>Kembali</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={{
                backgroundColor: '#EF4444',
                borderRadius: 12,
                paddingVertical: 14,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onPress={() => {
                blastCancelRef.current = true;
                setBlastLogs(prev => [...prev, '⏳ Membatalkan pengiriman...']);
              }}
              activeOpacity={0.85}
            >
              <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 14 }}>Batalkan Pengiriman</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: '#FDFCFB' }]}>
      <StatusBar style="dark" />

      {/* Dynamic Status-Bar proofed Custom White Header */}
      <View style={styles.whiteHeader}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#f06209" />
        </TouchableOpacity>
        <Text style={[styles.whiteHeaderTitle, { color: '#f06209', fontWeight: '900' }]}>
          CRM & Keanggotaan
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Sub Header Section containing Search and WhatsApp Blast Button */}
      <View style={styles.listSubHeader}>
        <View style={styles.customSearchContainer}>
          <MaterialCommunityIcons name="magnify" size={22} color="#8A7A71" />
          <RNTextInput
            placeholder="Cari nama member atau nomor HP..."
            value={searchQuery}
            onChangeText={handleSearch}
            style={styles.customSearchInput}
            placeholderTextColor="#A78B7A"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => handleSearch('')}>
              <MaterialCommunityIcons name="close-circle" size={18} color="#8A7A71" />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          style={styles.mockupBlastBtn}
          onPress={handleOpenBlastModal}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons name="whatsapp" size={18} color="#FFF" style={{ marginRight: 6 }} />
          <Text style={styles.mockupBlastBtnText}>
            Blast WA Massal ({members.filter(m => m.phone && m.phone !== '-' && m.phone.trim() !== '').length} Member)
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1, paddingHorizontal: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f06209']} tintColor="#f06209" />}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingTop: 12, paddingBottom: 100 }}>
          {filteredMembers.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="account-search-outline" size={48} color="#94A3B8" />
              <Text style={styles.emptyText}>Member Tidak Ditemukan</Text>
              <Text style={styles.emptySubtext}>Coba ketik kata kunci nama atau nomor HP lainnya.</Text>
            </View>
          ) : (
            filteredMembers.map((member) => (
              <View key={member.id} style={styles.mockupCard}>
                <TouchableOpacity
                  onPress={() => handleOpenHistory(member)}
                  activeOpacity={0.8}
                  style={styles.mockupCardPressable}
                >
                  <View style={styles.mockupCardLeft}>
                    <Avatar.Text 
                      size={44} 
                      label={member.name.substring(0, 2).toUpperCase()} 
                      style={{ backgroundColor: member.color + '15', borderWidth: 1, borderColor: '#F4EAE1' }}
                      color={member.color}
                      labelStyle={{ fontWeight: '800', fontSize: 14 }}
                    />
                    
                    <View style={styles.mockupDetails}>
                      <Text style={styles.mockupName}>{member.name}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
                        <MaterialCommunityIcons name="phone-outline" size={12} color="#8A7A71" />
                        <Text style={[styles.mockupSku, { marginLeft: 3, marginTop: 0 }]}>{member.phone}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.mockupCardRight}>
                    <View style={[styles.mockupStatusBadge, { backgroundColor: member.color + '15' }]}>
                      <Text style={[styles.mockupStatusText, { color: member.color, textTransform: 'uppercase', fontSize: 8 }]}>
                        {member.tier}
                      </Text>
                    </View>
                    
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 4 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 8 }}>
                        <MaterialCommunityIcons name="star-circle" size={14} color="#F59E0B" />
                        <Text style={[styles.mockupPrice, { fontSize: 11, marginTop: 0, marginLeft: 3 }]}>
                          {formatCurrency(member.points || 0)} Poin
                        </Text>
                      </View>
                      
                      <TouchableOpacity
                        onPress={() => setActiveActionMemberId(activeActionMemberId === member.id ? null : member.id)}
                        style={styles.mockupThreeDots}
                      >
                        <MaterialCommunityIcons name="dots-vertical" size={24} color="#8A7A71" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>

                {/* Expandable beautiful Action Drawer */}
                {activeActionMemberId === member.id && (
                  <View style={styles.drawerActionBar}>
                    <TouchableOpacity
                      onPress={() => handleContactMember(member)}
                      style={styles.drawerBtn}
                    >
                      <MaterialCommunityIcons name="whatsapp" size={16} color="#10B981" />
                      <Text style={[styles.drawerBtnText, { color: '#10B981' }]}>Hubungi</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleOpenHistory(member)}
                      style={styles.drawerBtn}
                    >
                      <MaterialCommunityIcons name="history" size={16} color="#3B82F6" />
                      <Text style={[styles.drawerBtnText, { color: '#3B82F6' }]}>Riwayat</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleConfirmDelete(member)}
                      style={styles.drawerBtnLast}
                    >
                      <MaterialCommunityIcons name="delete" size={16} color="#EF4444" />
                      <Text style={[styles.drawerBtnText, { color: '#EF4444' }]}>Hapus</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Snackbar notification */}
      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={3000}
        style={styles.snackbar}
      >
        {snackbarMessage}
      </Snackbar>

      {/* Transaction History Modal */}
      <Portal>
        <Dialog
          visible={historyVisible}
          onDismiss={() => setHistoryVisible(false)}
          style={styles.detailDialog}
        >
          <View style={{ flex: 1, paddingVertical: 10 }}>
            <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={styles.dialogTitle}>Riwayat Belanja: {activeMember?.name}</Text>
            </View>

            <View style={{ flex: 1, paddingHorizontal: 20 }}>
              {historyLoading ? (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                  <ActivityIndicator color={BRAND} size="large" />
                </View>
              ) : memberHistory.length === 0 ? (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                  <Text style={{ textAlign: 'center', color: '#64748B' }}>
                    Belum ada riwayat transaksi untuk member ini.
                  </Text>
                </View>
              ) : (
                <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
                  {memberHistory.map((tx: any, idx: number) => (
                    <View key={idx} style={{ marginBottom: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={{ fontWeight: 'bold', color: '#1e40af' }}>{tx.transaction_code}</Text>
                        <Text style={{ fontWeight: 'bold', color: '#059669' }}>
                          Rp {formatCurrency(tx.total)}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>
                          {new Date(tx.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          {Number(tx.point_value) > 0 && (
                            <View style={{ backgroundColor: '#FEF2F2', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                              <Text style={{ fontSize: 10, color: '#EF4444', fontWeight: 'bold' }}>-{tx.point_redeemed} Pts</Text>
                            </View>
                          )}
                          {Number(tx.point_earned) > 0 && (
                            <View style={{ backgroundColor: '#ECFDF5', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                              <Text style={{ fontSize: 10, color: '#10B981', fontWeight: 'bold' }}>+{tx.point_earned} Pts</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            <View style={{ paddingHorizontal: 20, paddingBottom: 10, paddingTop: 10 }}>
              <TouchableOpacity
                style={styles.dialogCloseBtn}
                onPress={() => setHistoryVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.dialogCloseBtnText}>Tutup</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Dialog>

        {/* WhatsApp Promotion Modal */}
        <Dialog
          visible={waModalVisible}
          onDismiss={() => !sendingWa && setWaModalVisible(false)}
          style={{ backgroundColor: '#FFF', borderRadius: 16 }}
        >
          <Dialog.Title style={{ color: '#1E293B', fontWeight: 'bold', fontSize: 18 }}>
            Kirim WhatsApp Personal
          </Dialog.Title>
          <Dialog.Content>
            <View style={{ marginBottom: 12 }}>
              <Text style={{ fontSize: 12, color: '#64748B' }}>Penerima:</Text>
              <Text style={{ fontWeight: 'bold', color: '#1E293B', fontSize: 14 }}>
                {waSelectedMember?.name} ({waSelectedMember?.phone})
              </Text>
            </View>

            <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 6 }}>Pilih Template Cepat:</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              <TouchableOpacity
                onPress={() => applyTemplate('greet', waSelectedMember)}
                style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <MaterialCommunityIcons name="hand-wave-outline" size={14} color="#475569" />
                <Text style={{ fontSize: 11, color: '#475569', fontWeight: 'bold' }}>Sapaan</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => applyTemplate('points', waSelectedMember)}
                style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <MaterialCommunityIcons name="star-outline" size={14} color="#D97706" />
                <Text style={{ fontSize: 11, color: '#D97706', fontWeight: 'bold' }}>Cek Poin</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => applyTemplate('promo', waSelectedMember)}
                style={{ backgroundColor: '#D1FAE5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <MaterialCommunityIcons name="gift-outline" size={14} color="#059669" />
                <Text style={{ fontSize: 11, color: '#059669', fontWeight: 'bold' }}>Promo</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 6 }}>Pesan WhatsApp:</Text>
            <RNTextInput
              multiline
              numberOfLines={4}
              value={waMessage}
              onChangeText={setWaMessage}
              style={{
                borderWidth: 1,
                borderColor: '#E2E8F0',
                borderRadius: 8,
                padding: 10,
                height: 100,
                textAlignVertical: 'top',
                color: '#1E293B',
                backgroundColor: '#F8FAFC',
                fontSize: 13,
              }}
              placeholder="Ketik pesan WhatsApp di sini..."
              editable={!sendingWa}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button textColor="#64748B" disabled={sendingWa} onPress={() => setWaModalVisible(false)}>
              Batal
            </Button>
            <Button
              textColor="#FFF"
              buttonColor="#25D366"
              loading={sendingWa}
              disabled={sendingWa}
              onPress={handleSendWa}
              style={{ borderRadius: 8, paddingHorizontal: 6 }}
            >
              Kirim Sekarang
            </Button>
          </Dialog.Actions>
        </Dialog>



        {/* Delete Member Verification Dialog */}
        <Dialog
          visible={deleteModalVisible}
          onDismiss={() => !deletingLoading && setDeleteModalVisible(false)}
          style={{ backgroundColor: '#FFF', borderRadius: 16 }}
        >
          <Dialog.Title style={{ color: '#f06209', fontWeight: 'bold', fontSize: 18 }}>
            Verifikasi Hapus Member
          </Dialog.Title>
          <Dialog.Content>
            <Text style={{ fontSize: 14, color: '#1E293B', marginBottom: 12 }}>
              Apakah Anda yakin ingin menghapus member <Text style={{ fontWeight: 'bold' }}>{deleteSelectedMember?.name}</Text>? Tindakan ini tidak dapat dibatalkan.
            </Text>
            
            <View style={{ backgroundColor: '#FFFBE6', borderColor: '#FFE58F', borderWidth: 1, padding: 12, borderRadius: 8, marginBottom: 16 }}>
              <Text style={{ fontSize: 12, color: '#D46B08' }}>
                Untuk konfirmasi, silakan ketik kode verifikasi berikut:
              </Text>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#D46B08', letterSpacing: 2, marginTop: 4 }}>
                {deleteConfirmCode}
              </Text>
            </View>

            <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 6 }}>Ketik Kode Verifikasi:</Text>
            <RNTextInput
              keyboardType="numeric"
              maxLength={4}
              value={deleteConfirmInput}
              onChangeText={(val) => setDeleteConfirmInput(val.trim())}
              style={{
                borderWidth: 1,
                borderColor: '#E2E8F0',
                borderRadius: 8,
                padding: 10,
                color: '#1E293B',
                backgroundColor: '#F8FAFC',
                fontSize: 14,
                fontWeight: 'bold',
                textAlign: 'center',
              }}
              placeholder="Masukkan 4 digit kode"
              editable={!deletingLoading}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button textColor="#64748B" disabled={deletingLoading} onPress={() => setDeleteModalVisible(false)}>
              Batal
            </Button>
            <Button
              textColor="#FFF"
              buttonColor="#f06209"
              loading={deletingLoading}
              disabled={deletingLoading || deleteConfirmInput !== deleteConfirmCode}
              onPress={handleDeleteMember}
              style={{ borderRadius: 8, paddingHorizontal: 6 }}
            >
              Hapus
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BG,
  },
  loadingText: {
    marginTop: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  whiteHeader: {
    height: Platform.OS === 'ios' ? 100 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 56 : 80),
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 44 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 4 : 28),
    borderBottomWidth: 1,
    borderBottomColor: '#F0E5DE',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 3,
  },
  whiteHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#f06209',
    textAlign: 'center',
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  listSubHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F0E5DE',
  },
  customSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 10,
  },
  customSearchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#2D1910',
  },
  mockupBlastBtn: {
    flexDirection: 'row',
    backgroundColor: '#10B981',
    borderRadius: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  mockupBlastBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  mockupCard: {
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  mockupCardPressable: {
    flexDirection: 'row',
    padding: 14,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mockupCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  mockupDetails: {
    marginLeft: 14,
    flex: 1,
  },
  mockupName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1C15',
  },
  mockupSku: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8A7A71',
    marginTop: 2,
  },
  mockupPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: '#f06209',
    marginTop: 4,
  },
  mockupCardRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 56,
  },
  mockupStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  mockupStatusText: {
    fontSize: 9,
    fontWeight: '800',
  },
  mockupThreeDots: {
    padding: 4,
  },
  drawerActionBar: {
    flexDirection: 'row',
    backgroundColor: '#FAF5F1',
    borderTopWidth: 1,
    borderTopColor: '#F0E5DE',
    height: 40,
  },
  drawerBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    borderRightWidth: 1,
    borderRightColor: '#F0E5DE',
  },
  drawerBtnLast: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  drawerBtnText: {
    fontSize: 10,
    fontWeight: '800',
  },
  emptyCard: {
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderColor: '#E6D8CE',
    borderStyle: 'dashed',
    borderWidth: 1.5,
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  emptyText: {
    marginTop: 12,
    color: '#5C4A41',
    fontSize: 14,
    fontWeight: '800',
  },
  emptySubtext: {
    color: '#8A7A71',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  snackbar: {
    backgroundColor: '#334155',
    borderRadius: 8,
  },
  detailDialog: {
    height: '90%',
    borderRadius: 20,
    backgroundColor: '#ffffff',
  },
  dialogCloseBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  dialogCloseBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    color: '#1E293B',
  },
});
