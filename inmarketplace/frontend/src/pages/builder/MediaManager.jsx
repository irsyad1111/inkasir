import React, { useState, useRef } from 'react';
import { Upload, Image, X, Check, Trash2, RefreshCw, Link } from 'lucide-react';
import axios from 'axios';

/**
 * MediaManager
 * Modal for uploading images and picking them for section props.
 * Props:
 *   tenantSlug    — slug to send with API requests
 *   mediaLibrary  — array of existing media items from backend
 *   onPick        — callback(url) called when user picks an image
 *   onClose       — close the modal
 *   onRefresh     — callback to re-fetch the media list after upload
 *   apiBase       — base API URL (default: http://localhost:8001)
 */
const MediaManager = ({ tenantSlug, mediaLibrary = [], onPick, onClose, onRefresh, apiBase = 'http://localhost:8001' }) => {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [selectedUrl, setSelectedUrl] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setUploadError('');
    setUploadSuccess('');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post(
        `${apiBase}/api/admin/media/upload?tenant=${tenantSlug}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      if (res.data.success) {
        setUploadSuccess('Gambar berhasil diupload!');
        onRefresh && onRefresh();
      }
    } catch (err) {
      setUploadError('Gagal upload: ' + (err.response?.data?.message || err.message));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePick = (url) => {
    setSelectedUrl(url);
  };

  const handleConfirm = () => {
    if (selectedUrl) {
      onPick(selectedUrl);
      onClose();
    }
  };

  const handleUrlPick = () => {
    if (urlInput.trim()) {
      onPick(urlInput.trim());
      onClose();
    }
  };

  const formatSize = (bytes) => {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div
      style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.75)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ backgroundColor: '#080b13', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '16px', width: '100%', maxWidth: '720px', maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Header */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
          <h3 style={{ margin: 0, color: '#fff', fontWeight: 700, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Image size={16} style={{ color: '#6366f1' }} />
            Media Manager
          </h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', padding: '4px' }}>
            <X size={18} />
          </button>
        </div>

        {/* Upload Area */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              style={{ padding: '9px 16px', backgroundColor: '#6366f1', border: 'none', borderRadius: '8px', color: '#fff', fontWeight: 700, fontSize: '0.8rem', cursor: uploading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '6px', opacity: uploading ? 0.7 : 1 }}
            >
              {uploading ? <RefreshCw size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <Upload size={13} />}
              {uploading ? 'Mengupload...' : 'Upload Gambar'}
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileChange} />

            <button
              onClick={() => setShowUrlInput(!showUrlInput)}
              style={{ padding: '9px 14px', backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Link size={13} /> Gunakan URL
            </button>

            {uploadSuccess && (
              <span style={{ color: '#10b981', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Check size={13} /> {uploadSuccess}
              </span>
            )}
            {uploadError && (
              <span style={{ color: '#f87171', fontSize: '0.78rem' }}>{uploadError}</span>
            )}
          </div>

          {showUrlInput && (
            <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
              <input
                type="text"
                value={urlInput}
                onChange={e => setUrlInput(e.target.value)}
                placeholder="Masukkan URL gambar eksternal..."
                style={{ flex: 1, padding: '8px 12px', backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff', fontSize: '0.8rem', outline: 'none' }}
              />
              <button
                onClick={handleUrlPick}
                style={{ padding: '8px 14px', backgroundColor: '#6366f1', border: 'none', borderRadius: '8px', color: '#fff', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
              >
                Gunakan
              </button>
            </div>
          )}
        </div>

        {/* Media Grid */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          {mediaLibrary.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.3)' }}>
              <Image size={36} style={{ marginBottom: '12px', opacity: 0.3 }} />
              <p style={{ margin: 0, fontSize: '0.85rem' }}>Belum ada gambar yang diupload.</p>
              <p style={{ margin: '4px 0 0', fontSize: '0.75rem' }}>Klik "Upload Gambar" untuk menambahkan.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '10px' }}>
              {mediaLibrary.map((item) => (
                <div
                  key={item.id || item.url}
                  onClick={() => handlePick(item.url)}
                  style={{
                    position: 'relative', cursor: 'pointer', borderRadius: '8px', overflow: 'hidden',
                    border: selectedUrl === item.url ? '2px solid #6366f1' : '2px solid rgba(255,255,255,0.06)',
                    transition: 'border-color 0.15s',
                    backgroundColor: 'rgba(255,255,255,0.03)',
                  }}
                >
                  <div style={{ aspectRatio: '1', overflow: 'hidden' }}>
                    <img
                      src={item.url}
                      alt={item.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      onError={e => { e.target.style.display = 'none'; }}
                    />
                  </div>
                  {selectedUrl === item.url && (
                    <div style={{ position: 'absolute', top: '6px', right: '6px', backgroundColor: '#6366f1', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Check size={12} color="#fff" />
                    </div>
                  )}
                  <div style={{ padding: '6px 8px' }}>
                    <p style={{ margin: 0, color: 'rgba(255,255,255,0.7)', fontSize: '0.65rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</p>
                    {item.size && <p style={{ margin: 0, color: 'rgba(255,255,255,0.3)', fontSize: '0.58rem' }}>{formatSize(item.size)}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '12px 20px', borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
          <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem' }}>
            {mediaLibrary.length} gambar tersimpan
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={onClose} style={{ padding: '8px 14px', backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}>
              Batal
            </button>
            <button
              onClick={handleConfirm}
              disabled={!selectedUrl}
              style={{ padding: '8px 16px', backgroundColor: selectedUrl ? '#6366f1' : 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '8px', color: '#fff', fontWeight: 700, fontSize: '0.78rem', cursor: selectedUrl ? 'pointer' : 'not-allowed', opacity: selectedUrl ? 1 : 0.5, display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Check size={13} /> Gunakan Gambar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MediaManager;
