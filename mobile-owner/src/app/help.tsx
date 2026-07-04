import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import api from '../services/api';

const BRAND = '#f06209';
const BG = '#FCFCFC';

export default function HelpScreen() {
  const router = useRouter();
  const [helpSubTab, setHelpSubTab] = useState<'guide' | 'privacy' | 'contact'>('guide');
  const [helpContent, setHelpContent] = useState('');
  const [privacyContent, setPrivacyContent] = useState('');
  const [supportWhatsapp, setSupportWhatsapp] = useState('6281234567890');
  const [supportEmail, setSupportEmail] = useState('support@inkasir.com');

  const fetchLegalContent = async () => {
    try {
      const { data } = await api.get('/public/system-settings');
      if (data?.help_content) setHelpContent(data.help_content);
      if (data?.privacy_policy_content) setPrivacyContent(data.privacy_policy_content);
      if (data?.support_whatsapp) setSupportWhatsapp(data.support_whatsapp);
      if (data?.support_email) setSupportEmail(data.support_email);
    } catch (e) {
      console.log('Failed to fetch public legal content', e);
    }
  };

  useEffect(() => {
    fetchLegalContent();
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: BG }}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Pusat Bantuan</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Tab Header */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabButton, helpSubTab === 'guide' && styles.tabButtonActive]}
            onPress={() => setHelpSubTab('guide')}
          >
            <Text style={[styles.tabButtonText, helpSubTab === 'guide' && styles.tabButtonTextActive]}>Bantuan & FAQ</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, helpSubTab === 'privacy' && styles.tabButtonActive]}
            onPress={() => setHelpSubTab('privacy')}
          >
            <Text style={[styles.tabButtonText, helpSubTab === 'privacy' && styles.tabButtonTextActive]}>Privasi</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, helpSubTab === 'contact' && styles.tabButtonActive]}
            onPress={() => setHelpSubTab('contact')}
          >
            <Text style={[styles.tabButtonText, helpSubTab === 'contact' && styles.tabButtonTextActive]}>Kontak</Text>
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={true} contentContainerStyle={styles.scroll}>
          {helpSubTab === 'guide' && (
            <View>
              <View style={styles.sectionTitleRow}>
                <MaterialCommunityIcons name="book-open-page-variant-outline" size={18} color={BRAND} />
                <Text style={styles.sectionTitleText}>Panduan & Cara Penggunaan</Text>
              </View>
              <Text style={styles.helpTextContainer}>
                {helpContent || 'Panduan belum tersedia dari Superadmin. Silakan hubungi support.'}
              </Text>
            </View>
          )}

          {helpSubTab === 'privacy' && (
            <View>
              <View style={styles.sectionTitleRow}>
                <MaterialCommunityIcons name="shield-check-outline" size={18} color="#10B981" />
                <Text style={[styles.sectionTitleText, { color: '#10B981' }]}>Kebijakan Privasi Pengguna</Text>
              </View>
              <Text style={styles.helpTextContainer}>
                {privacyContent || 'Kebijakan Privasi sedang diperbarui oleh Superadmin.'}
              </Text>
            </View>
          )}

          {helpSubTab === 'contact' && (
            <View style={styles.contactContainer}>
              <Text style={styles.helpDesc}>
                Butuh bantuan langsung dengan akun atau memiliki kendala operasional? Hubungi tim Customer Support kami.
              </Text>
              
              <TouchableOpacity 
                style={styles.contactItem}
                onPress={() => Linking.openURL(`https://wa.me/${supportWhatsapp}`)}
              >
                <MaterialCommunityIcons name="whatsapp" size={26} color="#25D366" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.contactTitle}>WhatsApp Support</Text>
                  <Text style={styles.contactDetail}>
                    {supportWhatsapp.startsWith('62') ? `+62 ${supportWhatsapp.slice(2).replace(/(\d{3,4})/g, '$1-').replace(/-$/, '')}` : supportWhatsapp}
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.contactItem}
                onPress={() => Linking.openURL(`mailto:${supportEmail}`)}
              >
                <MaterialCommunityIcons name="email-outline" size={26} color={BRAND} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.contactTitle}>Email Support</Text>
                  <Text style={styles.contactDetail}>{supportEmail}</Text>
                </View>
              </TouchableOpacity>
            </View>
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
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F4EAE1',
    borderRadius: 10,
    padding: 3,
    marginHorizontal: 20,
    marginTop: 16 },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8 },
  tabButtonActive: {
    backgroundColor: '#fff' },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#A39081' },
  tabButtonTextActive: {
    color: BRAND },
  scroll: {
    padding: 20 },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14 },
  sectionTitleText: {
    fontWeight: '700',
    fontSize: 14,
    color: BRAND },
  helpTextContainer: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 12,
    padding: 16,
    fontSize: 14,
    color: '#3B2A20',
    lineHeight: 22 },
  contactContainer: {
    gap: 16 },
  helpDesc: {
    fontSize: 13,
    color: '#5C4A41',
    lineHeight: 20,
    marginBottom: 8,
    fontWeight: '500' },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    gap: 14,
    borderWidth: 1.2,
    borderColor: '#F4EAE1' },
  contactTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1C15' },
  contactDetail: {
    fontSize: 12,
    color: '#A39081',
    fontWeight: '600',
    marginTop: 2 } });
