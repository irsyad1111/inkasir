import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Tag, Modal, Form, Select, Row, Col, message, Card, Upload, Image } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, FileTextOutlined, UploadOutlined, LoadingOutlined, EyeOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Option } = Select;

export default function BlogManagement() {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBlog, setEditingBlog] = useState(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageUrl, setImageUrl] = useState(null);
  const [imagePath, setImagePath] = useState(null);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoUrl, setVideoUrl] = useState(null);
  const [videoPath, setVideoPath] = useState(null);
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  const [form] = Form.useForm();

  const fetchBlogs = async (page = 1, search = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/blogs', {
        params: { page, search }
      });
      setBlogs(data.data || []);
      setTotal(data.total || 0);
      setCurrentPage(data.current_page || 1);
    } catch (error) {
      message.error('Gagal mengambil data blog');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlogs();
  }, []);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchBlogs(1, value);
  };

  // Helper to generate slug
  const slugify = (text) => {
    return text
      .toString()
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')           // Replace spaces with -
      .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
      .replace(/\-\-+/g, '-');        // Replace multiple - with single -
  };

  const handleTitleChange = (e) => {
    if (!isSlugManuallyEdited) {
      form.setFieldsValue({
        slug: slugify(e.target.value)
      });
    }
  };

  const handleOpenModal = (blog = null) => {
    setEditingBlog(blog);
    setIsSlugManuallyEdited(!!blog);
    if (blog) {
      setImageUrl(blog.image_url);
      setImagePath(blog.image);
      setVideoUrl(blog.video_url);
      setVideoPath(blog.video);
      form.setFieldsValue({
        ...blog,
      });
    } else {
      setImageUrl(null);
      setImagePath(null);
      setVideoUrl(null);
      setVideoPath(null);
      form.resetFields();
      form.setFieldsValue({
        status: 'published',
        author: 'Admin',
      });
    }
    setIsModalOpen(true);
  };

  const handleImageUpload = async ({ file, onSuccess, onError }) => {
    const formData = new FormData();
    formData.append('image', file);
    setImageLoading(true);
    try {
      const { data } = await axios.post('/super-admin/blogs/upload-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      message.success('Banner gambar berhasil diunggah.');
      setImageUrl(data.image_url);
      setImagePath(data.relative_path);
      form.setFieldsValue({ image: data.relative_path });
      onSuccess(data);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengunggah gambar');
      onError(error);
    } finally {
      setImageLoading(false);
    }
  };

  const handleVideoUpload = async ({ file, onSuccess, onError }) => {
    const formData = new FormData();
    formData.append('video', file);
    setVideoLoading(true);
    try {
      const { data } = await axios.post('/super-admin/blogs/upload-video', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      message.success('Video pendukung berhasil diunggah.');
      setVideoUrl(data.video_url);
      setVideoPath(data.relative_path);
      form.setFieldsValue({ video: data.relative_path });
      onSuccess(data);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengunggah video');
      onError(error);
    } finally {
      setVideoLoading(false);
    }
  };

  const handleSave = async (values) => {
    try {
      const payload = {
        ...values,
        image: imagePath,
        video: videoPath,
      };

      if (editingBlog) {
        await axios.put(`/super-admin/blogs/${editingBlog.id}`, payload);
        message.success('Artikel blog berhasil diperbarui.');
      } else {
        await axios.post('/super-admin/blogs', payload);
        message.success('Artikel blog baru berhasil ditambahkan.');
      }
      setIsModalOpen(false);
      fetchBlogs(currentPage, searchText);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan artikel');
    }
  };

  const handleDelete = (blog) => {
    Modal.confirm({
      title: `Hapus Artikel: ${blog.title}?`,
      content: 'Artikel yang dihapus tidak dapat dikembalikan.',
      okText: 'Hapus',
      okType: 'danger',
      onOk: async () => {
        try {
          await axios.delete(`/super-admin/blogs/${blog.id}`);
          message.success('Artikel berhasil dihapus.');
          fetchBlogs(currentPage, searchText);
        } catch (error) {
          message.error('Gagal menghapus artikel');
        }
      }
    });
  };

  const columns = [
    {
      title: 'Banner',
      dataIndex: 'image_url',
      key: 'image_url',
      width: 100,
      render: (url) => url ? (
        <Image src={url} alt="Banner" style={{ width: 64, height: 40, objectFit: 'cover', borderRadius: 4 }} />
      ) : (
        <div style={{ width: 64, height: 40, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, color: '#94a3b8', fontSize: 10 }}>No Image</div>
      ),
    },
    {
      title: 'Judul Artikel',
      dataIndex: 'title',
      key: 'title',
      render: (text, record) => (
        <div>
          <strong style={{ display: 'block', fontSize: 14 }}>{text}</strong>
          <span style={{ fontSize: 12, color: '#94a3b8' }}>slug: {record.slug}</span>
        </div>
      ),
    },
    {
      title: 'Penulis',
      dataIndex: 'author',
      key: 'author',
      width: 120,
      render: (text) => <span>{text || 'Admin'}</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status) => (
        <Tag color={status === 'published' ? 'green' : 'orange'}>
          {status === 'published' ? 'Terbit' : 'Draf'}
        </Tag>
      ),
    },
    {
      title: 'Tanggal Dibuat',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      render: (date) => dayjs(date).format('DD MMM YYYY HH:mm'),
    },
    {
      title: 'Aksi',
      key: 'action',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} />
          <Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record)} />
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '4px' }}>
      <div className="page-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>Manajemen Blog & Berita</h2>
          <p style={{ color: '#888', margin: 0 }}>Kelola konten artikel dan informasi seputar InKasir untuk halaman landing page.</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal(null)}>
          Tambah Artikel Baru
        </Button>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Input.Search
          placeholder="Cari berdasarkan judul atau penulis..."
          allowClear
          onSearch={handleSearch}
          style={{ width: 320 }}
        />
      </Card>

      <div className="table-scroll-x">
        <Table
          columns={columns}
          dataSource={blogs}
          rowKey="id"
          loading={loading}
          pagination={{
            current: currentPage,
            total: total,
            onChange: (page) => fetchBlogs(page, searchText),
          }}
        />
      </div>

      <Modal
        title={editingBlog ? "Edit Artikel Blog" : "Tambah Artikel Baru"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        width={750}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="title" label="Judul Artikel" rules={[{ required: true, message: 'Wajib diisi!' }]}>
                <Input placeholder="Masukkan judul menarik..." onChange={handleTitleChange} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="slug" label="Slug URL (Unik)" rules={[{ required: true, message: 'Wajib diisi!' }]}>
                <Input 
                  placeholder="contoh-slug-artikel" 
                  onChange={() => setIsSlugManuallyEdited(true)} 
                />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="author" label="Penulis" rules={[{ required: true }]}>
                <Input placeholder="Admin" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="status" label="Status" rules={[{ required: true }]}>
                <Select>
                  <Option value="published">Terbitkan</Option>
                  <Option value="draft">Draf</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item label="Gambar Banner Artikel (Maks 2MB)">
                <Upload
                  name="image"
                  listType="picture-card"
                  showUploadList={false}
                  customRequest={handleImageUpload}
                  beforeUpload={(file) => {
                    const isLt2M = file.size / 1024 / 1024 < 2;
                    if (!isLt2M) {
                      message.error('Gambar harus berukuran lebih kecil dari 2MB!');
                    }
                    return isLt2M;
                  }}
                >
                  {imageUrl ? (
                    <img src={imageUrl} alt="Banner" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }} />
                  ) : (
                    <div>
                      {imageLoading ? <LoadingOutlined /> : <PlusOutlined />}
                      <div style={{ marginTop: 8 }}>Upload Banner</div>
                    </div>
                  )}
                </Upload>
                <Form.Item name="image" noStyle>
                  <Input type="hidden" />
                </Form.Item>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item label="Video Pendukung Artikel (Opsional - MP4 maks 25MB atau URL YouTube/Direct Link)">
                <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <Upload
                    name="video"
                    listType="picture-card"
                    showUploadList={false}
                    customRequest={handleVideoUpload}
                    beforeUpload={(file) => {
                      const isLt25M = file.size / 1024 / 1024 < 25;
                      if (!isLt25M) {
                        message.error('Video harus berukuran lebih kecil dari 25MB!');
                      }
                      return isLt25M;
                    }}
                  >
                    {videoUrl && !videoUrl.includes('youtube.com') && !videoUrl.includes('youtu.be') ? (
                      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                        <video src={videoUrl} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }} muted />
                        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>▶</div>
                      </div>
                    ) : (
                      <div>
                        {videoLoading ? <LoadingOutlined /> : <UploadOutlined />}
                        <div style={{ marginTop: 8 }}>Upload MP4</div>
                      </div>
                    )}
                  </Upload>
                  
                  <div style={{ flex: 1, minWidth: 250 }}>
                    <Form.Item label="Tautan Video URL (YouTube/Vimeo/Direct Link)" extra="Pilih file MP4 di samping, atau tempel link video streaming eksternal di bawah.">
                      <Input 
                        placeholder="https://www.youtube.com/watch?v=..." 
                        value={videoPath} 
                        onChange={(e) => {
                          const val = e.target.value;
                          setVideoPath(val);
                          setVideoUrl(val);
                          form.setFieldsValue({ video: val });
                        }}
                      />
                    </Form.Item>
                  </div>
                </div>
                <Form.Item name="video" noStyle>
                  <Input type="hidden" />
                </Form.Item>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="content" label="Konten / Isi Artikel" rules={[{ required: true, message: 'Wajib mengisi konten!' }]}>
                <Input.TextArea rows={10} placeholder="Tuliskan isi artikel lengkap di sini..." />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
