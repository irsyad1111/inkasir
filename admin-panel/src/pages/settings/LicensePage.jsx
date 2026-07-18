import React, { useState, useEffect, useCallback } from 'react';
import {
  Card, Row, Col, Typography, Tag, Progress, Button, Spin, Alert,
  Divider, Modal, Radio, Space, message, Statistic, Badge, Tooltip, Empty,
} from 'antd';
import {
  SafetyCertificateOutlined, ThunderboltOutlined, ArrowUpOutlined,
  ClockCircleOutlined, CheckCircleOutlined, WarningOutlined,
  CreditCardOutlined, ShopOutlined, TeamOutlined, ShoppingOutlined,
  CalendarOutlined, StarFilled, InfoCircleOutlined,
} from '@ant-design/icons';
import axios from 'axios';
import { useAuthStore } from '../../store/authStore';

const { Title, Text, Paragraph } = Typography;
const fmt = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

// ─── Status badge helper ─────────────────────────────────────────────
function StatusBadge({ status, isExpired }) {
  if (isExpired) return <Tag color="red" icon={<WarningOutlined />}>Kedaluwarsa</Tag>;
  const map = {
    active:  { color: 'green',  label: 'Aktif',   icon: <CheckCircleOutlined /> },
    pending: { color: 'orange', label: 'Menunggu Pembayaran', icon: <ClockCircleOutlined /> },
  };
  const s = map[status] || { color: 'default', label: status, icon: null };
  return <Tag color={s.color} icon={s.icon}>{s.label}</Tag>;
}

// ─── Limit label helper ───────────────────────────────────────────────
function limitLabel(val, noun) {
  if (val >= 999) return `Tak Terbatas`;
  return `${Number(val).toLocaleString('id-ID')} ${noun}`;
}

export default function LicensePage() {
  const [loading, setLoading]               = useState(true);
  const [licenseData, setLicenseData]       = useState(null);
  const [upgradeOpts, setUpgradeOpts]       = useState(null);
  const [upgradeLoading, setUpgradeLoading] = useState(false);
  const [billingCycle, setBillingCycle]     = useState('monthly');
  const [selectedPlan, setSelectedPlan]     = useState(null);
  const [channels, setChannels]             = useState([]);
  const [channelLoading, setChannelLoading] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState(null);
  const [payModalOpen, setPayModalOpen]     = useState(false);
  const [paying, setPaying]                 = useState(false);

  // Coupon states
  const [couponCode, setCouponCode]         = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponDetails, setCouponDetails]   = useState(null);

  // ── Fetch current license info ──────────────────────────────────
  const fetchLicense = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/license');
      setLicenseData(data);
    } catch {
      message.error('Gagal memuat info lisensi.');
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Check Payment Status & Logout ────────────────────────────────
  const checkStatus = async () => {
    try {
      const { data } = await axios.get('/admin/license');
      if (data?.subscription?.status === 'active') {
        message.success('Pembayaran terverifikasi!');
        Modal.success({
          title: 'Pembayaran Sukses!',
          content: 'Pembayaran upgrade/downgrade Anda telah diverifikasi. Sesi Anda akan otomatis ditutup dalam 3 detik untuk memperbarui fitur baru Anda.',
          okText: 'Masuk Ulang',
          onOk: async () => {
            await useAuthStore.getState().logout();
            window.location.href = '/login';
          }
        });
        setTimeout(async () => {
          await useAuthStore.getState().logout();
          window.location.href = '/login';
        }, 3000);
      } else {
        message.info('Pembayaran belum diterima. Silakan selesaikan pembayaran Anda di tab pembayaran.');
      }
    } catch {
      message.error('Gagal mengecek status pembayaran.');
    }
  };

  // ── Fetch upgrade options ───────────────────────────────────────
  const fetchUpgradeOptions = useCallback(async () => {
    setUpgradeLoading(true);
    try {
      const { data } = await axios.get('/admin/license/upgrade-options');
      setUpgradeOpts(data);
    } catch {
      message.error('Gagal memuat opsi upgrade.');
    } finally {
      setUpgradeLoading(false);
    }
  }, []);

  // ── Fetch Duitku payment channels ───────────────────────────────
  const fetchChannels = useCallback(async () => {
    setChannelLoading(true);
    try {
      const { data } = await axios.get('/admin/license/payment-channels');
      const ch = data?.data ?? data ?? [];
      const formattedChannels = Array.isArray(ch) ? ch : [];
      setChannels([
        { code: '', name: 'Semua Metode Pembayaran', image: null },
        ...formattedChannels
      ]);
    } catch {
      // Fallback: tampilkan list manual sederhana
      setChannels([
        { code: '', name: 'Semua Metode Pembayaran', image: null },
        { code: 'BC', name: 'BCA Virtual Account', image: null },
        { code: 'BR', name: 'BRI Virtual Account', image: null },
        { code: 'M2', name: 'Mandiri Virtual Account', image: null },
        { code: 'BT', name: 'Permata Virtual Account', image: null },
        { code: 'B1', name: 'CIMB Niaga Virtual Account', image: null },
        { code: 'NQ', name: 'QRIS (Duitku)', image: null },
        { code: 'IR', name: 'Indomaret', image: null },
      ]);
    } finally {
      setChannelLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLicense();
    fetchUpgradeOptions();
  }, [fetchLicense, fetchUpgradeOptions]);

  // Reset coupon when modal targets or billing changes
  useEffect(() => {
    setCouponCode('');
    setCouponDiscount(0);
    setCouponDetails(null);
  }, [selectedPlan, billingCycle]);

  // Coupon check handler
  const handleCheckCoupon = async () => {
    if (!couponCode.trim()) {
      message.warning('Silakan masukkan kode kupon.');
      return;
    }
    const baseAmt = billingCycle === 'yearly'
      ? selectedPlan.prorate_yearly
      : selectedPlan.prorate_monthly;

    if (baseAmt <= 0) {
      message.warning('Kupon tidak dapat digunakan pada nominal Rp 0.');
      return;
    }

    setCheckingCoupon(true);
    try {
      const { data } = await axios.get('/public/coupons/check', {
        params: { code: couponCode.toUpperCase().trim(), amount: baseAmt }
      });
      if (data.valid) {
        setCouponDiscount(data.discount);
        setCouponDetails(data);
        message.success(data.message);
      } else {
        message.error(data.message || 'Kupon tidak valid.');
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal memverifikasi kupon.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  // ── Open payment modal ──────────────────────────────────────────
  const openPayModal = (plan) => {
    setSelectedPlan(plan);
    setSelectedChannel('');
    setPayModalOpen(true);
    fetchChannels();
  };

  // ── Confirm upgrade payment ─────────────────────────────────────
  const confirmUpgrade = async () => {
    if (selectedChannel === null || selectedChannel === undefined) {
      message.warning('Pilih metode pembayaran terlebih dahulu.');
      return;
    }
    setPaying(true);
    try {
      const prorateAmt = billingCycle === 'yearly'
        ? selectedPlan.prorate_yearly
        : selectedPlan.prorate_monthly;
      const finalAmt = Math.max(0, prorateAmt - couponDiscount);

      const { data } = await axios.post('/admin/license/upgrade', {
        plan_id:        selectedPlan.id,
        billing_cycle:  billingCycle,
        payment_method: selectedChannel,
        coupon_code:    couponDetails ? couponDetails.code : null,
        frontend_url:   window.location.origin,
      });

      setPayModalOpen(false);

      if (data.free) {
        message.success(data.message);
        Modal.success({
          title: 'Perubahan Paket Berhasil',
          content: 'Paket baru Anda sudah aktif. Anda akan otomatis keluar dalam 3 detik untuk memperbarui hak akses fitur baru Anda.',
          okText: 'Logout Sekarang',
          onOk: async () => {
            await useAuthStore.getState().logout();
            window.location.href = '/login';
          }
        });
        setTimeout(async () => {
          await useAuthStore.getState().logout();
          window.location.href = '/login';
        }, 3000);
        return;
      }

      if (data.checkout_url) {
        Modal.confirm({
          title: 'Lanjutkan ke Halaman Pembayaran',
          content: (
            <div>
              <p>Anda akan diarahkan ke halaman pembayaran Duitku untuk menyelesaikan {selectedPlan.type === 'downgrade' ? 'downgrade' : 'upgrade'} ke <strong>{selectedPlan.name}</strong>.</p>
              <p>Total yang harus dibayar: <strong style={{ color: '#FF4F18' }}>{fmt(finalAmt)}</strong></p>
            </div>
          ),
          okText: 'Bayar Sekarang',
          cancelText: 'Batal',
          okButtonProps: { type: 'primary' },
          onOk: () => {
            window.open(data.checkout_url, '_blank');
            message.info('Selesaikan pembayaran di tab yang baru dibuka. Paket akan aktif otomatis setelah pembayaran dikonfirmasi.');
          },
        });
      } else {
        message.success('Permintaan upgrade berhasil. Mohon tunggu konfirmasi pembayaran.');
      }
    } catch (err) {
      const errMsg = err?.response?.data?.message || 'Gagal memproses upgrade. Silakan coba kembali.';
      message.error(errMsg);
    } finally {
      setPaying(false);
    }
  };

  // ─── Render ────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <Spin size="large" tip="Memuat info lisensi..." />
      </div>
    );
  }

  const { has_subscription, subscription, plan, tenant_status } = licenseData || {};

  const progressColor = () => {
    if (!subscription) return '#d9d9d9';
    const pct = subscription.progress_percent;
    if (pct < 50) return '#52c41a';
    if (pct < 75) return '#faad14';
    return '#ff4d4f';
  };

  const daysLabel = subscription?.days_remaining ?? 0;

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      {/* ─── Header ─── */}
      <div style={{ marginBottom: 32 }}>
        <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
          <SafetyCertificateOutlined style={{ color: '#FF4F18' }} />
          Lisensi &amp; Langganan
        </Title>
        <Text type="secondary">Kelola paket berlangganan dan upgrade kapan saja</Text>
      </div>

      {/* ─── Pending Payment Alert ─── */}
      {has_subscription && subscription && subscription.status === 'pending' && subscription.checkout_url && (
        <Alert
          type="warning"
          showIcon
          icon={<ClockCircleOutlined />}
          message="Pembayaran Tertunda"
          description={
            <div>
              <p style={{ margin: 0 }}>
                Pembayaran untuk paket <strong>{plan?.name}</strong> sebesar <strong>{fmt(subscription.final_amount)}</strong> belum diselesaikan.
              </p>
              <Space style={{ marginTop: 12 }}>
                <Button
                  type="primary"
                  icon={<CreditCardOutlined />}
                  onClick={() => window.open(subscription.checkout_url, '_blank')}
                  style={{ backgroundColor: '#FF4F18', borderColor: '#FF4F18', height: 38, borderRadius: 8, fontWeight: 700 }}
                >
                  Bayar Sekarang
                </Button>
                <Button
                  icon={<ClockCircleOutlined />}
                  onClick={checkStatus}
                  style={{ height: 38, borderRadius: 8, fontWeight: 700 }}
                >
                  Cek Status Pembayaran
                </Button>
              </Space>
            </div>
          }
          style={{ marginBottom: 24, borderRadius: 12 }}
        />
      )}

      {/* ─── Subscription Not Found ─── */}
      {!has_subscription && (
        <Alert
          type="warning"
          showIcon
          icon={<WarningOutlined />}
          message="Tidak Ada Langganan Aktif"
          description="Anda belum memiliki langganan aktif. Silakan pilih paket upgrade di bawah ini."
          style={{ marginBottom: 24 }}
        />
      )}

      {/* ─── Current License Card ─── */}
      {has_subscription && subscription && plan && (
        <Card
          style={{
            marginBottom: 32,
            background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
            border: 'none',
            borderRadius: 20,
            color: '#fff',
          }}
          bodyStyle={{ padding: '32px 36px' }}
        >
          <Row gutter={[32, 24]} align="middle">
            <Col xs={24} md={14}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <div style={{
                  width: 48, height: 48, borderRadius: 12,
                  background: 'linear-gradient(135deg, #FF4F18, #FF7043)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 22,
                }}>
                  <StarFilled style={{ color: '#fff' }} />
                </div>
                <div>
                  <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Paket Aktif
                  </div>
                  <Title level={3} style={{ margin: 0, color: '#fff' }}>{plan.name}</Title>
                </div>
                <StatusBadge status={subscription.status} isExpired={subscription.is_expired} />
              </div>

              <Row gutter={[16, 8]}>
                <Col span={12}>
                  <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>Mulai</Text>
                  <div style={{ color: '#fff', fontWeight: 600 }}>{subscription.start_date}</div>
                </Col>
                <Col span={12}>
                  <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>Berakhir</Text>
                  <div style={{ color: subscription.is_expired ? '#ff7875' : '#fff', fontWeight: 600 }}>
                    {subscription.end_date}
                  </div>
                </Col>
              </Row>

              <div style={{ marginTop: 20 }}>
                <div className="page-toolbar">
                  <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>
                    {subscription.days_used} dari {subscription.total_days} hari terpakai
                  </Text>
                  <Text style={{ color: daysLabel <= 7 ? '#ff7875' : '#52c41a', fontSize: 12, fontWeight: 700 }}>
                    {daysLabel} hari tersisa
                  </Text>
                </div>
                <Progress
                  percent={subscription.progress_percent}
                  showInfo={false}
                  strokeColor={progressColor()}
                  trailColor="rgba(255,255,255,0.1)"
                  strokeWidth={8}
                  style={{ margin: 0 }}
                />
              </div>
            </Col>

            <Col xs={24} md={10}>
              <div style={{
                background: 'rgba(255,255,255,0.06)',
                borderRadius: 16,
                padding: '20px 24px',
                border: '1px solid rgba(255,255,255,0.08)',
              }}>
                <Title level={5} style={{ color: 'rgba(255,255,255,0.7)', margin: '0 0 16px', fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Batas Paket
                </Title>
                <Space direction="vertical" style={{ width: '100%' }} size={10}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>
                      <ShopOutlined style={{ marginRight: 6 }} />Outlet / Cabang
                    </Text>
                    <Text style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>
                      {limitLabel(plan.max_branches, 'Outlet')}
                    </Text>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>
                      <TeamOutlined style={{ marginRight: 6 }} />Karyawan / Staff
                    </Text>
                    <Text style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>
                      {limitLabel(plan.max_users, 'Staff')}
                    </Text>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>
                      <ShoppingOutlined style={{ marginRight: 6 }} />Daftar Produk
                    </Text>
                    <Text style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>
                      {limitLabel(plan.max_products, 'Produk')}
                    </Text>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>
                      <CreditCardOutlined style={{ marginRight: 6 }} />Limit Transaksi Bulanan
                    </Text>
                    <Text style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>
                      {plan.max_transactions_monthly === 0 ? 'Tak Terbatas' : `${Number(plan.max_transactions_monthly).toLocaleString('id-ID')} Transaksi`}
                    </Text>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>
                      <CalendarOutlined style={{ marginRight: 6 }} />Riwayat Laporan
                    </Text>
                    <Text style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>
                      {plan.max_report_history_days === 0 ? 'Selamanya (Tak Terbatas)' : `${plan.max_report_history_days} Hari`}
                    </Text>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>
                      <ClockCircleOutlined style={{ marginRight: 6 }} />Limit WhatsApp Harian
                    </Text>
                    <Text style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>
                      {plan.max_wa_daily_limit === 0 ? 'Tak Terbatas' : `${plan.max_wa_daily_limit} Pesan / Hari`}
                    </Text>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>
                      <WarningOutlined style={{ marginRight: 6 }} />Watermark Struk WhatsApp
                    </Text>
                    <Text style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>
                      {plan.has_wa_watermark ? 'Ya (Ada Watermark)' : 'Tidak (Branding Bersih)'}
                    </Text>
                  </div>
                  <Divider style={{ margin: '8px 0', borderColor: 'rgba(255,255,255,0.1)' }} />
                  {[
                    { key: 'has_member',             label: 'Member & Poin Loyalty' },
                    { key: 'has_employee',            label: 'Karyawan & Payroll' },
                    { key: 'has_attendance',          label: 'Absensi Kehadiran' },
                    { key: 'has_custom_layout',       label: 'Tampilan Kasir' },
                    { key: 'has_ai_analyst',          label: 'Analisis AI' },
                    { key: 'has_cash_reconciliation', label: 'Kas Harian (EOD)' },
                    { key: 'has_manual_transaction',  label: 'Transaksi Manual' },
                    { key: 'has_kasbon',              label: 'Kasbon & Piutang' },
                    { key: 'has_personal_finance',    label: 'Keuangan Pribadi' },
                    { key: 'has_product_bundling',    label: 'Bundling Produk' },
                    { key: 'has_report_sales',        label: 'Laporan Penjualan' },
                    { key: 'has_report_po',           label: 'Laporan Stok & PO' },
                    { key: 'has_report_loyalty',      label: 'Laporan Loyalty' },
                    { key: 'has_report_finance',      label: 'Laporan Keuangan' },
                    { key: 'has_ppob',                label: 'PPOB (Pulsa/PLN)' },
                    { key: 'has_multi_branch',        label: 'Multi Cabang' },
                    { key: 'has_wa_notification',     label: 'Notifikasi WhatsApp' },
                    { key: 'has_fnb_features',        label: 'F&B QR Order' },
                    { key: 'has_shared_qris',         label: 'QRIS Terpusat' },
                  ].map((feat) => {
                    const isActive = !!plan[feat.key];
                    return (
                      <div key={feat.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: isActive ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.4)', fontSize: 13 }}>
                          {feat.label}
                        </Text>
                        {isActive ? (
                          <Tag color="green" style={{ margin: 0 }}>Aktif</Tag>
                        ) : (
                          <Tag color="default" style={{ margin: 0, color: 'rgba(255,255,255,0.4)', borderColor: 'rgba(255,255,255,0.1)', background: 'transparent' }}>Tidak</Tag>
                        )}
                      </div>
                    );
                  })}
                </Space>
              </div>
            </Col>
          </Row>
        </Card>
      )}

      {/* ─── Upgrade Options ─── */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Title level={4} style={{ margin: 0 }}>
              <ArrowUpOutlined style={{ color: '#FF4F18', marginRight: 8 }} />
              Upgrade / Downgrade Paket
            </Title>
            <Text type="secondary" style={{ fontSize: 13 }}>
              Sisa nilai paket lama dikreditkan secara otomatis (prorate)
            </Text>
          </div>

          {/* Monthly / Yearly Toggle */}
          <Radio.Group
            value={billingCycle}
            onChange={(e) => setBillingCycle(e.target.value)}
            buttonStyle="solid"
          >
            <Radio.Button value="monthly">Bulanan</Radio.Button>
            <Radio.Button value="yearly">
              Tahunan <Tag color="green" style={{ marginLeft: 4, fontSize: 10 }}>Hemat ~16%</Tag>
            </Radio.Button>
          </Radio.Group>
        </div>

        {/* Credit info banner */}
        {upgradeOpts?.credit_applied > 0 && (
          <Alert
            type="info"
            showIcon
            icon={<InfoCircleOutlined />}
            message={
              <span>
                Kredit sisa paket lama sebesar{' '}
                <strong style={{ color: '#1677ff' }}>{fmt(upgradeOpts.credit_applied)}</strong>{' '}
                akan dipotong otomatis dari harga paket baru.
              </span>
            }
            style={{ marginTop: 16, borderRadius: 12 }}
          />
        )}
      </div>

      {upgradeLoading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin size="large" />
        </div>
      ) : !upgradeOpts?.upgrade_options?.length ? (
        <Card style={{ textAlign: 'center', borderRadius: 16 }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <Text type="secondary">
                {has_subscription && plan?.slug === 'enterprise'
                  ? 'Anda sudah menggunakan paket tertinggi. Terima kasih!'
                  : 'Tidak ada opsi upgrade tersedia saat ini.'}
              </Text>
            }
          />
        </Card>
      ) : (
        <Row gutter={[24, 24]}>
          {upgradeOpts.upgrade_options.map((opt, i) => {
            const price     = billingCycle === 'yearly' ? opt.price_yearly    : opt.price_monthly;
            const prorate   = billingCycle === 'yearly' ? opt.prorate_yearly  : opt.prorate_monthly;
            const isPopular = opt.slug === 'premium';

            return (
              <Col key={opt.id} xs={24} sm={12} lg={8}>
                <Card
                  hoverable
                  style={{
                    borderRadius: 20,
                    border: isPopular ? '2px solid #FF4F18' : '1px solid #E2E8F0',
                    boxShadow: isPopular ? '0 8px 32px rgba(255,79,24,0.12)' : '0 2px 12px rgba(0,0,0,0.04)',
                    height: '100%',
                    position: 'relative',
                  }}
                  bodyStyle={{ padding: '28px 24px', display: 'flex', flexDirection: 'column', height: '100%' }}
                >
                  {isPopular && (
                    <div style={{
                      position: 'absolute', top: -1, right: 20,
                      background: '#FF4F18', color: '#fff',
                      borderRadius: '0 0 8px 8px', padding: '4px 14px',
                      fontSize: 11, fontWeight: 800, textTransform: 'uppercase',
                    }}>
                      Terpopuler
                    </div>
                  )}

                  <div style={{ flex: 1 }}>
                    <div style={{ marginBottom: 12 }}>
                      <Text style={{ fontSize: 11, color: isPopular ? '#FF4F18' : '#94A3B8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        {opt.slug === 'starter' ? 'Trial' : opt.slug === 'premium' ? 'Rekomendasi' : 'Unlimited'}
                      </Text>
                    </div>
                    <Title level={4} style={{ margin: '0 0 8px' }}>{opt.name}</Title>
                    <Paragraph type="secondary" style={{ fontSize: 12, minHeight: 36, marginBottom: 20 }}>
                      {opt.description}
                    </Paragraph>

                    {/* Price block */}
                    <div style={{
                      background: '#F8FAFC', borderRadius: 12, padding: '16px 18px', marginBottom: 20,
                    }}>
                      <div style={{ marginBottom: 8 }}>
                        <Text type="secondary" style={{ fontSize: 12 }}>Harga normal</Text>
                        <div style={{ color: '#94A3B8', textDecoration: 'line-through', fontSize: 16 }}>
                          {fmt(price)}
                        </div>
                      </div>
                      {upgradeOpts.credit_applied > 0 && (
                        <div style={{ marginBottom: 8 }}>
                          <Text type="secondary" style={{ fontSize: 12 }}>Kredit paket lama</Text>
                          <div style={{ color: '#22c55e', fontWeight: 700, fontSize: 14 }}>
                            - {fmt(upgradeOpts.credit_applied)}
                          </div>
                        </div>
                      )}
                      <Divider style={{ margin: '8px 0' }} />
                      <div>
                        <Text type="secondary" style={{ fontSize: 12 }}>Yang harus dibayar</Text>
                        <div style={{
                          fontSize: 26, fontWeight: 900,
                          color: isPopular ? '#FF4F18' : '#0F172A',
                        }}>
                          {prorate === 0 ? 'GRATIS' : fmt(prorate)}
                        </div>
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          per {billingCycle === 'yearly' ? '365 hari' : '30 hari'}
                        </Text>
                      </div>
                    </div>

                    {/* Features */}
                    <div style={{ marginBottom: 20 }}>
                      <div className="page-toolbar">
                        <Text style={{ fontSize: 13 }}><ShopOutlined style={{ marginRight: 4 }} /> Outlet</Text>
                        <Text strong style={{ fontSize: 13 }}>{limitLabel(opt.max_branches, '')}</Text>
                      </div>
                      <div className="page-toolbar">
                        <Text style={{ fontSize: 13 }}><TeamOutlined style={{ marginRight: 4 }} /> Karyawan</Text>
                        <Text strong style={{ fontSize: 13 }}>{limitLabel(opt.max_users, '')}</Text>
                      </div>
                      <div className="page-toolbar">
                        <Text style={{ fontSize: 13 }}><ShoppingOutlined style={{ marginRight: 4 }} /> Produk</Text>
                        <Text strong style={{ fontSize: 13 }}>{limitLabel(opt.max_products, '')}</Text>
                      </div>
                      <div className="page-toolbar">
                        <Text style={{ fontSize: 13 }}><CreditCardOutlined style={{ marginRight: 4 }} /> Limit Transaksi</Text>
                        <Text strong style={{ fontSize: 13 }}>
                          {opt.max_transactions_monthly === 0 ? 'Tak Terbatas' : `${Number(opt.max_transactions_monthly).toLocaleString('id-ID')} / bln`}
                        </Text>
                      </div>
                      <div className="page-toolbar">
                        <Text style={{ fontSize: 13 }}><CalendarOutlined style={{ marginRight: 4 }} /> Riwayat Laporan</Text>
                        <Text strong style={{ fontSize: 13 }}>
                          {opt.max_report_history_days === 0 ? 'Selamanya' : `${opt.max_report_history_days} hari`}
                        </Text>
                      </div>
                      <div className="page-toolbar">
                        <Text style={{ fontSize: 13 }}><ClockCircleOutlined style={{ marginRight: 4 }} /> Limit WhatsApp</Text>
                        <Text strong style={{ fontSize: 13 }}>
                          {opt.max_wa_daily_limit === 0 ? 'Tak Terbatas' : `${opt.max_wa_daily_limit} / hari`}
                        </Text>
                      </div>
                      <div className="page-toolbar">
                        <Text style={{ fontSize: 13 }}><WarningOutlined style={{ marginRight: 4 }} /> Watermark WA</Text>
                        <Text strong style={{ fontSize: 13 }}>{opt.has_wa_watermark ? 'Ya (Ada)' : 'Tidak (Bersih)'}</Text>
                      </div>
                      {(opt.features || []).map((f) => (
                        <div key={f} style={{ display: 'flex', gap: 8, fontSize: 12, color: '#475569', marginBottom: 6 }}>
                          <CheckCircleOutlined style={{ color: '#22c55e', marginTop: 2 }} />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button
                    type={isPopular ? 'primary' : 'default'}
                    size="large"
                    block
                    icon={<ThunderboltOutlined />}
                    style={isPopular ? {
                      background: '#FF4F18', borderColor: '#FF4F18',
                      fontWeight: 700, borderRadius: 12,
                    } : { fontWeight: 700, borderRadius: 12 }}
                    onClick={() => openPayModal(opt)}
                  >
                    {plan && opt.slug === plan.slug
                      ? (subscription?.is_expired ? `Aktifkan Kembali ${opt.name}` : `Perpanjang ${opt.name}`)
                      : (has_subscription
                          ? (opt.type === 'downgrade' ? `Downgrade ke ${opt.name}` : `Upgrade ke ${opt.name}`)
                          : `Aktifkan ${opt.name}`)}
                  </Button>
                </Card>
              </Col>
            );
          })}
        </Row>
      )}

      {/* ─── Payment Method Modal ─── */}
      <Modal
        open={payModalOpen}
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CreditCardOutlined style={{ color: '#FF4F18' }} />
            <span>Pilih Metode Pembayaran</span>
          </div>
        }
        onCancel={() => setPayModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setPayModalOpen(false)}>
            Batal
          </Button>,
          <Button
            key="pay"
            type="primary"
            loading={paying}
            disabled={!selectedChannel}
            onClick={confirmUpgrade}
            style={{ background: '#FF4F18', borderColor: '#FF4F18' }}
            icon={<ThunderboltOutlined />}
          >
            Lanjutkan Pembayaran
          </Button>,
        ]}
        width={480}
      >
        {selectedPlan && (
          <Alert
            type="info"
            style={{ marginBottom: 20, borderRadius: 10 }}
            message={
              <div>
                <strong>{selectedPlan.type === 'downgrade' ? 'Downgrade' : 'Upgrade'} ke {selectedPlan.name}</strong>
                <div style={{ marginTop: 4 }}>
                  Total prorate:{' '}
                  <strong style={{ color: '#FF4F18', fontSize: 16 }}>
                    {fmt(Math.max(0, (billingCycle === 'yearly' ? selectedPlan.prorate_yearly : selectedPlan.prorate_monthly) - couponDiscount))}
                  </strong>
                  {upgradeOpts?.credit_applied > 0 && (
                    <div style={{ color: '#22c55e', fontSize: 12, marginTop: 2 }}>
                      ✓ Sudah dipotong kredit sisa paket lama {fmt(upgradeOpts.credit_applied)}
                    </div>
                  )}
                  {couponDiscount > 0 && (
                    <div style={{ color: '#16a34a', fontSize: 12, marginTop: 2 }}>
                      ✓ Sudah dipotong diskon kupon {fmt(couponDiscount)}
                    </div>
                  )}
                </div>
              </div>
            }
          />
        )}

        {selectedPlan && (billingCycle === 'yearly' ? selectedPlan.prorate_yearly : selectedPlan.prorate_monthly) > 0 && (
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#475569', marginBottom: 8 }}>Kupon Diskon (opsional)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                placeholder="Contoh: PROMO100"
                value={couponCode}
                onChange={e => setCouponCode(e.target.value.toUpperCase())}
                disabled={checkingCoupon}
                style={{
                  flex: 1,
                  padding: '8px 12px',
                  background: '#FFFFFF',
                  border: '1px solid #CBD5E1',
                  borderRadius: 8,
                  color: '#0F172A',
                  fontSize: 14,
                  textTransform: 'uppercase',
                  outline: 'none',
                }}
              />
              <button
                type="button"
                onClick={handleCheckCoupon}
                disabled={checkingCoupon}
                style={{
                  background: '#0F172A',
                  color: '#FFF',
                  border: 'none',
                  borderRadius: 8,
                  padding: '0 16px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: 13,
                  transition: 'all 0.2s',
                }}
              >
                {checkingCoupon ? 'Cek...' : 'Pakai'}
              </button>
            </div>
            {couponDetails && (
              <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8, padding: '8px 12px', marginTop: 10, color: '#16A34A', fontSize: 12, fontWeight: 600 }}>
                🎉 {couponDetails.message} <br />
                <span style={{ fontSize: 11, color: '#15803D', fontWeight: 500 }}>Potongan: Rp {Number(couponDetails.discount).toLocaleString('id-ID')}</span>
              </div>
            )}
          </div>
        )}

        {channelLoading ? (
          <div style={{ textAlign: 'center', padding: 24 }}>
            <Spin size="small" /> &nbsp;Memuat metode pembayaran...
          </div>
        ) : (
          <Radio.Group
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value)}
            style={{ width: '100%' }}
          >
            <Row gutter={[12, 12]}>
              {channels.map((ch) => (
                <Col key={ch.code} span={12}>
                  <Radio.Button
                    value={ch.code}
                    style={{
                      width: '100%',
                      height: 'auto',
                      padding: '10px 12px',
                      borderRadius: 10,
                      textAlign: 'center',
                      lineHeight: '1.3',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      whiteSpace: 'normal',
                    }}
                  >
                    {(ch.image || ch.icon_url) && (
                      <img src={ch.image || ch.icon_url} alt={ch.name} style={{ height: 20, objectFit: 'contain' }} />
                    )}
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{ch.name}</span>
                  </Radio.Button>
                </Col>
              ))}
            </Row>
          </Radio.Group>
        )}
      </Modal>
    </div>
  );
}
