import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Table, Button, Input, Space, Tag, Modal, Form, InputNumber, Switch, message, Card, Upload, Image, Typography, Divider, Select, Row, Col, Badge, Popover, Tooltip, Alert, AutoComplete, DatePicker } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined, UploadOutlined, MinusCircleOutlined, FilterOutlined, WarningOutlined, LoadingOutlined, BarcodeOutlined, CalendarOutlined } from '@ant-design/icons';
import axios from 'axios';
import { getStorageURL, useAuthStore } from '../../store/authStore';
import dayjs from 'dayjs';

const { Text } = Typography;

// Helper to get abbreviation from product name (sama seperti di PosCashier)
const getProductAbbreviation = (name) => {
  if (!name) return '??';
  const cleanName = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const words = cleanName.split(/\s+/).filter(w => w.length > 0);
  if (words.length === 0) return '??';
  if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
  return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
};

// Helper to get dynamic pastel background & text color based on hash of product name
const getProductPlaceholderColors = (name) => {
  if (!name) return { bg: '#f1f5f9', text: '#64748b' };
  const presets = [
    { bg: '#eff6ff', text: '#1e40af' },
    { bg: '#ecfdf5', text: '#065f46' },
    { bg: '#fef2f2', text: '#991b1b' },
    { bg: '#fffbeb', text: '#92400e' },
    { bg: '#faf5ff', text: '#6b21a8' },
    { bg: '#f5f3ff', text: '#5b21b6' },
    { bg: '#ecfeff', text: '#155e75' },
    { bg: '#f0fdf4', text: '#166534' },
    { bg: '#fdf2f8', text: '#9d174d' },
    { bg: '#fff1f2', text: '#9f1239' },
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % presets.length;
  return presets[index];
};

export default function ProductList() {
  const { activePlan } = useAuthStore();
  const [products, setProducts] = useState([]);
  const [licensePlan, setLicensePlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form] = Form.useForm();
  const [fileList, setFileList] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);

  const [filters, setFilters] = useState({
    supplier_id: undefined,
    branch_id: undefined,
    category_id: undefined,
    is_active: undefined,
  });
  const [showFilter, setShowFilter] = useState(false);

  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [confirmCode, setConfirmCode] = useState('');
  const [userInputCode, setUserInputCode] = useState('');
  const [deletingBulk, setDeletingBulk] = useState(false);

  // SKU duplicate check
  const [skuCheckResult, setSkuCheckResult] = useState(null);
  const [skuChecking, setSkuChecking] = useState(false);
  const skuDebounceRef = useRef(null);

  // Global suggestions auto-fill
  const [nameSuggestions, setNameSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const nameDebounceRef = useRef(null);
  const [allProductsList, setAllProductsList] = useState([]);

  const handleNameSearch = (value) => {
    if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);
    if (!value || value.trim().length < 2) {
      setNameSuggestions([]);
      return;
    }
    nameDebounceRef.current = setTimeout(async () => {
      setSuggestionsLoading(true);
      try {
        const { data } = await axios.get('/admin/products/global-suggestions', {
          params: { search: value.trim() }
        });
        setNameSuggestions(data || []);
      } catch (err) {
        console.error('Error fetching global suggestions', err);
        setNameSuggestions([]);
      } finally {
        setSuggestionsLoading(false);
      }
    }, 300);
  };

  const handleSelectSuggestion = (value, option) => {
    const p = option.product;
    if (!p) return;

    let matchedCatId = undefined;
    if (p.category && p.category.name) {
      const match = categories.find(c => c.name.toLowerCase() === p.category.name.toLowerCase());
      if (match) matchedCatId = match.id;
    }

    let matchedUnitId = undefined;
    if (p.unit && p.unit.name) {
      const match = units.find(u => u.name.toLowerCase() === p.unit.name.toLowerCase());
      if (match) matchedUnitId = match.id;
    }

    form.setFieldsValue({
      sku: p.sku || undefined,
      base_price: p.base_price ? parseFloat(p.base_price) : undefined,
      sell_price: p.sell_price ? parseFloat(p.sell_price) : undefined,
      wholesale_price: p.wholesale_price ? parseFloat(p.wholesale_price) : undefined,
      wholesale_min_qty: p.wholesale_min_qty ? parseInt(p.wholesale_min_qty, 10) : undefined,
      category_id: matchedCatId,
      unit_id: matchedUnitId,
      description: p.description || undefined,
      barcode: p.barcode || undefined,
    });

    if (p.sku) {
      checkSkuDuplicate(p.sku, editingItem?.id);
    }
  };

  const fetchProducts = async (page = 1, search = '', currentFilters = filters) => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/products', {
        params: { 
          page, 
          search, 
          with_stock: 1,
          supplier_id: currentFilters.supplier_id,
          branch_id: currentFilters.branch_id,
          category_id: currentFilters.category_id,
          is_active: currentFilters.is_active
        }
      });
      setProducts(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch (error) {
      message.error('Gagal memuat data produk');
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [suppRes, branchRes, catRes, unitRes] = await Promise.allSettled([
        axios.get('/admin/suppliers/all'),
        axios.get('/admin/branches/all'),
        axios.get('/admin/categories/all'),
        axios.get('/admin/units/all'),
      ]);
      if (suppRes.status === 'fulfilled') setSuppliers(suppRes.value.data || []);
      if (branchRes.status === 'fulfilled') setBranches(branchRes.value.data || []);
      if (catRes.status === 'fulfilled') setCategories(catRes.value.data || []);
      if (unitRes.status === 'fulfilled') setUnits(unitRes.value.data || []);
      try {
        const licRes = await axios.get('/admin/license/check');
        setLicensePlan(licRes.data?.plan || null);
      } catch (err) {
        console.warn('Gagal memuat lisensi untuk bundling:', err);
      }
    } catch (error) {
      console.error('Failed to load options', error);
    }
  };

  const addCategoryItem = async (e) => {
    if (e) e.preventDefault();
    if (!newCategoryName || !newCategoryName.trim()) {
      message.warning('Masukkan nama kategori terlebih dahulu');
      return;
    }
    setAddingCategory(true);
    try {
      const { data } = await axios.post('/admin/categories', {
        name: newCategoryName.trim(),
        is_active: true
      });
      message.success('Kategori berhasil ditambahkan');
      setNewCategoryName('');
      
      // Reload categories list
      const catRes = await axios.get('/admin/categories/all');
      setCategories(catRes.data || []);
      
      // Auto-select the newly created category in the form
      if (data?.category?.id) {
        form.setFieldsValue({ category_id: data.category.id });
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menambahkan kategori');
    } finally {
      setAddingCategory(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchOptions();
  }, []);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchProducts(1, value, filters);
  };

  const checkSkuDuplicate = useCallback((sku, excludeId) => {
    if (skuDebounceRef.current) clearTimeout(skuDebounceRef.current);
    if (!sku || !sku.trim()) { setSkuCheckResult(null); return; }
    skuDebounceRef.current = setTimeout(async () => {
      setSkuChecking(true);
      try {
        const params = { sku: sku.trim() };
        if (excludeId) params.exclude_id = excludeId;
        const { data } = await axios.get('/admin/products/check-sku', { params });
        setSkuCheckResult(data);
      } catch { setSkuCheckResult(null); }
      finally { setSkuChecking(false); }
    }, 400);
  }, []);

  const handleFilterChange = (key, value) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    fetchProducts(1, searchText, newFilters);
  };

  const resetFilters = () => {
    const defaultFilters = { supplier_id: undefined, branch_id: undefined, category_id: undefined, is_active: undefined };
    setFilters(defaultFilters);
    fetchProducts(1, searchText, defaultFilters);
  };

  const fetchAllProductsForBundle = async () => {
    try {
      const { data } = await axios.get('/admin/products', { params: { per_page: 1000 } });
      setAllProductsList(data.data || []);
    } catch (err) {
      console.error('Failed to fetch products for bundling:', err);
    }
  };

  const handleOpenModal = async (record = null) => {
    setFileList([]);
    setSkuCheckResult(null);
    setSkuChecking(false);
    setNameSuggestions([]);
    setSuggestionsLoading(false);
    if (skuDebounceRef.current) clearTimeout(skuDebounceRef.current);
    
    // Fetch all products for bundling dropdown
    fetchAllProductsForBundle();

    if (record) {
      setEditingItem(record);
      try {
        const { data } = await axios.get(`/admin/products/${record.id}`);
        const fullProduct = data;
        const stockBranchId = fullProduct.stocks?.[0]?.branch_id ?? undefined;
        
        const mappedBundleItems = (fullProduct.bundle_components || []).map(comp => ({
          child_product_id: comp.child_product_id,
          child_variant_id: comp.child_variant_id,
          quantity: parseFloat(comp.quantity),
        }));

        form.setFieldsValue({
          ...fullProduct,
          branch_id: stockBranchId,
          is_active: fullProduct.is_active ? true : false,
          is_bundle: fullProduct.is_bundle ? true : false,
          track_stock: fullProduct.track_stock ? true : false,
          expiry_date: fullProduct.expiry_date ? dayjs(fullProduct.expiry_date).format('YYYY-MM-DD') : null,
          image: fullProduct.image ? [{
            uid: '-1',
            name: 'image.jpg',
            status: 'done',
            url: getStorageURL(fullProduct.image),
          }] : [],
          variants: fullProduct.variants || [],
          bundle_items: mappedBundleItems,
        });

        if (fullProduct.sku) setSkuCheckResult({ available: true });
      } catch (err) {
        message.error('Gagal memuat detail produk.');
      }
    } else {
      setEditingItem(null);
      form.resetFields();
      form.setFieldsValue({
        is_active: true,
        is_bundle: false,
        track_stock: true,
        image: [],
        variants: [],
        bundle_items: []
      });
    }
    setIsModalOpen(true);
  };

  const normFile = (e) => {
    if (Array.isArray(e)) {
      return e;
    }
    return e?.fileList;
  };

  const handleSave = async (values) => {
    if (skuCheckResult && !skuCheckResult.available) {
      message.error(`SKU "${values.sku}" sudah digunakan oleh produk: ${skuCheckResult.product?.name}`);
      return;
    }
    try {
      const formData = new FormData();
      
      // Append text fields
      Object.keys(values).forEach(key => {
        if (values[key] !== undefined && values[key] !== null && key !== 'image' && key !== 'variants' && key !== 'expiry_date' && key !== 'bundle_items') {
          if (typeof values[key] === 'boolean') {
            formData.append(key, values[key] ? 1 : 0);
          } else {
            formData.append(key, values[key]);
          }
        }
      });

      // Handle expiry_date (string/dayjs object → YYYY-MM-DD string)
      if (values.expiry_date) {
        const dateStr = typeof values.expiry_date === 'string'
          ? values.expiry_date
          : dayjs(values.expiry_date).format('YYYY-MM-DD');
        formData.append('expiry_date', dateStr);
      }

      // Handle Bundle items array
      if (values.is_bundle && values.bundle_items && values.bundle_items.length > 0) {
        values.bundle_items.forEach((item, index) => {
          if (item && item.child_product_id) {
            formData.append(`bundle_items[${index}][child_product_id]`, item.child_product_id);
            if (item.child_variant_id) {
              formData.append(`bundle_items[${index}][child_variant_id]`, item.child_variant_id);
            }
            formData.append(`bundle_items[${index}][quantity]`, item.quantity || 1);
          }
        });
      }

      // Handle Variants array
      if (values.variants && values.variants.length > 0) {
        values.variants.forEach((variant, index) => {
          if (variant && variant.name && variant.value) {
            if (variant.id) {
              formData.append(`variants[${index}][id]`, variant.id);
            }
            formData.append(`variants[${index}][name]`, variant.name);
            formData.append(`variants[${index}][value]`, variant.value);
            if (variant.base_price != null) {
              formData.append(`variants[${index}][base_price]`, variant.base_price);
            }
            if (variant.sell_price != null) {
              formData.append(`variants[${index}][sell_price]`, variant.sell_price);
            }
            if (variant.additional_price != null) {
              formData.append(`variants[${index}][additional_price]`, variant.additional_price);
            }
            if (variant.barcode) {
              formData.append(`variants[${index}][barcode]`, variant.barcode);
            }
            // Kirim track_stock dan initial_stock untuk stok per varian
            formData.append(`variants[${index}][track_stock]`, variant.track_stock ? 1 : 0);
            if (variant.track_stock && variant.initial_stock != null && variant.initial_stock >= 0) {
              formData.append(`variants[${index}][initial_stock]`, variant.initial_stock);
            }
          }
        });
      }

      // Append file if exist
      if (values.image && values.image.length > 0 && values.image[0].originFileObj) {
        formData.append('image', values.image[0].originFileObj);
      }

      if (editingItem) {
        formData.append('_method', 'PUT'); 
        await axios.post(`/admin/products/${editingItem.id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        message.success('Produk berhasil diperbarui');
      } else {
        await axios.post('/admin/products', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        message.success('Produk berhasil ditambahkan');
      }
      setIsModalOpen(false);
      fetchProducts(currentPage, searchText, filters);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan produk');
    }
  };

  const handleDelete = (id) => {
    Modal.confirm({
      title: 'Hapus Produk?',
      content: 'Data produk ini akan dihapus secara permanen.',
      okText: 'Hapus',
      okType: 'danger',
      cancelText: 'Batal',
      onOk: async () => {
        try {
          await axios.delete(`/admin/products/${id}`);
          message.success('Produk dihapus');
          fetchProducts(currentPage, searchText, filters);
        } catch (error) {
          message.error('Gagal menghapus produk');
        }
      }
    });
  };

  const generateConfirmCode = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  const handleBulkDelete = () => {
    const code = generateConfirmCode();
    setConfirmCode(code);
    setUserInputCode('');
    setIsConfirmModalOpen(true);
  };

  const executeBulkDelete = async () => {
    setDeletingBulk(true);
    try {
      await axios.post('/admin/products/bulk-delete', { ids: selectedRowKeys });
      message.success(`${selectedRowKeys.length} produk terpilih berhasil dihapus`);
      setSelectedRowKeys([]);
      setIsConfirmModalOpen(false);
      fetchProducts(currentPage, searchText, filters);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menghapus produk terpilih');
    } finally {
      setDeletingBulk(false);
    }
  };

  const columns = [
    {
      title: 'Gambar',
      dataIndex: 'image',
      key: 'image',
      render: (img, record) => img ? (
        <Image 
          src={getStorageURL(img)} 
          width={45} 
          height={45} 
          style={{ objectFit: 'cover', borderRadius: 6, border: '1px solid #f0f0f0' }} 
        />
      ) : (() => {
        const colors = getProductPlaceholderColors(record.name);
        return (
          <div style={{
            width: 45,
            height: 45,
            borderRadius: 6,
            backgroundColor: colors.bg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: colors.text,
            fontSize: 13,
            fontWeight: 900,
            letterSpacing: 1,
            userSelect: 'none',
            border: `1px solid ${colors.bg}`,
          }}>
            {getProductAbbreviation(record.name)}
          </div>
        );
      })()
    },
    {
      title: 'SKU',
      dataIndex: 'sku',
      key: 'sku',
      render: (text, record) => <strong>{record.sku || '-'}</strong>
    },
    {
      title: 'Nama Produk',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Kategori',
      dataIndex: 'category',
      key: 'category',
      render: (cat) => cat ? <Tag color={cat.color || 'blue'}>{cat.name}</Tag> : '-'
    },
    {
      title: 'Satuan',
      dataIndex: 'unit',
      key: 'unit',
      render: (unit) => unit ? <Tag color="geekblue">{unit.abbreviation}</Tag> : <Tag color="default">Pcs</Tag>
    },
    {
      title: 'Harga Jual',
      dataIndex: 'sell_price',
      key: 'sell_price',
      render: (val) => `Rp ${Number(val).toLocaleString('id-ID')}`
    },

    {
      title: 'Stok',
      key: 'stock',
      render: (_, record) => {
        if (record.is_bundle) return <Tag color="purple">Paket Bundling</Tag>;
        if (!record.track_stock) return <Tag color="default">Non-Fisik</Tag>;

        // Total stok = jumlah semua baris (semua varian)
        const totalStock = (record.stocks || []).reduce((sum, s) => sum + Number(s.quantity || 0), 0);
        const hasVariants = record.variants?.length > 0;

        // Cocokkan setiap varian dengan stok-nya
        const variantRows = hasVariants
          ? record.variants.map(v => {
              const stockRow = (record.stocks || []).find(s => s.variant_id === v.id);
              const qty = stockRow ? Number(stockRow.quantity) : 0;
              return { label: `${v.name} ${v.value}`.trim(), qty, price: v.price };
            })
          : [];

        const popoverContent = hasVariants ? (
          <div style={{ minWidth: 200 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #f0f0f0' }}>
                  <th style={{ textAlign: 'left', padding: '4px 8px', color: '#888', fontWeight: 500 }}>Varian</th>
                  <th style={{ textAlign: 'right', padding: '4px 8px', color: '#888', fontWeight: 500 }}>Stok</th>
                  {variantRows.some(v => v.price) && (
                    <th style={{ textAlign: 'right', padding: '4px 8px', color: '#888', fontWeight: 500 }}>Harga</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {variantRows.map((v, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #fafafa' }}>
                    <td style={{ padding: '5px 8px', fontWeight: 500 }}>{v.label}</td>
                    <td style={{ padding: '5px 8px', textAlign: 'right' }}>
                      <Tag color={v.qty > 0 ? 'green' : 'red'} style={{ margin: 0 }}>{v.qty.toLocaleString('id-ID')}</Tag>
                    </td>
                    {variantRows.some(vr => vr.price) && (
                      <td style={{ padding: '5px 8px', textAlign: 'right', color: '#52c41a', fontWeight: 600 }}>
                        {v.price ? `Rp ${Number(v.price).toLocaleString('id-ID')}` : '-'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: '2px solid #f0f0f0' }}>
                  <td style={{ padding: '5px 8px', fontWeight: 600 }}>Total</td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', fontWeight: 700 }}>
                    <Tag color={totalStock > 0 ? 'blue' : 'red'} style={{ margin: 0 }}>{totalStock.toLocaleString('id-ID')}</Tag>
                  </td>
                  {variantRows.some(v => v.price) && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        ) : null;

        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Tag color={totalStock > 0 ? 'green' : 'red'}>{totalStock.toLocaleString('id-ID')}</Tag>
            {hasVariants && (
              <Popover
                content={popoverContent}
                title={<span style={{ fontSize: 13 }}>📦 Detail Varian</span>}
                trigger={['hover', 'click']}
                placement="right"
              >
                <Tag
                  color="blue"
                  style={{ marginLeft: 2, fontSize: 10, cursor: 'pointer' }}
                >
                  {record.variants.length} varian ▾
                </Tag>
              </Popover>
            )}
          </span>
        );
      }
    },
    {
      title: 'Kadaluarsa',
      dataIndex: 'expiry_date',
      key: 'expiry_date',
      render: (val) => {
        if (!val) return <Tag color="default">-</Tag>;
        const today = dayjs();
        const expiry = dayjs(val);
        const daysLeft = expiry.diff(today, 'day');
        if (daysLeft < 0) return <Tag color="red" icon={<WarningOutlined />}>Kadaluarsa</Tag>;
        if (daysLeft <= 30) return <Tag color="orange" icon={<WarningOutlined />}>{expiry.format('DD/MM/YYYY')} ({daysLeft}h)</Tag>;
        return <Tag color="green" icon={<CalendarOutlined />}>{expiry.format('DD/MM/YYYY')}</Tag>;
      }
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
          <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} />
          <Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record.id)} />
        </Space>
      ),
    },
  ];

  return (
    <Card bordered={false} title="Manajemen Produk">
      {/* Expiry Alerts Banner */}
      {(() => {
        const today = dayjs();
        const expiredList = products.filter(p => p.expiry_date && dayjs(p.expiry_date).isBefore(today, 'day'));
        const nearExpiry = products.filter(p => {
          if (!p.expiry_date) return false;
          const d = dayjs(p.expiry_date).diff(today, 'day');
          return d >= 0 && d <= 30;
        });
        return (
          <>
            {expiredList.length > 0 && (
              <Alert
                type="error"
                showIcon
                icon={<WarningOutlined />}
                style={{ marginBottom: 12, borderRadius: 8 }}
                message={<strong>⚠️ {expiredList.length} produk telah kadaluarsa!</strong>}
                description={expiredList.map(p => p.name).join(', ')}
              />
            )}
            {nearExpiry.length > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 12, borderRadius: 8 }}
                message={<strong>🕐 {nearExpiry.length} produk akan kadaluarsa dalam 30 hari</strong>}
                description={nearExpiry.map(p => `${p.name} (${dayjs(p.expiry_date).diff(today, 'day')} hari lagi)`).join(', ')}
              />
            )}
          </>
        );
      })()}
      <div className="page-toolbar">
        <div className="page-toolbar-left">
          <Input.Search 
            placeholder="Cari nama atau SKU..." 
            allowClear 
            onSearch={handleSearch} 
            style={{ width: '100%', maxWidth: 320 }} 
            enterButton={<SearchOutlined />}
          />
          <Badge dot={Object.values(filters).some(val => val !== undefined)}>
            <Button icon={<FilterOutlined />} onClick={() => setShowFilter(!showFilter)}>
              Filter
            </Button>
          </Badge>
        </div>
        <div className="page-toolbar-right">
          {selectedRowKeys.length > 0 && (
            <Button
              type="primary"
              danger
              icon={<DeleteOutlined />}
              onClick={handleBulkDelete}
              style={{ marginRight: 8 }}
            >
              Hapus Terpilih ({selectedRowKeys.length})
            </Button>
          )}
          <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>
            Tambah Produk
          </Button>
        </div>
      </div>

      {showFilter && (
        <Card size="small" style={{ marginBottom: 16, background: '#fafafa' }}>
          <Row gutter={[12, 10]}>
            <Col xs={24} sm={12} md={6}>
              <div style={{ marginBottom: 4, fontSize: 12, color: '#888' }}>Pemasok / UMKM</div>
              <Select 
                style={{ width: '100%' }} 
                placeholder="Semua Pemasok" 
                allowClear 
                value={filters.supplier_id}
                onChange={(val) => handleFilterChange('supplier_id', val)}
              >
                {suppliers.map(s => <Select.Option key={s.id} value={s.id}>{s.name}</Select.Option>)}
              </Select>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <div style={{ marginBottom: 4, fontSize: 12, color: '#888' }}>Outlet / Cabang</div>
              <Select 
                style={{ width: '100%' }} 
                placeholder="Semua Cabang" 
                allowClear 
                value={filters.branch_id}
                onChange={(val) => handleFilterChange('branch_id', val)}
              >
                {branches.map(b => <Select.Option key={b.id} value={b.id}>{b.name}</Select.Option>)}
              </Select>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <div style={{ marginBottom: 4, fontSize: 12, color: '#888' }}>Kategori</div>
              <Select 
                style={{ width: '100%' }} 
                placeholder="Semua Kategori" 
                allowClear 
                value={filters.category_id}
                onChange={(val) => handleFilterChange('category_id', val)}
              >
                {categories.map(c => <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>)}
              </Select>
            </Col>
            <Col xs={24} sm={12} md={4}>
              <div style={{ marginBottom: 4, fontSize: 12, color: '#888' }}>Status Aktif</div>
              <Select 
                style={{ width: '100%' }} 
                placeholder="Semua Status" 
                allowClear 
                value={filters.is_active}
                onChange={(val) => handleFilterChange('is_active', val)}
              >
                <Select.Option value={true}>Aktif</Select.Option>
                <Select.Option value={false}>Nonaktif</Select.Option>
              </Select>
            </Col>
            <Col xs={24} sm={24} md={2} style={{ display: 'flex', alignItems: 'flex-end' }}>
              <Button block onClick={resetFilters} disabled={!Object.values(filters).some(val => val !== undefined)}>
                Reset
              </Button>
            </Col>
          </Row>
        </Card>
      )}

      <div className="table-scroll-x">
        <Table 
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys)
          }}
          columns={columns} 
          dataSource={products} 
          rowKey="id" 
          loading={loading}
          scroll={{ x: 700 }}
          pagination={{
            current: currentPage,
            total: total,
            pageSize: 15,
            showSizeChanger: false,
            onChange: (page) => fetchProducts(page, searchText, filters),
          }}
        />
      </div>

      <Modal
        title={editingItem ? "Edit Produk" : "Tambah Produk Baru"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        width={window.innerWidth < 600 ? '100%' : window.innerWidth < 900 ? '95vw' : 860}
        style={{ top: window.innerWidth < 600 ? 0 : 20 }}
        styles={{ body: { maxHeight: '75vh', overflowY: 'auto' } }}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Alert
            message="Keterangan: Kolom dengan tanda bintang (*) wajib diisi."
            type="info"
            showIcon
            style={{ marginBottom: 20, borderRadius: 8 }}
          />
          
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="image" label="Gambar Produk (Opsional)" valuePropName="fileList" getValueFromEvent={normFile}>
                <Upload 
                  name="image" 
                  listType="picture" 
                  maxCount={1} 
                  beforeUpload={() => false}
                  accept="image/png, image/jpeg, image/jpg, image/webp"
                >
                  <Button icon={<UploadOutlined />}>Pilih Gambar</Button>
                </Upload>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="name" label="Nama Produk *" rules={[{ required: true, message: 'Masukkan nama produk' }]}>
                <AutoComplete
                  options={nameSuggestions.map(p => ({
                    value: p.name,
                    label: (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <span style={{ fontWeight: 500 }}>{p.name}</span>
                          {p.sku && <span style={{ color: '#888', fontSize: 11, marginLeft: 8 }}>({p.sku})</span>}
                        </div>
                        {p.sell_price && <span style={{ color: '#52c41a', fontWeight: 600 }}>Rp {Number(p.sell_price).toLocaleString()}</span>}
                      </div>
                    ),
                    product: p
                  }))}
                  onSearch={handleNameSearch}
                  onSelect={handleSelectSuggestion}
                  notFoundContent={suggestionsLoading ? <LoadingOutlined /> : null}
                  allowClear
                >
                  <Input placeholder="Kopi Latte..." />
                </AutoComplete>
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="category_id" label="Kategori Produk">
                <Select
                  placeholder="Pilih Kategori"
                  allowClear
                  showSearch
                  optionFilterProp="children"
                  dropdownRender={(menu) => (
                    <>
                      {menu}
                      <Divider style={{ margin: '8px 0' }} />
                      <Space style={{ padding: '0 8px 4px', display: 'flex', width: '100%' }}>
                        <Input
                          placeholder="+ Kategori Baru"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          onKeyDown={(e) => e.stopPropagation()}
                          style={{ flex: 1 }}
                        />
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          onClick={addCategoryItem}
                          loading={addingCategory}
                          style={{ backgroundColor: '#FF4F18', borderColor: '#FF4F18' }}
                        >
                          Tambah
                        </Button>
                      </Space>
                    </>
                  )}
                >
                  {categories.map(c => <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="unit_id" label="Satuan" tooltip="Satuan jual produk, cth: Pcs, kg, Liter">
                <Select placeholder="Pilih Satuan" allowClear showSearch optionFilterProp="children">
                  {units.map(u => <Select.Option key={u.id} value={u.id}>{u.name} ({u.abbreviation})</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="supplier_id" label="Pemasok (UMKM) (Opsional)" tooltip="Kosongkan jika milik toko sendiri.">
                <Select placeholder="Pilih Pemasok" allowClear>
                  {suppliers.map(s => <Select.Option key={s.id} value={s.id}>{s.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="branch_id" label="Cabang Untuk Inisialisasi Stok" tooltip="Kosongkan untuk semua cabang.">
                <Select placeholder="Semua Outlet" allowClear>
                  {branches.map(b => <Select.Option key={b.id} value={b.id}>{b.name}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col xs={24}>
              <Form.Item
                name="sku"
                label="SKU Produk (Opsional)"
                validateStatus={skuCheckResult && !skuCheckResult.available ? 'error' : skuChecking ? 'validating' : ''}
                help={null}
              >
                <Input
                  placeholder="SKU-001 (atau scan via barcode scanner USB)"
                  prefix={skuChecking
                    ? <LoadingOutlined style={{ color: '#aaa' }} />
                    : <BarcodeOutlined style={{ color: '#aaa' }} />}
                  onChange={(e) => checkSkuDuplicate(e.target.value, editingItem?.id)}
                />
              </Form.Item>
              {skuCheckResult && !skuCheckResult.available && (
                <Alert
                  type="error"
                  showIcon
                  style={{ marginTop: -16, marginBottom: 16, borderRadius: 8, fontSize: 13 }}
                  message={
                    <span>
                      SKU sudah dipakai produk <strong>"{skuCheckResult.product?.name}"</strong>. Gunakan SKU lain.
                    </span>
                  }
                />
              )}
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24}>
              <Form.Item name="description" label="Deskripsi Produk (Opsional)">
                <Input.TextArea rows={3} placeholder="Masukkan deskripsi detail produk..." />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="base_price" label="Harga Beli (Modal) *" rules={[{ required: true, message: 'Harga beli wajib diisi' }]}>
                <InputNumber placeholder="8000" style={{ width: '100%' }} formatter={value => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={value => value.replace(/Rp\s?|(,*)/g, '')} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="sell_price" label="Harga Jual *" rules={[{ required: true, message: 'Harga jual wajib diisi' }]}>
                <InputNumber placeholder="15000" style={{ width: '100%' }} formatter={value => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={value => value.replace(/Rp\s?|(,*)/g, '')} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="wholesale_price" label="Harga Grosir (Opsional)" tooltip="Harga khusus untuk pembelian kuantitas grosir.">
                <InputNumber placeholder="13000" style={{ width: '100%' }} formatter={value => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={value => value.replace(/Rp\s?|(,*)/g, '')} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="wholesale_min_qty" label="Min. Pembelian Grosir (Pcs) (Opsional)" tooltip="Kuantitas minimal pembelian untuk mendapatkan harga grosir.">
                <InputNumber min={0} placeholder="12" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            shouldUpdate={(prev, cur) => prev.is_bundle !== cur.is_bundle}
            noStyle
          >
            {({ getFieldValue }) =>
              !getFieldValue('is_bundle') ? (
                <>
                  {!editingItem && (
                     <Row gutter={16}>
                       <Col span={12}>
                         <Form.Item name="initial_stock" label="Stok Awal Cabang" tooltip="Stok awal tidak bisa diubah setelah produk dibuat.">
                           <InputNumber style={{ width: '100%' }} min={0} />
                         </Form.Item>
                       </Col>
                     </Row>
                  )}

                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name="min_stock_alert" label="Batas Minimum Alerter" tooltip="Batas minimum stok untuk memicu peringatan.">
                        <InputNumber style={{ width: '100%' }} min={0} placeholder="5" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item name="expiry_date" label={<span><CalendarOutlined style={{ marginRight: 6, color: '#fa8c16' }} />Tanggal Kadaluarsa (Opsional)</span>} tooltip="Isi jika produk ini memiliki tanggal kadaluarsa.">
                        <Input type="date" style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                  </Row>
                </>
              ) : (
                <Row gutter={16}>
                  <Col xs={24} md={12}>
                    <Form.Item name="expiry_date" label={<span><CalendarOutlined style={{ marginRight: 6, color: '#fa8c16' }} />Tanggal Kadaluarsa (Opsional)</span>} tooltip="Isi jika produk ini memiliki tanggal kadaluarsa.">
                      <Input type="date" style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>
              )
            }
          </Form.Item>

          <Form.Item
            shouldUpdate={(prev, cur) => prev.is_bundle !== cur.is_bundle}
            noStyle
          >
            {({ getFieldValue }) => {
              const isBundle = getFieldValue('is_bundle');
              if (isBundle) {
                return (
                  <>
                    <Divider orientation="left">
                      Komponen Bundling / Paket <span style={{ fontSize: 12, color: '#888' }}>(Tentukan produk penyusun paket hemat ini)</span>
                    </Divider>
                    <Form.List name="bundle_items">
                      {(fields, { add, remove }) => (
                        <>
                          {fields.map(({ key, name, ...restField }) => (
                            <div key={key} style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '12px 16px', marginBottom: 10, background: '#fafafa' }}>
                              <Row gutter={10} align="middle">
                                <Col span={10}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'child_product_id']}
                                    label="Pilih Produk *"
                                    rules={[{ required: true, message: 'Produk wajib diisi' }]}
                                    style={{ marginBottom: 0 }}
                                  >
                                    <Select
                                      showSearch
                                      placeholder="Pilih produk..."
                                      optionFilterProp="children"
                                      filterOption={(input, option) =>
                                        (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                                      }
                                      options={allProductsList
                                        .filter(p => p.id !== editingItem?.id)
                                        .map(p => ({
                                          value: p.id,
                                          label: p.name,
                                        }))
                                      }
                                    />
                                  </Form.Item>
                                </Col>
                                <Col span={8}>
                                  <Form.Item
                                    noStyle
                                    shouldUpdate={(prev, cur) =>
                                      prev.bundle_items?.[name]?.child_product_id !== cur.bundle_items?.[name]?.child_product_id
                                    }
                                  >
                                    {({ getFieldValue: getInnerFieldValue }) => {
                                      const childProductId = getInnerFieldValue(['bundle_items', name, 'child_product_id']);
                                      const childProduct = allProductsList.find(p => p.id === childProductId);
                                      const hasVariants = childProduct?.variants && childProduct.variants.length > 0;
                                      
                                      if (hasVariants) {
                                        return (
                                          <Form.Item
                                            {...restField}
                                            name={[name, 'child_variant_id']}
                                            label="Pilih Varian (Jika Ada)"
                                            style={{ marginBottom: 0 }}
                                          >
                                            <Select
                                              placeholder="Pilih varian..."
                                              options={childProduct.variants.map(v => ({
                                                value: v.id,
                                                label: `${v.name} ${v.value}`,
                                              }))}
                                              allowClear
                                            />
                                          </Form.Item>
                                        );
                                      }
                                      return (
                                        <div style={{ display: 'none' }}>
                                          <Form.Item {...restField} name={[name, 'child_variant_id']} noStyle>
                                            <input type="hidden" />
                                          </Form.Item>
                                        </div>
                                      );
                                    }}
                                  </Form.Item>
                                </Col>
                                <Col span={4}>
                                  <Form.Item
                                    {...restField}
                                    name={[name, 'quantity']}
                                    label="Jumlah *"
                                    rules={[{ required: true, message: 'Jumlah wajib diisi' }]}
                                    style={{ marginBottom: 0 }}
                                  >
                                    <InputNumber min={0.01} style={{ width: '100%' }} placeholder="1" />
                                  </Form.Item>
                                </Col>
                                <Col span={2} style={{ textAlign: 'right', paddingTop: 28 }}>
                                  <MinusCircleOutlined onClick={() => remove(name)} style={{ color: '#ff4d4f', fontSize: 16, cursor: 'pointer' }} />
                                </Col>
                              </Row>
                            </div>
                          ))}
                          <Form.Item>
                            <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                              Tambah Produk Penyusun
                            </Button>
                          </Form.Item>
                        </>
                      )}
                    </Form.List>
                  </>
                );
              } else {
                return (
                  <>
                    <Divider orientation="left">Varian Produk <span style={{ fontSize: 12, color: '#888' }}>(Opsional — untuk produk dengan ukuran, warna, dll)</span></Divider>
                    
                    <Form.List name="variants">
                      {(fields, { add, remove }) => (
                        <>
                          {fields.map(({ key, name, ...restField }) => (
                            <div key={key} style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '12px 16px', marginBottom: 10, background: '#fafafa' }}>
                              {/* Simpan ID varian lama agar tidak hilang dan terhapus saat disubmit */}
                              <Form.Item {...restField} name={[name, 'id']} noStyle>
                                <input type="hidden" />
                              </Form.Item>
                              <Row gutter={10} align="middle">
                                <Col span={3}>
                                  <Form.Item {...restField} name={[name, 'name']} label="Nama Varian *" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                                    <Input placeholder="Cth: Ukuran" />
                                  </Form.Item>
                                </Col>
                                <Col span={3}>
                                  <Form.Item {...restField} name={[name, 'value']} label="Nilai Varian *" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                                    <Input placeholder="Cth: XL" />
                                  </Form.Item>
                                </Col>
                                <Col span={5}>
                                  <Form.Item {...restField} name={[name, 'base_price']} label="Modal Tambahan" style={{ marginBottom: 0 }}>
                                    <InputNumber placeholder="0" style={{ width: '100%' }} formatter={v => `Rp ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={v => v.replace(/Rp\s?|(,*)/g, '')} />
                                  </Form.Item>
                                </Col>
                                <Col span={5}>
                                  <Form.Item {...restField} name={[name, 'sell_price']} label="Jual Tambahan" style={{ marginBottom: 0 }}>
                                    <InputNumber placeholder="0" style={{ width: '100%' }} formatter={v => `Rp ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={v => v.replace(/Rp\s?|(,*)/g, '')} />
                                  </Form.Item>
                                </Col>
                                <Col span={3} style={{ textAlign: 'center' }}>
                                  <Form.Item {...restField} name={[name, 'track_stock']} label="Lacak Stok" valuePropName="checked" style={{ marginBottom: 0 }}>
                                    <Switch checkedChildren="Ya" unCheckedChildren="Tidak" />
                                  </Form.Item>
                                </Col>
                                <Col span={1} style={{ textAlign: 'right', paddingTop: 28 }}>
                                  <MinusCircleOutlined onClick={() => remove(name)} style={{ color: '#ff4d4f', fontSize: 16, cursor: 'pointer' }} />
                                </Col>
                              </Row>
                              {/* Tampilkan input stok awal hanya jika ini produk baru */}
                              {!editingItem && (
                                <Form.Item
                                  shouldUpdate={(prev, cur) => prev.variants?.[name]?.track_stock !== cur.variants?.[name]?.track_stock}
                                  noStyle
                                >
                                  {({ getFieldValue: getInnerFieldValue }) =>
                                    getInnerFieldValue(['variants', name, 'track_stock']) ? (
                                      <Row gutter={12} style={{ marginTop: 8 }}>
                                        <Col span={8}>
                                          <Form.Item {...restField} name={[name, 'initial_stock']} label="Stok Awal Varian" style={{ marginBottom: 0 }}>
                                            <InputNumber min={0} style={{ width: '100%' }} placeholder="0" />
                                          </Form.Item>
                                        </Col>
                                      </Row>
                                    ) : null
                                  }
                                </Form.Item>
                              )}
                            </div>
                          ))}
                          <Form.Item>
                            <Button type="dashed" onClick={() => add({ track_stock: false })} block icon={<PlusOutlined />}>
                              Tambah Varian
                            </Button>
                          </Form.Item>
                        </>
                      )}
                    </Form.List>
                  </>
                );
              }
            }}
          </Form.Item>

          <Divider />

          <Space size="large" wrap>
            <Form.Item
              noStyle
              shouldUpdate={(prev, cur) => prev.is_bundle !== cur.is_bundle}
            >
              {({ getFieldValue }) =>
                !getFieldValue('is_bundle') ? (
                  <Form.Item name="track_stock" valuePropName="checked" style={{ marginBottom: 0 }}>
                    <Switch checkedChildren="Lacak Stok Produk" unCheckedChildren="Non-Fisik" />
                  </Form.Item>
                ) : null
              }
            </Form.Item>
             <Form.Item name="is_bundle" valuePropName="checked" style={{ marginBottom: 0 }}>
              {licensePlan && !licensePlan.has_product_bundling ? (
                <Tooltip title="Fitur produk bundling tidak tersedia pada paket lisensi Anda. Silakan upgrade lisensi Anda.">
                  <Switch checkedChildren="Produk Bundling / Paket" unCheckedChildren="Bukan Paket" disabled />
                </Tooltip>
              ) : (
                <Switch checkedChildren="Produk Bundling / Paket" unCheckedChildren="Bukan Paket" />
              )}
            </Form.Item>
            <Form.Item name="is_active" valuePropName="checked" style={{ marginBottom: 0 }}>
              <Switch checkedChildren="Aktif & Dijual" unCheckedChildren="Non-aktif" />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      {/* Confirmation Modal for Bulk Delete */}
      <Modal
        title={
          <span style={{ color: '#ff4d4f', display: 'flex', alignItems: 'center', gap: 8 }}>
            <WarningOutlined /> Konfirmasi Hapus Massal
          </span>
        }
        open={isConfirmModalOpen}
        onCancel={() => {
          setIsConfirmModalOpen(false);
          setUserInputCode('');
        }}
        footer={[
          <Button key="cancel" onClick={() => {
            setIsConfirmModalOpen(false);
            setUserInputCode('');
          }}>
            Batal
          </Button>,
          <Button
            key="delete"
            type="primary"
            danger
            loading={deletingBulk}
            disabled={userInputCode !== confirmCode}
            onClick={executeBulkDelete}
          >
            Hapus Permanen ({selectedRowKeys.length} Produk)
          </Button>
        ]}
      >
        <div style={{ margin: '16px 0' }}>
          <p>Anda akan menghapus secara permanen <strong>{selectedRowKeys.length}</strong> produk terpilih berikut. Tindakan ini tidak dapat dibatalkan.</p>
          
          <div style={{ 
            background: '#fff2f0', 
            border: '1px solid #ffccc7', 
            borderRadius: 8, 
            padding: '12px 16px', 
            marginBottom: 20 
          }}>
            <p style={{ margin: 0, fontSize: 13, color: '#ff4d4f', fontWeight: 600 }}>
              Untuk keamanan, masukkan kode konfirmasi berikut untuk melanjutkan:
            </p>
            <div style={{ 
              fontSize: 24, 
              fontWeight: 800, 
              letterSpacing: 4, 
              textAlign: 'center', 
              margin: '12px 0', 
              color: '#d9363e',
              background: '#fff',
              padding: '8px',
              borderRadius: 4,
              border: '1px dashed #ff4d4f',
              userSelect: 'none'
            }}>
              {confirmCode}
            </div>
            
            <Input 
              placeholder="Ketik kode di atas..." 
              value={userInputCode}
              onChange={(e) => setUserInputCode(e.target.value)}
              style={{ textAlign: 'center', fontSize: 16, fontWeight: '700' }}
            />
          </div>
        </div>
      </Modal>
    </Card>
  );
}
