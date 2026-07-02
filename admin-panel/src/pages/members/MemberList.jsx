import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Tag, Modal, Form, Card, Typography, Select, message, Row, Col, Progress, Alert, InputNumber, Tooltip, Statistic } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined, WhatsAppOutlined, SendOutlined, LoadingOutlined, CheckCircleOutlined, CloseCircleOutlined, HistoryOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Text } = Typography;

export default function MemberList() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form] = Form.useForm();

  // Delete Member verification states
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingMember, setDeletingMember] = useState(null);
  const [deleteConfirmCode, setDeleteConfirmCode] = useState('');
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deletingLoading, setDeletingLoading] = useState(false);

  // InWhatsApp status states
  const [inwhatsappStatus, setInwhatsappStatus] = useState('checking'); // checking, connected, disconnected
  const [inwhatsappDevice, setInwhatsappDevice] = useState('');
  const [inwhatsappMessage, setInwhatsappMessage] = useState('');

  // WhatsApp states & refs
  const [isWaModalOpen, setIsWaModalOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [waForm] = Form.useForm();
  const [sendingWa, setSendingWa] = useState(false);

  const [isBlastModalOpen, setIsBlastModalOpen] = useState(false);
  const [blastForm] = Form.useForm();
  const [blastProgress, setBlastProgress] = useState(0);
  const [blastLogs, setBlastLogs] = useState([]);
  const [isBlasting, setIsBlasting] = useState(false);
  const blastCancelRef = React.useRef(false);

  // WhatsApp Blast template states
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('template_1');
  const [blastTemplates, setBlastTemplates] = useState({
    template_1: 'Halo {name},\n\nKami memiliki penawaran spesial minggu ini khusus untuk member kami! Sisa poin loyalitas Anda saat ini adalah {total_points} poin.\n\nSelamat berbelanja kembali!',
    template_2: 'Halo {name},\n\nTerima kasih telah menjadi pelanggan setia di toko kami! Kode member Anda adalah {member_code}.\n\nSemoga harimu menyenangkan!',
    template_3: 'Halo {name},\n\nYuk tukarkan poin loyalitas Anda ({total_points} poin) dengan reward menarik di outlet kami.\n\nSampai jumpa!'
  });

  // Member history states
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [memberHistory, setMemberHistory] = useState([]);
  const [historyMember, setHistoryMember] = useState(null);

  const handleOpenHistoryModal = async (member) => {
    setHistoryMember(member);
    setIsHistoryModalOpen(true);
    setHistoryLoading(true);
    try {
      const { data } = await axios.get('/admin/transactions', { params: { member_id: member.id, per_page: 50 } });
      setMemberHistory(data.data || []);
    } catch (err) {
      message.error('Gagal memuat riwayat belanja member');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleOpenWaModal = (member) => {
    setSelectedMember(member);
    waForm.resetFields();
    setIsWaModalOpen(true);
  };

  const handleSendWa = async (values) => {
    setSendingWa(true);
    try {
      await axios.post(`/admin/members/${selectedMember.id}/send-whatsapp`, { message: values.message });
      message.success(`Berhasil mengirim WhatsApp ke ${selectedMember.name}`);
      setIsWaModalOpen(false);
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal mengirim WhatsApp');
    } finally {
      setSendingWa(false);
    }
  };


  const handleOpenBlastModal = async () => {
    setBlastProgress(0);
    setBlastLogs([]);
    blastForm.resetFields();
    
    // Load saved templates from localStorage if they exist
    const savedT1 = localStorage.getItem('blast_template_1');
    const savedT2 = localStorage.getItem('blast_template_2');
    const savedT3 = localStorage.getItem('blast_template_3');
    
    const updatedTemplates = {
      template_1: savedT1 || 'Halo {name},\n\nKami memiliki penawaran spesial minggu ini khusus untuk member kami! Sisa poin loyalitas Anda saat ini adalah {total_points} poin.\n\nSelamat berbelanja kembali!',
      template_2: savedT2 || 'Halo {name},\n\nTerima kasih telah menjadi pelanggan setia di toko kami! Kode member Anda adalah {member_code}.\n\nSemoga harimu menyenangkan!',
      template_3: savedT3 || 'Halo {name},\n\nYuk tukarkan poin loyalitas Anda ({total_points} poin) dengan reward menarik di outlet kami.\n\nSampai jumpa!'
    };
    
    setBlastTemplates(updatedTemplates);
    setSelectedTemplateKey('template_1');
    
    blastForm.setFieldsValue({
      message: updatedTemplates.template_1,
      delay: 15
    });
    setIsBlastModalOpen(true);
    
    try {
      const { data } = await axios.get('/admin/store-settings');
      blastForm.setFieldsValue({
        delay: data.settings?.blast_delay || 15
      });
    } catch (err) {
      blastForm.setFieldsValue({ delay: 15 });
    }
  };

  const handleTemplateChange = (key) => {
    setSelectedTemplateKey(key);
    blastForm.setFieldsValue({
      message: blastTemplates[key]
    });
  };

  const handleSaveCurrentTemplate = () => {
    const currentMessage = blastForm.getFieldValue('message') || '';
    const updated = {
      ...blastTemplates,
      [selectedTemplateKey]: currentMessage
    };
    setBlastTemplates(updated);
    
    const storageKey = selectedTemplateKey === 'template_1' ? 'blast_template_1' :
                       selectedTemplateKey === 'template_2' ? 'blast_template_2' : 'blast_template_3';
    localStorage.setItem(storageKey, currentMessage);
    message.success('Template berhasil disimpan secara lokal');
  };

  const handleStartBlast = async (values) => {
    const { message: rawMessage, delay = 15 } = values;
    setIsBlasting(true);
    setBlastProgress(0);
    setBlastLogs(['Memulai proses blast WhatsApp...']);
    blastCancelRef.current = false;

    // Ambil daftar member yang memiliki nomor HP
    const validMembers = members.filter(m => m.phone && m.phone.trim() !== '');

    if (validMembers.length === 0) {
      message.warning('Tidak ada member dengan nomor HP valid untuk diblast.');
      setIsBlasting(false);
      return;
    }

    setBlastLogs(prev => [...prev, `Ditemukan ${validMembers.length} member penerima.`]);

    let sentCount = 0;

    for (let i = 0; i < validMembers.length; i++) {
      if (blastCancelRef.current) {
        setBlastLogs(prev => [...prev, '🛑 Blast WhatsApp dibatalkan oleh pengguna.']);
        break;
      }

      const member = validMembers[i];

      // Format text variables: {name}, {member_code}, {total_points}
      let formattedMsg = rawMessage
        .replace(/{name}/g, member.name || '')
        .replace(/{member_code}/g, member.member_code || '')
        .replace(/{total_points}/g, member.total_points || '0');

      setBlastLogs(prev => [...prev, `🚀 Mengirim ke ${member.name} (${member.phone})...`]);

      try {
        await axios.post(`/admin/members/${member.id}/send-whatsapp`, { message: formattedMsg });
        sentCount++;
        setBlastLogs(prev => [...prev, `✅ Berhasil dikirim ke ${member.name}.`]);
      } catch (err) {
        const errMsg = err.response?.data?.message || 'Gagal mengirim';
        setBlastLogs(prev => [...prev, `❌ Gagal mengirim ke ${member.name}: ${errMsg}`]);
      }

      const progressPercent = Math.round(((i + 1) / validMembers.length) * 100);
      setBlastProgress(progressPercent);

      // Jangan tunggu di member terakhir
      if (i < validMembers.length - 1 && !blastCancelRef.current) {
        setBlastLogs(prev => [...prev, `⏳ Menunggu ${delay} detik sebelum kontak berikutnya...`]);
        await new Promise(resolve => setTimeout(resolve, delay * 1000));
      }
    }

    setBlastLogs(prev => [...prev, `🎉 Selesai! Berhasil mengirim ${sentCount} dari ${validMembers.length} pesan.`]);
    setIsBlasting(false);
  };

  const fetchMembers = async (page = 1, search = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/members', { params: { page, search } });
      setMembers(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch (error) {
      message.error('Gagal memuat data member');
    } finally {
      setLoading(false);
    }
  };

  const checkInwhatsappStatus = async () => {
    setInwhatsappStatus('checking');
    try {
      const { data } = await axios.get('/admin/inwhatsapp/status');
      if (data.status === 'connected') {
        setInwhatsappStatus('connected');
        setInwhatsappDevice(data.device || data.name || 'WhatsApp');
      } else {
        setInwhatsappStatus('disconnected');
        setInwhatsappMessage(data.message || 'InWhatsApp tidak terhubung');
      }
    } catch (err) {
      setInwhatsappStatus('disconnected');
      setInwhatsappMessage(err.response?.data?.message || 'Gagal mengecek status');
    }
  };

  useEffect(() => { 
    fetchMembers(); 
    checkInwhatsappStatus();
  }, []);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchMembers(1, value);
  };

  const handleOpenModal = (record = null) => {
    setEditingItem(record);
    if (record) form.setFieldsValue(record);
    else {
      form.resetFields();
      form.setFieldsValue({ is_active: true });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (values) => {
    try {
      if (editingItem) {
        await axios.put(`/admin/members/${editingItem.id}`, values);
        message.success('Member diperbarui');
      } else {
        await axios.post('/admin/members', values);
        message.success('Member ditambahkan');
      }
      setIsModalOpen(false);
      fetchMembers(currentPage, searchText);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan member');
    }
  };

  const handleDeleteMember = (record) => {
    const randomCode = Math.floor(1000 + Math.random() * 9000).toString();
    setDeletingMember(record);
    setDeleteConfirmCode(randomCode);
    setDeleteConfirmInput('');
    setIsDeleteModalOpen(true);
  };

  const handleExecuteDelete = async () => {
    if (deleteConfirmInput !== deleteConfirmCode) {
      message.error('Kode verifikasi salah');
      return;
    }
    setDeletingLoading(true);
    try {
      await axios.delete(`/admin/members/${deletingMember.id}`);
      message.success('Member berhasil dihapus');
      setIsDeleteModalOpen(false);
      fetchMembers(currentPage, searchText);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menghapus member');
    } finally {
      setDeletingLoading(false);
    }
  };

  const columns = [
    {
      title: 'Kode Member',
      dataIndex: 'member_code',
      key: 'member_code',
      render: (text) => <strong>{text}</strong>
    },
    {
      title: 'Nama',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'No. HP',
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: 'Tier',
      dataIndex: 'tier',
      key: 'tier',
      render: (tier) => {
        let color = 'default';
        if (tier === 'silver') color = 'cyan';
        if (tier === 'gold') color = 'gold';
        if (tier === 'platinum') color = 'purple';
        return <Tag color={color}>{tier.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Total Poin',
      dataIndex: 'total_points',
      key: 'total_points',
      render: (val) => <Text strong style={{ color: '#FF750F' }}>{Number(val).toLocaleString('id-ID')}</Text>
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (active) => <Tag color={active ? 'blue' : 'default'}>{active ? 'Aktif' : 'Nonaktif'}</Tag>
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Tooltip title="Riwayat Belanja">
            <Button
              type="text"
              icon={<HistoryOutlined />}
              onClick={() => handleOpenHistoryModal(record)}
              style={{ color: '#1890ff' }}
            />
          </Tooltip>
          <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} />
          <Tooltip title={record.phone ? "Kirim WhatsApp" : "No. HP kosong"}>
            <Button
              type="text"
              icon={<WhatsAppOutlined />}
              style={{ color: record.phone ? '#25D366' : '#bfbfbf' }}
              disabled={!record.phone}
              onClick={() => handleOpenWaModal(record)}
            />
          </Tooltip>
          <Tooltip title="Hapus Member">
            <Button
              type="text"
              danger
              icon={<DeleteOutlined />}
              onClick={() => handleDeleteMember(record)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <Card bordered={false} title="Manajemen Member">
      <div className="page-toolbar">
        <Input.Search 
          placeholder="Cari nama atau nomor HP..." 
          allowClear 
          onSearch={handleSearch} 
          style={{ width: 300 }} 
          enterButton={<SearchOutlined />}
        />
        <Space>
          {inwhatsappStatus === 'checking' && (
            <Tag icon={<LoadingOutlined spin />} color="processing">
              Mengecek WA...
            </Tag>
          )}
          {inwhatsappStatus === 'connected' && (
            <Tooltip title={`Terhubung ke InWhatsApp: ${inwhatsappDevice}. Klik untuk cek ulang.`}>
              <Tag color="success" style={{ cursor: 'pointer' }} onClick={checkInwhatsappStatus}>
                WA Terhubung ({inwhatsappDevice})
              </Tag>
            </Tooltip>
          )}
          {inwhatsappStatus === 'disconnected' && (
            <Tooltip title={inwhatsappMessage || "Klik untuk cek ulang koneksi WA"}>
              <Tag color="error" style={{ cursor: 'pointer' }} onClick={checkInwhatsappStatus}>
                WA Terputus (Klik untuk Cek)
              </Tag>
            </Tooltip>
          )}
          <Button
            icon={<WhatsAppOutlined style={{ color: '#25D366' }} />}
            onClick={handleOpenBlastModal}
          >
            Kirim Blast WA
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>
            Tambah Member
          </Button>
        </Space>
      </div>

      <div className="table-scroll-x">
        <Table 
          columns={columns} 
          dataSource={members} 
          rowKey="id" 
          loading={loading}
          scroll={{ x: 600 }}
          pagination={{
            current: currentPage,
            total: total,
            onChange: (page) => fetchMembers(page, searchText),
          }}
        />
      </div>

      <Modal
        title={editingItem ? "Edit Member" : "Tambah Member Baru"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="name" label="Nama Lengkap" rules={[{ required: true }]}>
                 <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="phone" label="Nomor HP">
                 <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="email" label="Email">
                 <Input type="email" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* ── Modal Kirim WhatsApp Personal ── */}
      <Modal
        title={
          <Space>
            <WhatsAppOutlined style={{ color: '#25D366' }} />
            <span>Kirim WhatsApp Personal</span>
          </Space>
        }
        open={isWaModalOpen}
        onCancel={() => !sendingWa && setIsWaModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        {selectedMember && (
          <Form
            form={waForm}
            layout="vertical"
            onFinish={handleSendWa}
            initialValues={{
              message: `Halo ${selectedMember.name}, terima kasih telah menjadi pelanggan setia kami!`
            }}
          >
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 13, color: '#64748b' }}>Penerima:</div>
              <strong style={{ fontSize: 15 }}>{selectedMember.name} ({selectedMember.phone})</strong>
            </div>

            <Form.Item label="Pilih Template Cepat (Opsional)">
              <Select
                placeholder="Pilih template pesan..."
                onChange={(val) => {
                  let text = '';
                  if (val === 'greet') {
                    text = `Halo ${selectedMember.name}, terima kasih telah menjadi pelanggan setia kami! Semoga harimu menyenangkan.`;
                  } else if (val === 'points') {
                    text = `Halo ${selectedMember.name}, sisa poin loyalitas Anda saat ini adalah ${Number(selectedMember.total_points || 0).toLocaleString('id-ID')} poin. Kumpulkan terus poin Anda dan tukarkan dengan promo menarik!`;
                  } else if (val === 'promo') {
                    text = `Halo ${selectedMember.name}, ada promo spesial khusus member hari ini di toko kami! Kunjungi outlet terdekat untuk info selengkapnya.`;
                  }
                  waForm.setFieldsValue({ message: text });
                }}
              >
                <Select.Option value="greet">Sapaan Hangat (Greeting)</Select.Option>
                <Select.Option value="points">Cek Saldo Poin Loyalitas</Select.Option>
                <Select.Option value="promo">Promo & Diskon Eksklusif</Select.Option>
              </Select>
            </Form.Item>

            <Form.Item
              name="message"
              label="Pesan WhatsApp"
              rules={[{ required: true, message: 'Pesan tidak boleh kosong!' }]}
            >
              <Input.TextArea rows={5} placeholder="Ketik pesan Anda di sini..." />
            </Form.Item>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <Button disabled={sendingWa} onClick={() => setIsWaModalOpen(false)}>
                Batal
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={sendingWa}
                icon={<SendOutlined />}
                style={{ background: '#25D366', borderColor: '#25D366' }}
              >
                Kirim Sekarang
              </Button>
            </div>
          </Form>
        )}
      </Modal>

      {/* ── Modal Kirim WhatsApp Blast ── */}
      <Modal
        title={
          <Space>
            <WhatsAppOutlined style={{ color: '#25D366' }} />
            <span>Kirim WhatsApp Blast Massal</span>
          </Space>
        }
        open={isBlastModalOpen}
        onCancel={() => {
          if (isBlasting) {
            blastCancelRef.current = true;
          }
          setIsBlastModalOpen(false);
        }}
        footer={null}
        destroyOnClose
        width={650}
      >
        <Form
          form={blastForm}
          layout="vertical"
          onFinish={handleStartBlast}
          initialValues={{
            message: 'Halo {name},\n\nKami memiliki penawaran spesial minggu ini khusus untuk member kami! Sisa poin loyalitas Anda saat ini adalah {total_points} poin.\n\nSelamat berbelanja kembali!',
            delay: 15
          }}
        >
          <Alert
            type="warning"
            showIcon
            message="Aturan Keamanan Pengiriman Massal"
            description="Untuk menghindari pemblokiran nomor oleh WhatsApp, pastikan Anda menggunakan jeda pengiriman yang memadai (disarankan minimal 15 detik)."
            style={{ marginBottom: 16 }}
          />

          <div style={{ marginBottom: 16, padding: '12px 16px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
            <span style={{ color: '#64748b' }}>Penerima Terdeteksi: </span>
            <strong style={{ fontSize: 15, color: '#0f172a' }}>
              {members.filter(m => m.phone && m.phone.trim() !== '').length} Member (memiliki No. HP valid)
            </strong>
          </div>

          <Form.Item label="Pilih Template Blast">
            <Row gutter={8}>
              <Col span={18}>
                <Select value={selectedTemplateKey} onChange={handleTemplateChange}>
                  <Select.Option value="template_1">Template 1 (Promo Poin)</Select.Option>
                  <Select.Option value="template_2">Template 2 (Sapaan & Kode)</Select.Option>
                  <Select.Option value="template_3">Template 3 (Ajakan Menukar Poin)</Select.Option>
                </Select>
              </Col>
              <Col span={6}>
                <Button block onClick={handleSaveCurrentTemplate}>
                  Simpan Edit
                </Button>
              </Col>
            </Row>
          </Form.Item>

          <Form.Item
            name="message"
            label="Pesan WhatsApp Blast"
            tooltip="Pesan akan dikirim ke seluruh member yang memiliki nomor HP aktif."
            rules={[{ required: true, message: 'Pesan wajib diisi!' }]}
          >
            <Input.TextArea rows={6} placeholder="Ketik pesan blast..." />
          </Form.Item>

          <div style={{ marginBottom: 16 }}>
            <span style={{ fontSize: 12, color: '#64748b' }}>Tag Dinamis (Klik untuk menyalin/menyisipkan):</span>
            <div style={{ marginTop: 6, display: 'flex', gap: 8 }}>
              <Tag color="blue" style={{ cursor: 'pointer' }} onClick={() => {
                const current = blastForm.getFieldValue('message') || '';
                blastForm.setFieldsValue({ message: current + ' {name}' });
              }}>{'{name}'} (Nama Member)</Tag>
              <Tag color="purple" style={{ cursor: 'pointer' }} onClick={() => {
                const current = blastForm.getFieldValue('message') || '';
                blastForm.setFieldsValue({ message: current + ' {member_code}' });
              }}>{'{member_code}'} (Kode Member)</Tag>
              <Tag color="orange" style={{ cursor: 'pointer' }} onClick={() => {
                const current = blastForm.getFieldValue('message') || '';
                blastForm.setFieldsValue({ message: current + ' {total_points}' });
              }}>{'{total_points}'} (Total Poin)</Tag>
            </div>
          </div>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="delay"
                label="Jeda Durasi Antar Kontak (Detik)"
                rules={[{ required: true, message: 'Jeda wajib diisi!' }]}
              >
                <InputNumber min={5} max={300} style={{ width: '100%' }} addonAfter="detik" disabled={isBlasting} />
              </Form.Item>
            </Col>
          </Row>

          {/* Progress & Console Logs */}
          {(isBlasting || blastProgress > 0) && (
            <div style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', justify: 'space-between', marginBottom: 6 }}>
                <span>Progres Pengiriman:</span>
                <strong>{blastProgress}%</strong>
              </div>
              <Progress percent={blastProgress} status={isBlasting ? "active" : "success"} strokeColor="#25D366" />
              
              <div style={{
                background: '#0f172a',
                color: '#38bdf8',
                fontFamily: 'monospace',
                fontSize: 12,
                padding: 12,
                borderRadius: 8,
                height: 180,
                overflowY: 'auto',
                marginTop: 16,
                border: '1px solid #1e293b'
              }}>
                {blastLogs.map((log, idx) => (
                  <div key={idx} style={{
                    color: log.includes('✅') ? '#4ade80' : log.includes('❌') ? '#f87171' : log.includes('🛑') ? '#fbbf24' : '#38bdf8'
                  }}>
                    {log}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
            {isBlasting ? (
              <Button
                danger
                icon={<CloseCircleOutlined />}
                onClick={() => {
                  blastCancelRef.current = true;
                }}
              >
                Batalkan Pengiriman
              </Button>
            ) : (
              <>
                <Button disabled={isBlasting} onClick={() => setIsBlastModalOpen(false)}>
                  Tutup
                </Button>
                <Button
                  type="primary"
                  htmlType="submit"
                  icon={<SendOutlined />}
                  style={{ background: '#25D366', borderColor: '#25D366' }}
                >
                  Mulai Blast WA
                </Button>
              </>
            )}
          </div>
        </Form>
      </Modal>

      {/* ── Modal Riwayat Belanja Member ── */}
      <Modal
        title={
          <Space>
            <HistoryOutlined style={{ color: '#1890ff' }} />
            <span>Riwayat Belanja Member — {historyMember?.name}</span>
          </Space>
        }
        open={isHistoryModalOpen}
        onCancel={() => setIsHistoryModalOpen(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setIsHistoryModalOpen(false)} style={{ borderRadius: 8 }}>
            Tutup
          </Button>
        ]}
        width={800}
        destroyOnClose
      >
        {historyLoading ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <LoadingOutlined style={{ fontSize: 24, color: '#1890ff' }} spin />
            <div style={{ marginTop: 12, color: '#64748b' }}>Memuat riwayat transaksi...</div>
          </div>
        ) : (
          <div>
            {/* Summary metrics header */}
            <Row gutter={16} style={{ marginBottom: 20 }}>
              <Col span={6}>
                <Card size="small" style={{ borderRadius: 8, background: '#f8fafc' }}>
                  <Statistic
                    title={<span style={{ fontSize: 12, color: '#64748b' }}>Kunjungan Belanja</span>}
                    value={memberHistory.length}
                    suffix="kali"
                    valueStyle={{ fontSize: 18, fontWeight: 700 }}
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small" style={{ borderRadius: 8, background: '#f8fafc' }}>
                  <Statistic
                    title={<span style={{ fontSize: 12, color: '#64748b' }}>Total Kontribusi</span>}
                    value={memberHistory.reduce((sum, tx) => sum + Number(tx.total || 0), 0)}
                    precision={0}
                    prefix="Rp"
                    valueStyle={{ fontSize: 18, fontWeight: 700, color: '#059669' }}
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small" style={{ borderRadius: 8, background: '#f8fafc' }}>
                  <Statistic
                    title={<span style={{ fontSize: 12, color: '#64748b' }}>Poin Ditukarkan</span>}
                    value={memberHistory.reduce((sum, tx) => sum + Number(tx.point_redeemed || 0), 0)}
                    suffix="Pts"
                    valueStyle={{ fontSize: 18, fontWeight: 700, color: '#ef4444' }}
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small" style={{ borderRadius: 8, background: '#f8fafc' }}>
                  <Statistic
                    title={<span style={{ fontSize: 12, color: '#64748b' }}>Poin Diperoleh</span>}
                    value={memberHistory.reduce((sum, tx) => sum + Number(tx.point_earned || 0), 0)}
                    suffix="Pts"
                    valueStyle={{ fontSize: 18, fontWeight: 700, color: '#10b981' }}
                  />
                </Card>
              </Col>
            </Row>

            <Table
              size="small"
              dataSource={memberHistory}
              rowKey="id"
              pagination={{ pageSize: 5 }}
              columns={[
                {
                  title: 'Invoice / Tanggal',
                  key: 'invoice',
                  render: (_, row) => (
                    <div>
                      <strong style={{ color: '#1e40af' }}>{row.transaction_code}</strong>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        {dayjs(row.created_at).format('DD MMM YYYY, HH:mm')}
                      </div>
                    </div>
                  )
                },
                {
                  title: 'Metode',
                  key: 'method',
                  render: (_, row) => (
                    <Tag color="purple">
                      {(row.payments?.[0]?.method || 'CASH').toUpperCase()}
                    </Tag>
                  )
                },
                {
                  title: 'Total Belanja',
                  dataIndex: 'total',
                  key: 'total',
                  align: 'right',
                  render: (val) => <strong>Rp {Number(val).toLocaleString('id-ID')}</strong>
                },
                {
                  title: 'Potongan Poin',
                  key: 'point_discount',
                  align: 'right',
                  render: (_, row) => Number(row.point_value) > 0 ? (
                    <div>
                      <span style={{ color: '#dc2626', fontWeight: 600 }}>-Rp {Number(row.point_value).toLocaleString('id-ID')}</span>
                      <div style={{ fontSize: 10, color: '#94a3b8' }}>({row.point_redeemed} Pts)</div>
                    </div>
                  ) : <span style={{ color: '#94a3b8' }}>-</span>
                },
                {
                  title: 'Bonus Poin',
                  dataIndex: 'point_earned',
                  key: 'point_earned',
                  align: 'center',
                  render: (val) => Number(val) > 0 ? (
                    <Tag color="green">+{val} Pts</Tag>
                  ) : <span style={{ color: '#94a3b8' }}>-</span>
                },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  key: 'status',
                  render: (status) => {
                    const statusColors = { completed: 'green', voided: 'red', returned: 'orange' };
                    const statusLabels = { completed: 'Selesai', voided: 'Void', returned: 'Retur' };
                    return <Tag color={statusColors[status] || 'default'}>{statusLabels[status] || status}</Tag>;
                  }
                }
              ]}
            />
          </div>
        )}
      </Modal>

      {/* ── Modal Verifikasi Hapus Member ── */}
      <Modal
        title="Verifikasi Hapus Member"
        open={isDeleteModalOpen}
        onCancel={() => setIsDeleteModalOpen(false)}
        onOk={handleExecuteDelete}
        okText="Hapus Member"
        okButtonProps={{ 
          danger: true, 
          disabled: deleteConfirmInput !== deleteConfirmCode,
          loading: deletingLoading 
        }}
        cancelText="Batal"
        destroyOnClose
      >
        <div style={{ marginBottom: 16 }}>
          Apakah Anda yakin ingin menghapus member <strong>{deletingMember?.name}</strong>? Tindakan ini tidak dapat dibatalkan.
        </div>
        <div style={{ background: '#fffbe6', border: '1px solid #ffe58f', padding: '12px 16px', borderRadius: 8, marginBottom: 16 }}>
          Untuk konfirmasi, silakan ketik kode verifikasi berikut: <strong style={{ fontSize: 16, letterSpacing: 2, color: '#d46b08' }}>{deleteConfirmCode}</strong>
        </div>
        <Form.Item label="Ketik Kode Verifikasi di atas" required>
          <Input 
            placeholder="Masukkan 4 digit kode" 
            value={deleteConfirmInput} 
            onChange={(e) => setDeleteConfirmInput(e.target.value.trim())}
            maxLength={4}
          />
        </Form.Item>
      </Modal>
    </Card>
  );
}
