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
  Image,
  TextInput,
  Modal,
  Linking } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import api from '../services/api';
import { WebView } from 'react-native-webview';

const BRAND = '#f06209';

const VideoPlayer = ({ url }: { url: string }) => {
  if (!url) return null;

  let embedUrl = url;
  let isYouTube = false;

  // Check if YouTube link
  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    isYouTube = true;
    let videoId = '';
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|shorts\/)([^#\&\?]*).*/;
    const match = url.match(regExp);
    if (match && match[2].length === 11) {
      videoId = match[2];
    }
    embedUrl = `https://www.youtube.com/embed/${videoId}`;
  }

  const htmlContent = isYouTube
    ? `
      <!DOCTYPE html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>body { margin:0; padding:0; background-color:#000; }</style>
        </head>
        <body>
          <iframe width="100%" height="100%" src="${embedUrl}" frameborder="0" style="position:fixed; top:0; left:0; bottom:0; right:0; width:100%; height:100%; border:none; margin:0; padding:0; overflow:hidden; z-index:999999;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
        </body>
      </html>
    `
    : `
      <!DOCTYPE html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>body { margin:0; padding:0; background-color:#000; display:flex; align-items:center; justify-content:center; height:100vh; }</style>
        </head>
        <body>
          <video width="100%" height="100%" controls autoplay muted style="max-height:100%;" playsinline>
            <source src="${url}" type="video/mp4">
            Your browser does not support the video tag.
          </video>
        </body>
      </html>
    `;

  return (
    <View style={{ width: '100%', height: 220, backgroundColor: '#000', borderRadius: 12, overflow: 'hidden', marginBottom: 20 }}>
      <WebView
        source={{ html: htmlContent }}
        style={{ flex: 1 }}
        allowsFullscreenVideo={true}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        mediaPlaybackRequiresUserAction={false}
      />
    </View>
  );
};
const BG = '#FDFCFB';

const formatOnlyDate = (isoString: string) => {
  try {
    const date = new Date(isoString);
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return isoString;
  }
};

const renderContentWithLinks = (text: string) => {
  if (!text) return null;
  const cleanText = text.replace(/<[^>]*>/g, '');
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = cleanText.split(urlRegex);
  return parts.map((part, index) => {
    if (urlRegex.test(part)) {
      return (
        <Text
          key={index}
          style={{ color: '#0284c7', textDecorationLine: 'underline', fontWeight: 'bold' }}
          onPress={() => {
            Linking.openURL(part).catch((err) =>
              console.warn('Failed to open link:', err)
            );
          }}
        >
          {part}
        </Text>
      );
    }
    return <Text key={index}>{part}</Text>;
  });
};

export default function BlogScreen() {
  const [blogs, setBlogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBlog, setSelectedBlog] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const { autoOpenSlug, autoOpenId } = useLocalSearchParams();

  const fetchBlogs = async () => {
    try {
      const { data } = await api.get('/public/blogs');
      const blogsList = Array.isArray(data) ? data : [];
      setBlogs(blogsList);

      // Auto-open target article if passed via search params
      if (autoOpenSlug) {
        const found = blogsList.find((b: any) => b.slug === autoOpenSlug);
        if (found) {
          setSelectedBlog(found);
          setModalVisible(true);
        }
      } else if (autoOpenId) {
        const found = blogsList.find((b: any) => String(b.id) === String(autoOpenId));
        if (found) {
          setSelectedBlog(found);
          setModalVisible(true);
        }
      }
    } catch (error) {
      console.warn('Failed to fetch published blogs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlogs();
  }, [autoOpenSlug, autoOpenId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchBlogs();
    setRefreshing(false);
  };

  const handleOpenBlog = (blog: any) => {
    setSelectedBlog(blog);
    setModalVisible(true);
  };

  const filteredBlogs = blogs.filter((blog) =>
    blog.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (blog.content && blog.content.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <View style={styles.container}>
        <StatusBar style="dark" />

        {/* ── HEADER ── */}
        <View style={styles.header}>
          <View style={{ width: 60, alignItems: 'flex-start' }}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
            </TouchableOpacity>
          </View>
          <Text style={styles.headerTitle}>Blog & Edukasi Bisnis</Text>
          <View style={{ width: 60 }} />
        </View>

        {/* ── SEARCH BAR ── */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBox}>
            <MaterialCommunityIcons name="magnify" size={20} color="#A39081" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Cari artikel bisnis..."
              placeholderTextColor="#A39081"
              value={searchQuery}
              onChangeText={setSearchQuery}
              clearButtonMode="while-editing"
            />
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={BRAND} />
            <Text style={styles.loadingText}>Memuat artikel...</Text>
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
            {filteredBlogs.length === 0 ? (
              <View style={styles.emptyWrap}>
                <View style={styles.emptyIconCircle}>
                  <MaterialCommunityIcons name="book-open-blank-variant" size={48} color="#C4B5AC" />
                </View>
                <Text style={styles.emptyTitle}>Artikel Tidak Ditemukan</Text>
                <Text style={styles.emptyDesc}>
                  Coba cari dengan kata kunci lain atau periksa koneksi internet Anda.
                </Text>
              </View>
            ) : (
              filteredBlogs.map((blog) => (
                <TouchableOpacity
                  key={blog.id}
                  style={styles.blogCard}
                  onPress={() => handleOpenBlog(blog)}
                  activeOpacity={0.9}
                >
                  {blog.image_url ? (
                    <Image source={{ uri: blog.image_url }} style={styles.cardImage} />
                  ) : (
                    <View style={styles.cardImagePlaceholder}>
                      <MaterialCommunityIcons name="image-outline" size={32} color="#C4B5AC" />
                    </View>
                  )}
                  <View style={styles.cardContent}>
                    <Text style={styles.cardTitle} numberOfLines={2}>
                      {blog.title}
                    </Text>
                    <Text style={styles.cardSnippet} numberOfLines={2}>
                      {blog.content ? blog.content.replace(/<[^>]*>/g, '') : ''}
                    </Text>
                    <View style={styles.cardMeta}>
                      <Text style={styles.cardAuthor}>
                        Oleh: {blog.author || 'Admin'}
                      </Text>
                      <Text style={styles.cardDate}>
                        {formatOnlyDate(blog.created_at)}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        )}

        {/* ── DETAIL READER MODAL ── */}
        {selectedBlog && (
          <Modal
            animationType="slide"
            transparent={false}
            visible={modalVisible}
            onRequestClose={() => setModalVisible(false)}
          >
            <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
              <View style={styles.modalHeader}>
                <TouchableOpacity style={styles.closeBtn} onPress={() => setModalVisible(false)}>
                  <MaterialCommunityIcons name="close" size={24} color="#2A1C15" />
                </TouchableOpacity>
                <Text style={styles.modalHeaderTitle} numberOfLines={1}>Baca Artikel</Text>
                <View style={{ width: 40 }} />
              </View>

              <ScrollView contentContainerStyle={styles.modalScroll} showsVerticalScrollIndicator={false}>
                {selectedBlog.image_url ? (
                  <Image source={{ uri: selectedBlog.image_url }} style={styles.modalImage} />
                ) : (
                  <View style={styles.modalImagePlaceholder}>
                    <MaterialCommunityIcons name="image-outline" size={48} color="#C4B5AC" />
                  </View>
                )}

                <View style={styles.modalBody}>
                  <Text style={styles.modalTitle}>{selectedBlog.title}</Text>
                  
                  <View style={styles.modalMetaRow}>
                    <View style={styles.authorBadge}>
                      <MaterialCommunityIcons name="account-circle-outline" size={16} color={BRAND} />
                      <Text style={styles.authorBadgeText}>{selectedBlog.author || 'Admin'}</Text>
                    </View>
                    <Text style={styles.modalDate}>
                      {formatOnlyDate(selectedBlog.created_at)}
                    </Text>
                  </View>

                  <Divider style={styles.modalDivider} />

                  {selectedBlog.video_url ? (
                    <VideoPlayer url={selectedBlog.video_url} />
                  ) : null}

                  <Text style={styles.modalContent}>
                    {renderContentWithLinks(selectedBlog.content)}
                  </Text>
                </View>
              </ScrollView>
            </SafeAreaView>
          </Modal>
        )}
      </View>
    </SafeAreaView>
  );
}

const Divider = ({ style }: { style?: any }) => <View style={[{ height: 1, backgroundColor: '#F0ECE8' }, style]} />;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG },
  header: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F2EBE5' },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#FDFCFB' },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: BRAND,
    fontFamily: Platform.OS === 'ios' ? 'System' : 'normal' },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F2EBE5' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDFCFB',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1.2,
    borderColor: '#EFE5DD' },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#2A1C15',
    fontWeight: '600' },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center' },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#8A7A71',
    fontWeight: '600' },
  scrollContent: {
    padding: 16,
    flexGrow: 1 },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    marginTop: 64 },
  emptyIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FAF8F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#F2EBE5' },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 8 },
  emptyDesc: {
    fontSize: 14,
    color: '#8A7A71',
    textAlign: 'center',
    lineHeight: 22 },
  blogCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    ...Platform.select({
      ios: {
        
      },
      android: {
        
      } }) },
  cardImage: {
    width: '100%',
    height: 160,
    resizeMode: 'cover' },
  cardImagePlaceholder: {
    width: '100%',
    height: 160,
    backgroundColor: '#FAF8F5',
    alignItems: 'center',
    justifyContent: 'center' },
  cardContent: {
    padding: 16 },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 8,
    lineHeight: 22 },
  cardSnippet: {
    fontSize: 13,
    color: '#8A7A71',
    lineHeight: 18,
    marginBottom: 12,
    fontWeight: '500' },
  cardMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center' },
  cardAuthor: {
    fontSize: 11,
    color: BRAND,
    fontWeight: '700' },
  cardDate: {
    fontSize: 11,
    color: '#A39288',
    fontWeight: '600' },
  modalHeader: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F2EBE5',
    backgroundColor: '#FFFFFF' },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#FDFCFB' },
  modalHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    flex: 1,
    textAlign: 'center' },
  modalScroll: {
    flexGrow: 1,
    backgroundColor: '#FFFFFF' },
  modalImage: {
    width: '100%',
    height: 220,
    resizeMode: 'cover' },
  modalImagePlaceholder: {
    width: '100%',
    height: 220,
    backgroundColor: '#FAF8F5',
    alignItems: 'center',
    justifyContent: 'center' },
  modalBody: {
    padding: 20 },
  modalTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#2A1C15',
    lineHeight: 28,
    marginBottom: 16 },
  modalMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20 },
  authorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF0E6',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4 },
  authorBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: BRAND },
  modalDate: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '600' },
  modalDivider: {
    marginBottom: 20 },
  modalContent: {
    fontSize: 15,
    color: '#473A33',
    lineHeight: 24,
    fontWeight: '500' } });
