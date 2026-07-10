import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Contacts from 'expo-contacts';
import { showAlert } from '../../utils/showAlert';
import { usePosStore } from '../../store/posStore';

const BRAND = '#f06209';
const BG = '#FDFCFB';

// Custom avatar generator based on name
const getAvatarColors = (name: string) => {
  const code = name.charCodeAt(0) || 65;
  const colors = [
    { bg: '#FFF0E6', text: '#f06209' }, // Orange
    { bg: '#EBF7ED', text: '#10B981' }, // Green
    { bg: '#EBF5FF', text: '#3B82F6' }, // Blue
    { bg: '#F5F3FF', text: '#8B5CF6' }, // Purple
    { bg: '#FFFBEB', text: '#D97706' }, // Amber
    { bg: '#FDF2F8', text: '#EC4899' }, // Pink
  ];
  return colors[code % colors.length];
};

export default function SelectContactScreen() {
  const [contacts, setContacts] = useState<any[]>([]);
  const [filteredContacts, setFilteredContacts] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);

  useEffect(() => {
    loadContacts();
  }, []);

  const loadContacts = async () => {
    setLoading(true);
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== 'granted') {
        setPermissionGranted(false);
        setLoading(false);
        return;
      }

      setPermissionGranted(true);
      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
      });

      // Filter out contacts without phone numbers
      const validContacts = data.filter(c => c.phoneNumbers && c.phoneNumbers.length > 0);
      
      // Sort alphabetically by name
      validContacts.sort((a, b) => {
        const nameA = a.name ? a.name.toLowerCase() : '';
        const nameB = b.name ? b.name.toLowerCase() : '';
        return nameA.localeCompare(nameB);
      });

      setContacts(validContacts);
      setFilteredContacts(validContacts);
    } catch (err: any) {
      console.warn('Gagal memuat kontak:', err);
      showAlert('Gagal', 'Terjadi kesalahan saat memuat kontak: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (text: string) => {
    setSearchQuery(text);
    if (!text.trim()) {
      setFilteredContacts(contacts);
      return;
    }
    const query = text.toLowerCase();
    const filtered = contacts.filter(c => {
      const name = c.name ? c.name.toLowerCase() : '';
      const phoneNum = c.phoneNumbers ? c.phoneNumbers.map((p: any) => p.number.replace(/\D/g, '')).join(' ') : '';
      return name.includes(query) || phoneNum.includes(query);
    });
    setFilteredContacts(filtered);
  };

  const handleSelectNumber = (number: string) => {
    let cleanNumber = number.replace(/[^0-9]/g, '');
    if (cleanNumber.startsWith('0')) {
      cleanNumber = '62' + cleanNumber.substring(1);
    }
    // Normalize format
    if (cleanNumber.startsWith('620')) {
      cleanNumber = '62' + cleanNumber.substring(3);
    }
    
    // Set selected contact phone in global store
    usePosStore.getState().setSelectedContactPhone(cleanNumber);
    
    // Pop the select-contact screen and return to cashier seamlessly
    router.back();
  };

  const renderContactItem = ({ item }: { item: any }) => {
    const initials = item.name ? item.name.substring(0, 2).toUpperCase() : '?';
    const avatarStyle = getAvatarColors(item.name || '?');

    return (
      <View style={styles.contactCard}>
        <View style={[styles.avatar, { backgroundColor: avatarStyle.bg }]}>
          <Text style={[styles.avatarText, { color: avatarStyle.text }]}>{initials}</Text>
        </View>
        <View style={styles.infoContainer}>
          <Text style={styles.contactName}>{item.name || 'Tanpa Nama'}</Text>
          {item.phoneNumbers.map((phone: any, pIdx: number) => (
            <TouchableOpacity
              key={phone.id || pIdx}
              onPress={() => handleSelectNumber(phone.number)}
              activeOpacity={0.7}
              style={styles.phoneButton}
            >
              <View style={styles.phoneRow}>
                <MaterialCommunityIcons name="phone" size={14} color="#A39081" />
                <Text style={styles.phoneNumber}>{phone.number}</Text>
                {phone.label && (
                  <View style={styles.labelBadge}>
                    <Text style={styles.labelText}>{phone.label}</Text>
                  </View>
                )}
              </View>
              <MaterialCommunityIcons name="chevron-right" size={16} color="#A39081" />
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#2A1C15" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pilih Kontak WhatsApp</Text>
      </View>

      {/* Search Section */}
      {permissionGranted && (
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <MaterialCommunityIcons name="magnify" size={20} color="#A39081" style={{ marginRight: 6 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Cari nama atau nomor..."
              value={searchQuery}
              onChangeText={handleSearch}
              placeholderTextColor="#A39081"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => handleSearch('')}>
                <MaterialCommunityIcons name="close-circle" size={16} color="#A39081" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Main Content */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={styles.loadingText}>Memuat kontak perangkat...</Text>
        </View>
      ) : permissionGranted === false ? (
        <View style={styles.center}>
          <MaterialCommunityIcons name="shield-lock-outline" size={64} color="#D1D5DB" />
          <Text style={styles.permissionTitle}>Akses Kontak Diperlukan</Text>
          <Text style={styles.permissionSub}>
            Izin kontak diperlukan agar Anda bisa memilih nomor WhatsApp pelanggan langsung dari buku telepon Anda.
          </Text>
          <TouchableOpacity onPress={loadContacts} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Berikan Izin Kontak</Text>
          </TouchableOpacity>
        </View>
      ) : filteredContacts.length === 0 ? (
        <View style={styles.center}>
          <MaterialCommunityIcons name="account-search-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Kontak Tidak Ditemukan</Text>
          <Text style={styles.emptySub}>Pastikan nama atau nomor telepon yang Anda cari benar.</Text>
        </View>
      ) : (
        <FlatList
          data={filteredContacts}
          keyExtractor={(item, index) => item.id || index.toString()}
          renderItem={renderContactItem}
          contentContainerStyle={styles.listContainer}
          initialNumToRender={15}
          maxToRenderPerBatch={10}
          windowSize={10}
          keyboardShouldPersistTaps="handled"
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFF',
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1'
  },
  backButton: {
    padding: 4,
    marginRight: 12
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15'
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFF',
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1'
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.2,
    borderColor: '#EFE6DE',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
    backgroundColor: '#FDFCFB'
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 13,
    color: '#2A1C15',
    fontWeight: '600'
  },
  listContainer: {
    paddingVertical: 12
  },
  contactCard: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    backgroundColor: '#FFF'
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800'
  },
  infoContainer: {
    flex: 1,
    justifyContent: 'center'
  },
  contactName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 4
  },
  phoneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: '#FDFCFB',
    borderRadius: 6,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    marginTop: 6
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  phoneNumber: {
    fontSize: 12,
    color: '#5C4A41',
    fontWeight: '600'
  },
  labelBadge: {
    backgroundColor: '#F4EAE1',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  labelText: {
    fontSize: 9,
    color: '#A39081',
    fontWeight: '700',
    textTransform: 'capitalize'
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    textAlign: 'center'
  },
  loadingText: {
    marginTop: 10,
    fontSize: 12,
    color: '#A39081',
    fontWeight: '600'
  },
  permissionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    marginTop: 16,
    marginBottom: 8
  },
  permissionSub: {
    fontSize: 12,
    color: '#A39081',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
    fontWeight: '500'
  },
  primaryButton: {
    backgroundColor: BRAND,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8
  },
  primaryButtonText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '800'
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    marginTop: 16,
    marginBottom: 8
  },
  emptySub: {
    fontSize: 12,
    color: '#A39081',
    textAlign: 'center',
    fontWeight: '500'
  }
});
