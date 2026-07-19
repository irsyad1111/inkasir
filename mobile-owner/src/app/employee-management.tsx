import React, { useState, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, RefreshControl,
  TextInput as RNTextInput, TouchableOpacity, Platform,
  StatusBar as RNStatusBar, Switch, LayoutAnimation, UIManager, Animated,
  Image as RNImage, Modal, useWindowDimensions
} from 'react-native';
import {
  Text, Card, Button, ActivityIndicator,
  Portal, Dialog, Snackbar, Divider, Avatar
} from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import api from '../services/api';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Location from 'expo-location';

const BRAND = '#f06209';
const BG = '#F7F7F7';
const fmt = (v: number | string) => {
  const num = Math.round(Number(v || 0));
  const formatted = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
};
const formatRupiah = (value: string | number) => {
  if (value === undefined || value === null || value === '') return '';
  const numString = String(value).replace(/[^0-9]/g, '');
  if (!numString) return '';
  const parsed = parseInt(numString, 10);
  return 'Rp ' + parsed.toLocaleString('id-ID');
};
const PERMISSION_GROUPS = [
  {
    title: 'Akses Umum',
    items: [
      { key: 'pos_access', label: 'Akses Kasir (POS)' },
      { key: 'report_view', label: 'Lihat Laporan Penjualan' }
    ]
  },
  {
    title: 'Manajemen Produk & Kategori',
    items: [
      { key: 'product_view', label: 'Lihat Menu Produk' },
      { key: 'product_create', label: 'Tambah Produk Baru' },
      { key: 'product_edit', label: 'Ubah Data Produk' },
      { key: 'product_delete', label: 'Hapus Data Produk' },
      { key: 'category_manage', label: 'Kelola Kategori (Tambah/Edit/Hapus)' }
    ]
  },
  {
    title: 'Manajemen Cabang / Outlet',
    items: [
      { key: 'branches_view', label: 'Lihat Cabang' },
      { key: 'branches_create', label: 'Tambah Cabang Baru' },
      { key: 'branches_edit', label: 'Ubah Data Cabang' },
      { key: 'branches_delete', label: 'Hapus Cabang' }
    ]
  },
  {
    title: 'Stok & Purchase Order (Gudang)',
    items: [
      { key: 'inventory_view', label: 'Lihat Stok / Gudang' },
      { key: 'inventory_create', label: 'Tambah / Input Stok (Buat PO)' },
      { key: 'inventory_edit', label: 'Ubah / Edit Stok (Terima PO)' },
      { key: 'inventory_delete', label: 'Hapus Stok (Batalkan PO)' }
    ]
  },
  {
    title: 'Stock Opname',
    items: [
      { key: 'opname_view', label: 'Lihat Sesi Opname' },
      { key: 'opname_create', label: 'Mulai Sesi Opname Baru' },
      { key: 'opname_edit', label: 'Ubah/Input Hasil Opname' },
      { key: 'opname_complete', label: 'Selesaikan Sesi Opname' }
    ]
  },
  {
    title: 'CRM & Member',
    items: [
      { key: 'crm_view', label: 'Lihat Member' },
      { key: 'crm_create', label: 'Tambah Member Baru' },
      { key: 'crm_edit', label: 'Ubah Data Member' },
      { key: 'crm_delete', label: 'Hapus Member' }
    ]
  },
  {
    title: 'Loyalty & Poin',
    items: [
      { key: 'loyalty_view', label: 'Lihat Loyalty Poin' },
      { key: 'loyalty_manage', label: 'Kelola Loyalty Poin' }
    ]
  },
  {
    title: 'Data Karyawan',
    items: [
      { key: 'employee_view', label: 'Lihat Karyawan' },
      { key: 'employee_create', label: 'Tambah Karyawan Baru' },
      { key: 'employee_edit', label: 'Ubah Data Karyawan' },
      { key: 'employee_delete', label: 'Hapus Karyawan' }
    ]
  },
  {
    title: 'Data Pemasok / Supplier',
    items: [
      { key: 'supplier_view', label: 'Lihat Supplier' },
      { key: 'supplier_create', label: 'Tambah Supplier Baru' },
      { key: 'supplier_edit', label: 'Ubah Data Supplier' },
      { key: 'supplier_delete', label: 'Hapus Supplier' }
    ]
  },
  {
    title: 'Kas & Rekonsiliasi',
    items: [
      { key: 'cash_reconciliation_view', label: 'Lihat Kas & Rekonsiliasi' },
      { key: 'cash_reconciliation_manage', label: 'Kelola Kas & Rekonsiliasi' }
    ]
  },
  /* {
    title: 'Fitur Lainnya',
    items: [
      { key: 'ppob_view', label: 'Lihat PPOB' },
      { key: 'ppob_transaction', label: 'Transaksi PPOB' }
    ]
  } */
];
export default function EmployeeManagementScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth > 600;
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [employees, setEmployees] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);

  // Navigation / View mode
  const [viewMode, setViewMode] = useState<'list' | 'add_employee' | 'edit_employee'>('list');

  // Tab mode — Karyawan vs Jabatan vs Absensi vs Gaji
  const params = useLocalSearchParams();
  const viewModeParam = (params.view as string) || 'employees';

  const [activeTab, setActiveTab] = useState<'employees' | 'positions' | 'attendance' | 'payroll'>(
    viewModeParam === 'attendance' ? 'attendance' : 'employees'
  );
  const [activePlan, setActivePlan] = useState<any>(null);

  const [tabProgress] = useState(new Animated.Value(0));

  useEffect(() => {
    const isSecondTab = activeTab === 'positions' || activeTab === 'payroll';
    Animated.timing(tabProgress, {
      toValue: isSecondTab ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [activeTab]);

  const leftPos = tabProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['1%', '50%'],
  });

  useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  useEffect(() => {
    if (params.view === 'attendance') {
      setActiveTab('attendance');
    } else {
      setActiveTab('employees');
    }
  }, [params.view]);

  useEffect(() => {
    api.get('/admin/license')
      .then(res => {
        if (res.data?.plan) {
          setActivePlan(res.data.plan);
        }
      })
      .catch(e => console.log('Failed fetching active plan in employee-management:', e));
  }, []);

  // ─── Attendance State ───
  const [attendances, setAttendances] = useState<any[]>([]);
  const [attLoading, setAttLoading] = useState(false);
  const [attDate, setAttDate] = useState(() => new Date().toISOString().substring(0, 10));
  const [attSearchQuery, setAttSearchQuery] = useState('');

  // ─── Attendance Settings States ───
  const [attendanceRequireLocation, setAttendanceRequireLocation] = useState(false);
  const [attendanceRequireSelfie, setAttendanceRequireSelfie] = useState(false);
  const [attendanceLocationLat, setAttendanceLocationLat] = useState('');
  const [attendanceLocationLng, setAttendanceLocationLng] = useState('');
  const [attendanceLocationRadius, setAttendanceLocationRadius] = useState('100');
  const [attendanceClockInEnabled, setAttendanceClockInEnabled] = useState(false);
  const [attendanceClockInStart, setAttendanceClockInStart] = useState('07:00');
  const [attendanceClockInEnd, setAttendanceClockInEnd] = useState('10:00');
  const [attendanceClockOutStart, setAttendanceClockOutStart] = useState('16:00');
  const [attendanceClockOutEnd, setAttendanceClockOutEnd] = useState('20:00');
  const [gettingLocation, setGettingLocation] = useState(false);

  const [loadingAttSettings, setLoadingAttSettings] = useState(false);
  const [savingAttSettings, setSavingAttSettings] = useState(false);
  const [attSettingsModalVisible, setAttSettingsModalVisible] = useState(false);
  const [selectedSelfieUrl, setSelectedSelfieUrl] = useState<string | null>(null);

  const getPhotoUrl = (path: string) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `https://backend.inkasir.com/storage/${path}`;
  };

  // ─── Payroll State ───
  const [payrolls, setPayrolls] = useState<any[]>([]);
  const [payLoading, setPayLoading] = useState(false);
  const [payPeriod, setPayPeriod] = useState(() => new Date().toISOString().substring(0, 7));
  const [payBranchId, setPayBranchId] = useState<number | null>(null);
  const [isGeneratingPayroll, setIsGeneratingPayroll] = useState(false);

  // Job Positions
  const [jobPositions, setJobPositions] = useState<any[]>([]);
  const [posLoading, setPosLoading] = useState(false);
  const [posModalVisible, setPosModalVisible] = useState(false);
  const [editingPosition, setEditingPosition] = useState<any | null>(null);
  const [posName, setPosName] = useState('');
  const [posDescription, setPosDescription] = useState('');
  const [posSaving, setPosSaving] = useState(false);
  const [posSearchQuery, setPosSearchQuery] = useState('');
  const [positionPickerVisible, setPositionPickerVisible] = useState(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Toast / Snackbar
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  // Selected Employee for Details
  const [selectedEmployee, setSelectedEmployee] = useState<any | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);

  // Form State
  const [empId, setEmpId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [nik, setNik] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [position, setPosition] = useState('');
  const [isManualPosition, setIsManualPosition] = useState(false);
  const [department, setDepartment] = useState('');
  const [joinDate, setJoinDate] = useState(() => new Date().toISOString().substring(0, 10));
  const [showJoinDatePicker, setShowJoinDatePicker] = useState(false);
  const [employmentType, setEmploymentType] = useState<'permanent' | 'contract' | 'parttime' | 'internship'>('permanent');
  const [branchId, setBranchId] = useState<number | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [requireAttendance, setRequireAttendance] = useState(false);

  // Salary & Allowances
  const [salaryType, setSalaryType] = useState<'monthly' | 'daily' | 'hourly'>('monthly');
  const [baseSalary, setBaseSalary] = useState('');
  const [dailyAllowance, setDailyAllowance] = useState('0');
  const [transportAllowance, setTransportAllowance] = useState('0');
  const [mealAllowance, setMealAllowance] = useState('0');

  // Bank
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [bankHolder, setBankHolder] = useState('');

  // Kasir Login Account (Store only)
  const [createLogin, setCreateLogin] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [loginRole, setLoginRole] = useState<'employee' | 'admin'>('employee');
  const [permissions, setPermissions] = useState<string[]>(['pos_access']);

  const togglePermission = (key: string) => {
    if (permissions.includes(key)) {
      setPermissions(permissions.filter(p => p !== key));
    } else {
      setPermissions([...permissions, key]);
    }
  };

  const [saving, setSaving] = useState(false);

  const showToast = (msg: string) => {
    setSnackbarMessage(msg);
    setSnackbarVisible(true);
  };

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const activeParam = statusFilter === 'all' ? null : statusFilter === 'active' ? 1 : 0;
      const res = await api.get('/admin/employees', {
        params: {
          search: searchQuery || null,
          is_active: activeParam
        }
      });
      const data = res.data?.data ?? res.data ?? [];
      setEmployees(Array.isArray(data) ? data : []);
    } catch (e: any) {
      console.log('Failed fetching employees list:', e);
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchBranches = async () => {
    try {
      const res = await api.get('/admin/branches');
      const list = res.data?.data ?? res.data ?? [];
      setBranches(Array.isArray(list) ? list : []);
      if (list.length > 0 && !branchId) {
        setBranchId(list[0].id);
      }
    } catch (e: any) {
      console.log('Failed fetching branches list in employee management:', e);
      setBranches([]);
      setBranchId(null);
    }
  };

  const fetchJobPositions = async () => {
    setPosLoading(true);
    try {
      const res = await api.get('/admin/job-positions/all');
      const list = res.data?.data ?? res.data ?? [];
      setJobPositions(Array.isArray(list) ? list : []);
    } catch (e: any) {
      console.log('Failed fetching job positions:', e);
      setJobPositions([]);
    } finally {
      setPosLoading(false);
    }
  };

  const fetchAttendances = async () => {
    setAttLoading(true);
    try {
      const res = await api.get('/admin/attendances', {
        params: {
          date: attDate || null }
      });
      const data = res.data?.data ?? res.data ?? [];
      setAttendances(Array.isArray(data) ? data : []);
    } catch (e: any) {
      console.log('Failed fetching attendances list:', e);
      setAttendances([]);
    } finally {
      setAttLoading(false);
    }
  };

  const fetchPayrolls = async () => {
    setPayLoading(true);
    try {
      const res = await api.get('/admin/payrolls', {
        params: {
          period: payPeriod || null,
          branch_id: payBranchId || null
        }
      });
      const data = res.data?.data ?? res.data ?? [];
      setPayrolls(Array.isArray(data) ? data : []);
    } catch (e: any) {
      console.log('Failed fetching payrolls list:', e);
      setPayrolls([]);
    } finally {
      setPayLoading(false);
    }
  };

  const handleGeneratePayroll = async () => {
    if (!payBranchId) {
      showToast('Harap pilih cabang terlebih dahulu.');
      return;
    }
    setIsGeneratingPayroll(true);
    try {
      const res = await api.post('/admin/payrolls/generate', {
        branch_id: payBranchId,
        period: payPeriod
      });
      showToast(res.data?.message || 'Payroll berhasil di-generate.');
      fetchPayrolls();
    } catch (e: any) {
      console.log('Failed generating payroll:', e);
      showToast(e.response?.data?.message || 'Gagal generate payroll.');
    } finally {
      setIsGeneratingPayroll(false);
    }
  };

  const openPosModal = (pos: any | null = null) => {
    setEditingPosition(pos);
    setPosName(pos?.name ?? '');
    setPosDescription(pos?.description ?? '');
    setPosModalVisible(true);
  };

  const savePosModal = async () => {
    if (!posName.trim()) { showToast('Nama jabatan wajib diisi!'); return; }
    setPosSaving(true);
    try {
      if (editingPosition) {
        await api.put(`/admin/job-positions/${editingPosition.id}`, { name: posName, description: posDescription });
        showToast('Jabatan berhasil diperbarui.');
      } else {
        await api.post('/admin/job-positions', { name: posName, description: posDescription });
        showToast('Jabatan baru berhasil ditambahkan.');
      }
      setPosModalVisible(false);
      fetchJobPositions();
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menyimpan jabatan.');
    } finally {
      setPosSaving(false);
    }
  };

  const deletePosition = async (pos: any) => {
    try {
      await api.delete(`/admin/job-positions/${pos.id}`);
      showToast(`Jabatan "${pos.name}" berhasil dihapus.`);
      fetchJobPositions();
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menghapus jabatan.');
    }
  };

  const handleGetCurrentLocation = async () => {
    setGettingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showToast('Izin lokasi ditolak. Aktifkan izin lokasi untuk toko Anda.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setAttendanceLocationLat(String(loc.coords.latitude));
      setAttendanceLocationLng(String(loc.coords.longitude));
      showToast('Berhasil mendapatkan koordinat lokasi GPS!');
    } catch (err) {
      console.log('Error getting current location:', err);
      showToast('Gagal mendapatkan lokasi GPS');
    } finally {
      setGettingLocation(false);
    }
  };

  const fetchAttendanceSettings = async () => {
    setLoadingAttSettings(true);
    try {
      const { data } = await api.get('/admin/store-settings');
      const s = data.settings || {};
      setAttendanceRequireLocation(s.attendance_require_location === true);
      setAttendanceRequireSelfie(s.attendance_require_selfie === true);
      setAttendanceLocationLat(s.attendance_location_lat ? String(s.attendance_location_lat) : '');
      setAttendanceLocationLng(s.attendance_location_lng ? String(s.attendance_location_lng) : '');
      setAttendanceLocationRadius(s.attendance_location_radius ? String(s.attendance_location_radius) : '100');
      setAttendanceClockInEnabled(s.attendance_clock_in_enabled === true);
      setAttendanceClockInStart(s.attendance_clock_in_start || '07:00');
      setAttendanceClockInEnd(s.attendance_clock_in_end || '10:00');
      setAttendanceClockOutStart(s.attendance_clock_out_start || '16:00');
      setAttendanceClockOutEnd(s.attendance_clock_out_end || '20:00');
    } catch (e) {
      console.log('Failed fetching attendance settings:', e);
    } finally {
      setLoadingAttSettings(false);
    }
  };

  const handleSaveAttendanceSettings = async () => {
    setSavingAttSettings(true);
    try {
      const { data: currentData } = await api.get('/admin/store-settings');
      const currentSettings = currentData.settings || {};
      
      await api.put('/admin/store-settings', {
        name: currentData.name || '',
        phone: currentData.phone || '',
        email: currentData.email || '',
        address: currentData.address || '',
        settings: {
          ...currentSettings,
          attendance_require_location: attendanceRequireLocation,
          attendance_require_selfie: attendanceRequireSelfie,
          attendance_location_lat: attendanceLocationLat ? parseFloat(attendanceLocationLat) : null,
          attendance_location_lng: attendanceLocationLng ? parseFloat(attendanceLocationLng) : null,
          attendance_location_radius: attendanceLocationRadius ? parseInt(attendanceLocationRadius, 10) : 100,
          attendance_clock_in_enabled: attendanceClockInEnabled,
          attendance_clock_in_start: attendanceClockInStart,
          attendance_clock_in_end: attendanceClockInEnd,
          attendance_clock_out_start: attendanceClockOutStart,
          attendance_clock_out_end: attendanceClockOutEnd
        }
      });
      showToast('Pengaturan absensi berhasil disimpan!');
      setAttSettingsModalVisible(false);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menyimpan pengaturan absensi.');
    } finally {
      setSavingAttSettings(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'employees') {
      fetchEmployees();
    } else if (activeTab === 'positions') {
      fetchJobPositions();
    } else if (activeTab === 'attendance') {
      fetchAttendances();
      fetchAttendanceSettings();
    } else if (activeTab === 'payroll') {
      fetchPayrolls();
    }
    fetchBranches();
  }, [activeTab, statusFilter, attDate, payPeriod, payBranchId]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (activeTab === 'employees') {
      await fetchEmployees();
    } else if (activeTab === 'positions') {
      await fetchJobPositions();
    } else if (activeTab === 'attendance') {
      await fetchAttendances();
    } else if (activeTab === 'payroll') {
      await fetchPayrolls();
    }
    setRefreshing(false);
  };

  const resetForm = () => {
    setEmpId(null);
    setName('');
    setNik('');
    setPhone('');
    setEmail('');
    setAddress('');
    setGender('male');
    setPosition('');
    setIsManualPosition(false);
    setDepartment('');
    setJoinDate(new Date().toISOString().substring(0, 10));
    setEmploymentType('permanent');
    setBranchId(branches[0]?.id || null);
    setIsActive(true);
    setRequireAttendance(false);
    setSalaryType('monthly');
    setBaseSalary('');
    setDailyAllowance('0');
    setTransportAllowance('0');
    setMealAllowance('0');
    setBankName('');
    setBankAccount('');
    setBankHolder('');
    setCreateLogin(false);
    setLoginEmail('');
    setLoginPassword('12345678');
    setLoginPin('');
    setLoginRole('employee');
    setPermissions(['pos_access']);
  };

  const handleAddPress = () => {
    resetForm();
    setViewMode('add_employee');
  };

  const handleEditPress = (emp: any) => {
    setEmpId(emp.id);
    setName(emp.name ?? '');
    setNik(emp.nik ?? '');
    setPhone(emp.phone ?? '');
    setEmail(emp.email ?? '');
    setAddress(emp.address ?? '');
    setGender(emp.gender === 'female' ? 'female' : 'male');
    setPosition(emp.position ?? '');
    const isManual = emp.position ? !jobPositions.some(p => p.name === emp.position) : false;
    setIsManualPosition(isManual);
    setDepartment(emp.department ?? '');
    setJoinDate(emp.join_date ?? new Date().toISOString().substring(0, 10));
    setEmploymentType(emp.employment_type ?? 'permanent');
    setBranchId(emp.branch_id ?? null);
    setIsActive(!!emp.is_active);
    setRequireAttendance(!!emp.require_attendance);
    setSalaryType(emp.salary_type ?? 'monthly');
    setBaseSalary(String(emp.base_salary ?? ''));
    setDailyAllowance(String(emp.daily_allowance ?? '0'));
    setTransportAllowance(String(emp.transport_allowance ?? '0'));
    setMealAllowance(String(emp.meal_allowance ?? '0'));
    setBankName(emp.bank_name ?? '');
    setBankAccount(emp.bank_account ?? '');
    setBankHolder(emp.bank_holder ?? '');
    setCreateLogin(!!emp.user_id);
    setLoginEmail(emp.user?.email ?? '');
    setLoginPassword('');
    setLoginPin(emp.user?.pin ?? '');
    setLoginRole(emp.user?.roles?.[0]?.name === 'admin' ? 'admin' : 'employee');
    const rawPerms = emp.user?.custom_permissions;
    if (!rawPerms) {
      setPermissions(['pos_access']);
    } else if (Array.isArray(rawPerms)) {
      setPermissions(rawPerms);
    } else {
      try { setPermissions(JSON.parse(rawPerms)); } catch { setPermissions(['pos_access']); }
    }
    setViewMode('edit_employee');
  };

  const handleToggleStatus = async (emp: any) => {
    try {
      const nextActive = !emp.is_active;
      await api.put(`/admin/employees/${emp.id}`, {
        is_active: nextActive
      });
      showToast(`Status ${emp.name} berhasil diubah.`);
      fetchEmployees();
    } catch (e: any) {
      showToast('Gagal mengubah status karyawan di server.');
    }
  };

  const handleSaveEmployee = async () => {
    if (!name.trim()) {
      showToast('Nama karyawan wajib diisi!');
      return;
    }
    const cleanBaseSalary = baseSalary.replace(/[^0-9]/g, '');
    if (!cleanBaseSalary) {
      showToast('Gaji pokok wajib diisi!');
      return;
    }
    if (createLogin) {
      if (!loginEmail.trim()) {
        showToast('Email login wajib diisi saat Akses Fitur Karyawan diaktifkan!');
        return;
      }
      if (viewMode === 'add_employee' && !loginPassword.trim()) {
        showToast('Password login wajib diisi saat Akses Fitur Karyawan diaktifkan!');
        return;
      }
    }

    setSaving(true);
    try {
      const payload: any = {
        name,
        nik: nik || null,
        phone: phone || null,
        email: email || null,
        address: address || null,
        gender,
        position: position || null,
        department: department || null,
        join_date: joinDate,
        employment_type: employmentType,
        branch_id: branchId,
        is_active: isActive ? 1 : 0,
        require_attendance: requireAttendance ? 1 : 0,
        salary_type: salaryType,
        base_salary: Number(cleanBaseSalary),
        daily_allowance: Number(dailyAllowance.replace(/[^0-9]/g, '') || 0),
        transport_allowance: Number(transportAllowance.replace(/[^0-9]/g, '') || 0),
        meal_allowance: Number(mealAllowance.replace(/[^0-9]/g, '') || 0),
        bank_name: bankName || null,
        bank_account: bankAccount || null,
        bank_holder: bankHolder || null
      };

      if (createLogin && loginEmail.trim()) {
        payload.login_email = loginEmail;
        if (loginPassword.trim()) payload.login_password = loginPassword;
        if (loginPin.trim()) payload.login_pin = loginPin;
        payload.login_role = loginRole;
        payload.permissions = permissions;
      }

      if (viewMode === 'add_employee') {
        await api.post('/admin/employees', payload);
        showToast('Karyawan baru berhasil ditambahkan.');
      } else {
        await api.put(`/admin/employees/${empId}`, payload);
        showToast('Data karyawan berhasil diperbarui.');
      }

      // Auto-save manual position to standard position list if it does not exist yet
      if (position.trim()) {
        const exists = jobPositions.some(p => p.name?.toLowerCase() === position.trim().toLowerCase());
        if (!exists) {
          try {
            await api.post('/admin/job-positions', {
              name: position.trim(),
              description: 'Ditambahkan otomatis saat tambah/edit karyawan'
            });
            fetchJobPositions();
          } catch (posErr) {
            console.log('Failed to auto-save position:', posErr);
          }
        }
      }

      setViewMode('list');
      fetchEmployees();
    } catch (e: any) {
      const errMessage = e.response?.data?.message || 'Gagal menyimpan data karyawan.';
      showToast(errMessage);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: '#FDFCFB' }]}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.whiteHeader}>
        {viewMode !== 'list' ? (
          <TouchableOpacity onPress={() => setViewMode('list')} style={styles.headerIconBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color="#f06209" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color="#f06209" />
          </TouchableOpacity>
        )}
        <Text style={[styles.whiteHeaderTitle, { color: '#f06209', fontWeight: '900' }]}>
          {viewMode === 'list'
            ? (activeTab === 'employees' ? 'Kelola Karyawan' : activeTab === 'positions' ? 'Kelola Jabatan' : activeTab === 'attendance' ? 'Presensi Karyawan' : 'Gaji & Payroll')
            : viewMode === 'add_employee' ? 'Tambah Karyawan' : 'Edit Karyawan'}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Tab Toggle (only in list mode) */}
      {viewMode === 'list' && (() => {
        const visibleTabs = [
          { key: 'employees', label: 'Karyawan', icon: 'account-group-outline' },
          { key: 'positions', label: 'Jabatan', icon: 'briefcase-outline' },
          { key: 'attendance', label: 'Absensi', icon: 'clock-outline' },
          { key: 'payroll', label: 'Payroll', icon: 'cash-multiple' },
        ].filter(tab => {
          if (viewModeParam === 'attendance') {
            if (tab.key !== 'attendance' && tab.key !== 'payroll') return false;
          } else {
            if (tab.key !== 'employees' && tab.key !== 'positions') return false;
          }
          if (tab.key === 'attendance') {
            return activePlan ? activePlan.has_attendance : true;
          }
          return true;
        });

        const activeIndex = Math.max(0, visibleTabs.findIndex(t => t.key === activeTab));
        const tabWidthPct = 98 / Math.max(1, visibleTabs.length);
        const leftPosPct = 1 + activeIndex * tabWidthPct;

        return (
          <View style={styles.tabsWrapper}>
            <View style={styles.tabsContainer}>
              <Animated.View style={[
                styles.tabBtnActive,
                {
                  position: 'absolute',
                  top: 3,
                  bottom: 3,
                  width: `${tabWidthPct}%`,
                  left: visibleTabs.length > 1 ? leftPos : '1%'
                }
              ]} />
              {visibleTabs.map(tab => (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => {
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    setActiveTab(tab.key as any);
                  }}
                  style={styles.tabBtn}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name={tab.icon as any}
                    size={16}
                    color={activeTab === tab.key ? '#f06209' : '#8A7A71'}
                  />
                  <Text style={[
                    styles.tabLabel,
                    activeTab === tab.key && styles.tabLabelActive
                  ]}>{tab.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );
      })()}

      {/* VIEW MODE: LIST — TAB KARYAWAN */}
      {viewMode === 'list' && activeTab === 'employees' && (
        <View style={{ flex: 1 }}>
          <View style={styles.listSubHeader}>
            <View style={styles.customSearchContainer}>
              <MaterialCommunityIcons name="magnify" size={20} color="#8A7A71" />
              <RNTextInput
                style={styles.customSearchInput}
                placeholder="Cari nama atau kode karyawan..."
                placeholderTextColor="#A89A90"
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={fetchEmployees}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => { setSearchQuery(''); setTimeout(fetchEmployees, 100); }}>
                  <MaterialCommunityIcons name="close-circle" size={18} color="#8A7A71" />
                </TouchableOpacity>
              )}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {[
                { key: 'all', label: 'Semua Status' },
                { key: 'active', label: 'Aktif' },
                { key: 'inactive', label: 'Nonaktif' }
              ].map(item => {
                const active = statusFilter === item.key;
                return (
                  <TouchableOpacity
                    key={item.key}
                    onPress={() => setStatusFilter(item.key as any)}
                    style={[styles.chipFilter, active && { backgroundColor: '#f06209', borderColor: '#f06209' }]}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.chipFilterText, active && { color: '#FFF' }]}>{item.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
 
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BRAND]} tintColor={BRAND} />}
          >
            {loading && employees.length === 0 ? (
              <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color="#f06209" />
                <Text style={styles.loaderText}>Memuat data karyawan...</Text>
              </View>
            ) : employees.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialCommunityIcons name="account-multiple-outline" size={48} color="#f06209" style={{ opacity: 0.8 }} />
                <Text style={styles.emptyTitle}>Karyawan Tidak Ditemukan</Text>
                <Text style={styles.emptySubtitle}>Tidak ada data karyawan yang cocok dengan filter aktif.</Text>
              </View>
            ) : (
              employees.map((emp) => (
                <Card key={emp.id} style={styles.mockupCard} elevation={0}>
                  <TouchableOpacity
                    style={styles.mockupCardPressable}
                    activeOpacity={0.85}
                    onPress={() => { setSelectedEmployee(emp); setDetailVisible(true); }}
                  >
                    <View style={styles.mockupCardLeft}>
                      <Avatar.Text
                        size={40}
                        label={emp.name.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                        style={{ backgroundColor: emp.is_active ? '#FEF0ED' : '#F1F5F9' }}
                        color={emp.is_active ? '#f06209' : '#94A3B8'}
                      />
                      <View style={styles.mockupDetails}>
                        <Text style={styles.mockupName}>{emp.name}</Text>
                        <Text style={styles.mockupSku}>{emp.employee_code ?? 'STAF'} • {emp.position ?? 'Karyawan'}</Text>
                        <Text style={{ fontSize: 11, color: '#8A7A71', marginTop: 2, fontWeight: '700' }}>
                          {emp.branch?.name || 'Cabang Utama'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.mockupCardRight}>
                      <Text style={[styles.mockupPrice, { color: BRAND, marginBottom: 4 }]}>
                        {fmt(emp.base_salary)}
                      </Text>
                      <View style={[styles.mockupStatusBadge, { backgroundColor: emp.is_active ? '#ECFDF5' : '#F3F4F6' }]}>
                        <Text style={[styles.mockupStatusText, { color: emp.is_active ? '#10B981' : '#9CA3AF', fontSize: 10 }]}>
                          {emp.is_active ? 'AKTIF' : 'NONAKTIF'}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                  <Divider style={styles.cardFooterDivider} />
                  <View style={styles.cardFooterRow}>
                    <TouchableOpacity onPress={() => handleToggleStatus(emp)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <MaterialCommunityIcons name={emp.is_active ? 'toggle-switch' : 'toggle-switch-off-outline'} size={22} color={emp.is_active ? '#10B981' : '#94A3B8'} />
                      <Text style={{ fontSize: 11, fontWeight: '800', color: emp.is_active ? '#10B981' : '#94A3B8' }}>
                        {emp.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </Text>
                    </TouchableOpacity>
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      <TouchableOpacity onPress={() => handleEditPress(emp)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <MaterialCommunityIcons name="pencil-outline" size={16} color="#3B82F6" />
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#3B82F6' }}>Edit</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              ))
            )}
            <View style={{ height: 100 }} />
          </ScrollView>

          <TouchableOpacity style={styles.fab} onPress={handleAddPress} activeOpacity={0.85}>
            <MaterialCommunityIcons name="plus" size={18} color="#fff" style={{ marginRight: 4 }} />
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>Tambah Karyawan</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* VIEW MODE: LIST — TAB JABATAN */}
      {viewMode === 'list' && activeTab === 'positions' && (
        <View style={{ flex: 1 }}>
          <View style={styles.listSubHeader}>
            <View style={styles.customSearchContainer}>
              <MaterialCommunityIcons name="magnify" size={20} color="#8A7A71" />
              <RNTextInput
                style={styles.customSearchInput}
                placeholder="Cari nama jabatan..."
                placeholderTextColor="#A89A90"
                value={posSearchQuery}
                onChangeText={setPosSearchQuery}
              />
              {posSearchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setPosSearchQuery('')}>
                  <MaterialCommunityIcons name="close-circle" size={18} color="#8A7A71" />
                </TouchableOpacity>
              )}
            </View>
          </View>
 
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={posLoading} onRefresh={fetchJobPositions} colors={[BRAND]} tintColor={BRAND} />}
          >
            {posLoading && jobPositions.length === 0 ? (
              <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color="#f06209" />
                <Text style={styles.loaderText}>Memuat data jabatan...</Text>
              </View>
            ) : jobPositions.filter(p => p.name?.toLowerCase().includes(posSearchQuery.toLowerCase())).length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialCommunityIcons name="briefcase-outline" size={48} color="#f06209" style={{ opacity: 0.8 }} />
                <Text style={styles.emptyTitle}>Belum Ada Jabatan</Text>
                <Text style={styles.emptySubtitle}>Tekan tombol di atas untuk menambahkan jabatan baru.</Text>
              </View>
            ) : (
              jobPositions
                .filter(p => p.name?.toLowerCase().includes(posSearchQuery.toLowerCase()))
                .map((pos) => (
                  <Card key={pos.id} style={styles.mockupCard} elevation={0}>
                    <View style={[styles.mockupCardPressable, { alignItems: 'center' }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.mockupName}>{pos.name}</Text>
                        {pos.description ? (
                          <Text style={[styles.mockupSku, { marginTop: 3 }]}>{pos.description}</Text>
                        ) : (
                          <Text style={[styles.mockupSku, { marginTop: 3, fontStyle: 'italic' }]}>Tidak ada deskripsi</Text>
                        )}
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity
                          onPress={() => openPosModal(pos)}
                          style={{ padding: 8, borderRadius: 8, backgroundColor: '#EFF6FF' }}
                        >
                          <MaterialCommunityIcons name="pencil-outline" size={18} color="#3B82F6" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => deletePosition(pos)}
                          style={{ padding: 8, borderRadius: 8, backgroundColor: '#FEF2F2' }}
                        >
                          <MaterialCommunityIcons name="trash-can-outline" size={18} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </Card>
                ))
            )}
            <View style={{ height: 100 }} />
          </ScrollView>

          <TouchableOpacity style={styles.fab} onPress={() => openPosModal(null)} activeOpacity={0.85}>
            <MaterialCommunityIcons name="plus" size={18} color="#fff" style={{ marginRight: 4 }} />
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>Tambah Jabatan</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* VIEW MODE: LIST — TAB ABSENSI */}
      {viewMode === 'list' && activeTab === 'attendance' && (
        <View style={{ flex: 1 }}>
          <View style={styles.listSubHeader}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={[styles.customSearchContainer, { flex: 1 }]}>
                <MaterialCommunityIcons name="calendar" size={20} color="#8A7A71" />
                <RNTextInput
                  style={styles.customSearchInput}
                  placeholder="Filter Tanggal (YYYY-MM-DD)..."
                  placeholderTextColor="#A89A90"
                  value={attDate}
                  onChangeText={setAttDate}
                />
              </View>
              <TouchableOpacity 
                onPress={fetchAttendances}
                style={{ backgroundColor: BRAND, paddingHorizontal: 16, borderRadius: 10, justifyContent: 'center', alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13 }}>Cari</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity 
              onPress={() => setAttSettingsModalVisible(true)}
              style={{ 
                flexDirection: 'row', 
                alignItems: 'center', 
                justifyContent: 'center', 
                gap: 6, 
                backgroundColor: '#FFF8F6', 
                borderWidth: 1, 
                borderColor: '#FFDCD3', 
                borderRadius: 10, 
                paddingVertical: 10, 
                marginTop: 10 
              }}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="cog-outline" size={16} color={BRAND} />
              <Text style={{ color: BRAND, fontWeight: '800', fontSize: 12 }}>Atur Aturan Presensi (GPS / Selfie)</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={attLoading} onRefresh={fetchAttendances} colors={[BRAND]} tintColor={BRAND} />}
          >
            {attLoading && attendances.length === 0 ? (
              <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color="#f06209" />
                <Text style={styles.loaderText}>Memuat data absensi...</Text>
              </View>
            ) : attendances.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialCommunityIcons name="clock-alert-outline" size={48} color="#f06209" style={{ opacity: 0.8 }} />
                <Text style={styles.emptyTitle}>Tidak Ada Data Absensi</Text>
                <Text style={styles.emptySubtitle}>Tidak ditemukan riwayat absensi pada tanggal tersebut.</Text>
              </View>
            ) : (
              attendances.map((item) => (
                <Card key={item.id} style={styles.mockupCard} elevation={0}>
                  <View style={[styles.mockupCardPressable, { flexDirection: 'column', alignItems: 'stretch' }]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.mockupName}>{item.employee?.name || 'Karyawan'}</Text>
                        <Text style={[styles.mockupSku, { fontSize: 12 }]}>{item.employee?.employee_code || '-'}</Text>
                      </View>
                      <View style={{
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 6,
                        backgroundColor: item.status === 'present' ? '#DCFCE7' : item.status === 'late' ? '#FEF9C3' : '#FEE2E2'
                      }}>
                        <Text style={{
                          fontSize: 11,
                          fontWeight: 'bold',
                          color: item.status === 'present' ? '#166534' : item.status === 'late' ? '#854D0E' : '#991B1B',
                          textTransform: 'uppercase'
                        }}>
                          {item.status === 'present' ? 'Hadir' : item.status === 'late' ? 'Terlambat' : 'Absen'}
                        </Text>
                      </View>
                    </View>

                    <Divider style={{ marginVertical: 6 }} />

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 11, color: '#94A3B8' }}>Clock In</Text>
                        <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1E293B', marginTop: 2 }}>
                          {item.clock_in ? item.clock_in.substring(0, 5) : '-'}
                        </Text>
                        {item.clock_in_photo && (
                          <TouchableOpacity
                            onPress={() => setSelectedSelfieUrl(getPhotoUrl(item.clock_in_photo))}
                            style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}
                          >
                            <MaterialCommunityIcons name="camera" size={12} color={BRAND} />
                            <Text style={{ fontSize: 11, color: BRAND, fontWeight: 'bold', marginLeft: 4, textDecorationLine: 'underline' }}>
                              Lihat Selfie In
                            </Text>
                          </TouchableOpacity>
                        )}
                        {item.clock_in_latitude && (
                          <Text style={{ fontSize: 11, color: '#2563EB', fontWeight: 'bold', marginTop: 2 }}>
                            <MaterialCommunityIcons name="map-marker" size={12} /> Lokasi Tersimpan
                          </Text>
                        )}
                      </View>

                      <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 11, color: '#94A3B8' }}>Clock Out</Text>
                        <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1E293B', marginTop: 2 }}>
                          {item.clock_out ? item.clock_out.substring(0, 5) : '-'}
                        </Text>
                        {item.clock_out_photo && (
                          <TouchableOpacity
                            onPress={() => setSelectedSelfieUrl(getPhotoUrl(item.clock_out_photo))}
                            style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}
                          >
                            <MaterialCommunityIcons name="camera" size={12} color={BRAND} />
                            <Text style={{ fontSize: 11, color: BRAND, fontWeight: 'bold', marginLeft: 4, textDecorationLine: 'underline' }}>
                              Lihat Selfie Out
                            </Text>
                          </TouchableOpacity>
                        )}
                        {item.clock_out_latitude && (
                          <Text style={{ fontSize: 11, color: '#2563EB', fontWeight: 'bold', marginTop: 2 }}>
                            <MaterialCommunityIcons name="map-marker" size={12} /> Lokasi Tersimpan
                          </Text>
                        )}
                      </View>
                    </View>

                    {item.work_minutes > 0 && (
                      <View style={{ marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#F1F5F9', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                        <Text style={{ fontSize: 11, color: '#475569' }}>
                          Durasi Kerja: {Math.floor(item.work_minutes / 60)}j {item.work_minutes % 60}m
                        </Text>
                      </View>
                    )}
                  </View>
                </Card>
              ))
            )}
            <View style={{ height: 100 }} />
          </ScrollView>
        </View>
      )}

      {/* VIEW MODE: LIST — TAB PAYROLL */}
      {viewMode === 'list' && activeTab === 'payroll' && (
        <View style={{ flex: 1 }}>
          <View style={[styles.listSubHeader, { gap: 10 }]}>
            {/* Filter Cabang Picker */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1, height: 42, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F0E5DE', borderRadius: 8, justifyContent: 'center', paddingHorizontal: 12 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, color: '#8A7A71', fontWeight: 'bold' }}>Cabang:</Text>
                    {branches.map((b) => (
                      <TouchableOpacity
                        key={b.id}
                        onPress={() => setPayBranchId(b.id)}
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 6,
                          backgroundColor: payBranchId === b.id ? BRAND : '#F1F5F9'
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: payBranchId === b.id ? '#fff' : '#64748B' }}>{b.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>

              {/* Filter Periode */}
              <View style={{ width: 120, height: 42, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F0E5DE', borderRadius: 8, justifyContent: 'center', paddingHorizontal: 10 }}>
                <RNTextInput
                  style={{ fontSize: 12, color: '#1E293B', padding: 0 }}
                  placeholder="YYYY-MM"
                  placeholderTextColor="#A89A90"
                  value={payPeriod}
                  onChangeText={setPayPeriod}
                />
              </View>
            </View>

            {/* Button Actions */}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <TouchableOpacity
                onPress={fetchPayrolls}
                style={{ flex: 1, height: 38, backgroundColor: '#F1F5F9', borderColor: '#E2E8F0', borderWidth: 1, borderRadius: 8, justifyContent: 'center', alignItems: 'center' }}
              >
                <Text style={{ color: '#475569', fontWeight: 'bold', fontSize: 12 }}>Tampilkan List</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleGeneratePayroll}
                disabled={isGeneratingPayroll}
                style={{ flex: 1, height: 38, backgroundColor: BRAND, borderRadius: 8, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 4 }}
              >
                {isGeneratingPayroll ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="calculator" size={16} color="#fff" />
                    <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 12 }}>Proses Payroll</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={payLoading} onRefresh={fetchPayrolls} colors={[BRAND]} tintColor={BRAND} />}
          >
            {payLoading && payrolls.length === 0 ? (
              <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color="#f06209" />
                <Text style={styles.loaderText}>Memuat data payroll...</Text>
              </View>
            ) : payrolls.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialCommunityIcons name="cash-multiple" size={48} color="#f06209" style={{ opacity: 0.8 }} />
                <Text style={styles.emptyTitle}>Belum Ada Payroll</Text>
                <Text style={styles.emptySubtitle}>{"Pilih cabang & periode lalu tekan \"Proses Payroll\" untuk generate."}</Text>
              </View>
            ) : (
              payrolls.map((item) => (
                <Card key={item.id} style={styles.mockupCard} elevation={0}>
                  <View style={[styles.mockupCardPressable, { flexDirection: 'column', alignItems: 'stretch' }]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.mockupName}>{item.employee?.name || 'Karyawan'}</Text>
                        <Text style={styles.mockupSku}>{item.employee?.position || 'Staf'}</Text>
                      </View>
                      <View style={{
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 6,
                        backgroundColor: item.status === 'paid' ? '#DCFCE7' : '#FEF9C3'
                      }}>
                        <Text style={{
                          fontSize: 10,
                          fontWeight: 'bold',
                          color: item.status === 'paid' ? '#166534' : '#854D0E',
                          textTransform: 'uppercase'
                        }}>
                          {item.status === 'paid' ? 'Dibayar' : 'Draft'}
                        </Text>
                      </View>
                    </View>

                    <Divider style={{ marginVertical: 8 }} />

                    <View style={{ gap: 4 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, color: '#64748B' }}>Gaji Pokok</Text>
                        <Text style={{ fontSize: 12, color: '#1E293B', fontWeight: 'bold' }}>{fmt(item.base_salary)}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, color: '#64748B' }}>Tunjangan</Text>
                        <Text style={{ fontSize: 12, color: '#1E293B', fontWeight: 'bold' }}>{fmt(item.allowances)}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, color: '#64748B' }}>Kehadiran</Text>
                        <Text style={{ fontSize: 12, color: '#1E293B', fontWeight: 'bold' }}>{item.attendance_count} Hari</Text>
                      </View>
                      <Divider style={{ marginVertical: 4 }} />
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 13, color: '#1E293B', fontWeight: 'bold' }}>Total Gaji</Text>
                        <Text style={{ fontSize: 14, color: BRAND, fontWeight: 'bold' }}>{fmt(item.grand_total)}</Text>
                      </View>
                    </View>
                  </View>
                </Card>
              ))
            )}
            <View style={{ height: 100 }} />
          </ScrollView>
        </View>
      )}

      {/* VIEW MODE: ADD / EDIT EMPLOYEE */}
      {viewMode !== 'list' && (
        <ScrollView style={{ flex: 1, paddingHorizontal: 20, paddingTop: 16 }} showsVerticalScrollIndicator={false}>
          {/* SECTION 1: PERSONAL DETAILS */}
          <Text style={styles.dialogSectionTitle}>Informasi Pribadi</Text>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Nama Lengkap *</Text>
            <RNTextInput
              style={styles.fieldInput}
              value={name}
              onChangeText={setName}
              placeholder="Masukkan nama lengkap..."
              placeholderTextColor="#CBD5E1"
            />
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>NIK (KTP)</Text>
            <RNTextInput
              style={styles.fieldInput}
              value={nik}
              onChangeText={setNik}
              placeholder="Masukkan nomor KTP..."
              placeholderTextColor="#CBD5E1"
              keyboardType="numeric"
              maxLength={16}
            />
          </View>

          <View style={{ flexDirection: isTablet ? 'row' : 'column', gap: 12 }}>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1 : undefined }]}>
              <Text style={styles.fieldLabel}>No. Handphone</Text>
              <RNTextInput
                style={styles.fieldInput}
                value={phone}
                onChangeText={setPhone}
                placeholder="0812..."
                placeholderTextColor="#CBD5E1"
                keyboardType="phone-pad"
              />
            </View>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1 : undefined }]}>
              <Text style={styles.fieldLabel}>Email Karyawan</Text>
              <RNTextInput
                style={styles.fieldInput}
                value={email}
                onChangeText={setEmail}
                placeholder="nama@email.com..."
                placeholderTextColor="#CBD5E1"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Alamat Lengkap</Text>
            <RNTextInput
              style={[styles.fieldInput, { height: 60, textAlignVertical: 'top', paddingTop: 10 }]}
              value={address}
              onChangeText={setAddress}
              placeholder="Masukkan alamat..."
              placeholderTextColor="#CBD5E1"
              multiline
            />
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Jenis Kelamin</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {['male', 'female'].map((g) => (
                <TouchableOpacity
                  key={g}
                  onPress={() => setGender(g as any)}
                  style={[
                    styles.periodButton,
                    gender === g && { backgroundColor: '#f06209', borderColor: '#f06209' }
                  ]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.periodButtonText, gender === g && { color: '#FFF' }]}>
                    {g === 'male' ? 'Laki-laki' : 'Perempuan'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <Divider style={{ marginVertical: 18, backgroundColor: '#F0E5DE' }} />

          {/* SECTION 2: JOB DETAILS */}
          <Text style={styles.dialogSectionTitle}>Pekerjaan & Jabatan</Text>

          <View style={{ flexDirection: isTablet ? 'row' : 'column', gap: 12 }}>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1 : undefined }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.fieldLabel}>Jabatan</Text>
                {position !== '' && (
                  <TouchableOpacity onPress={() => { setPosition(''); setIsManualPosition(false); }}>
                    <Text style={{ fontSize: 10, color: '#EF4444', fontWeight: '700' }}>Hapus</Text>
                  </TouchableOpacity>
                )}
              </View>
              {isManualPosition ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <RNTextInput
                    style={[styles.fieldInput, { flex: 1 }]}
                    value={position}
                    onChangeText={setPosition}
                    placeholder="Ketik jabatan..."
                    placeholderTextColor="#CBD5E1"
                  />
                  <TouchableOpacity
                    style={{
                      height: 44,
                      width: 44,
                      backgroundColor: '#FFFFFF',
                      borderWidth: 1.2,
                      borderColor: '#E6D8CE',
                      borderRadius: 12,
                      justifyContent: 'center',
                      alignItems: 'center'
                    }}
                    onPress={() => setIsManualPosition(false)}
                  >
                    <MaterialCommunityIcons name="format-list-bulleted" size={18} color="#8A7A71" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.fieldInput, { justifyContent: 'center' }]}
                  onPress={() => setPositionPickerVisible(true)}
                  activeOpacity={0.8}
                >
                  <Text style={{ color: position ? '#1E293B' : '#CBD5E1', fontWeight: position ? '700' : '400', fontSize: 13 }}>
                    {position || 'Pilih atau ketik jabatan...'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1 : undefined }]}>
              <Text style={styles.fieldLabel}>Departemen</Text>
              <RNTextInput
                style={styles.fieldInput}
                value={department}
                onChangeText={setDepartment}
                placeholder="Contoh: Operasional"
                placeholderTextColor="#CBD5E1"
              />
            </View>
          </View>

          <View style={{ flexDirection: isTablet ? 'row' : 'column', gap: 12 }}>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1.2 : undefined }]}>
              <Text style={styles.fieldLabel}>Tanggal Mulai Masuk</Text>
              <TouchableOpacity onPress={() => setShowJoinDatePicker(true)} activeOpacity={0.8}>
                <View pointerEvents="none">
                  <RNTextInput
                    style={styles.fieldInput}
                    value={joinDate}
                    placeholder="Pilih tanggal..."
                    placeholderTextColor="#CBD5E1"
                    editable={false}
                  />
                </View>
              </TouchableOpacity>

              {showJoinDatePicker && (
                <DateTimePicker
                  value={joinDate ? new Date(joinDate) : new Date()}
                  mode="date"
                  display="default"
                  onChange={(event, selectedDate) => {
                    setShowJoinDatePicker(false);
                    if (selectedDate) {
                      const yyyy = selectedDate.getFullYear();
                      const mm = String(selectedDate.getMonth() + 1).padStart(2, '0');
                      const dd = String(selectedDate.getDate()).padStart(2, '0');
                      setJoinDate(`${yyyy}-${mm}-${dd}`);
                    }
                  }}
                />
              )}
            </View>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1 : undefined }]}>
              <Text style={styles.fieldLabel}>Cabang/Outlet</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 46 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {branches.map((b) => (
                    <TouchableOpacity
                      key={b.id}
                      onPress={() => setBranchId(b.id)}
                      style={[
                        styles.chipFilter,
                        branchId === b.id && { backgroundColor: '#f06209', borderColor: '#f06209' }
                      ]}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.chipFilterText, branchId === b.id && { color: '#FFF' }]}>{b.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Tipe Kontrak Kerja</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[
                { id: 'permanent', label: 'Tetap' },
                { id: 'contract', label: 'Kontrak' },
                { id: 'parttime', label: 'Part-Time' },
                { id: 'internship', label: 'Magang' }
              ].map((item) => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => setEmploymentType(item.id as any)}
                  style={[
                    styles.chipFilter,
                    employmentType === item.id && { backgroundColor: '#f06209', borderColor: '#f06209' }
                  ]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.chipFilterText, employmentType === item.id && { color: '#FFF' }]}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <Divider style={{ marginVertical: 18, backgroundColor: '#F0E5DE' }} />

          {/* SECTION 3: SALARY & BANK ACCOUNT */}
          <Text style={styles.dialogSectionTitle}>Gaji & Rekening Bank</Text>

          <View style={{ flexDirection: isTablet ? 'row' : 'column', gap: 12 }}>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1 : undefined }]}>
              <Text style={styles.fieldLabel}>Siklus Gaji</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {[
                  { id: 'monthly', label: 'Bulan' },
                  { id: 'daily', label: 'Hari' },
                  { id: 'hourly', label: 'Jam' }
                ].map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => setSalaryType(item.id as any)}
                    style={[
                      styles.chipFilter,
                      salaryType === item.id && { backgroundColor: '#f06209', borderColor: '#f06209' }
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.chipFilterText, salaryType === item.id && { color: '#FFF' }]}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1 : undefined }]}>
              <Text style={styles.fieldLabel}>Gaji Pokok (Nominal) *</Text>
              <RNTextInput
                style={styles.fieldInput}
                value={baseSalary}
                onChangeText={(text) => setBaseSalary(formatRupiah(text))}
                placeholder="Contoh: Rp 3.500.000"
                placeholderTextColor="#CBD5E1"
                keyboardType="numeric"
              />
            </View>
          </View>

          <View style={{ flexDirection: isTablet ? 'row' : 'column', gap: 8 }}>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1 : undefined }]}>
              <Text style={styles.fieldLabel}>Tunjangan Makan</Text>
              <RNTextInput
                style={styles.fieldInput}
                value={mealAllowance}
                onChangeText={(text) => setMealAllowance(formatRupiah(text))}
                placeholder="Rp 0"
                placeholderTextColor="#CBD5E1"
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1 : undefined }]}>
              <Text style={styles.fieldLabel}>Tunj. Transport</Text>
              <RNTextInput
                style={styles.fieldInput}
                value={transportAllowance}
                onChangeText={(text) => setTransportAllowance(formatRupiah(text))}
                placeholder="Rp 0"
                placeholderTextColor="#CBD5E1"
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1 : undefined }]}>
              <Text style={styles.fieldLabel}>Tunj. Harian</Text>
              <RNTextInput
                style={styles.fieldInput}
                value={dailyAllowance}
                onChangeText={(text) => setDailyAllowance(formatRupiah(text))}
                placeholder="Rp 0"
                placeholderTextColor="#CBD5E1"
                keyboardType="numeric"
              />
            </View>
          </View>

          <View style={{ flexDirection: isTablet ? 'row' : 'column', gap: 10 }}>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1.2 : undefined }]}>
              <Text style={styles.fieldLabel}>Nama Bank</Text>
              <RNTextInput
                style={styles.fieldInput}
                value={bankName}
                onChangeText={setBankName}
                placeholder="BCA, Mandiri..."
                placeholderTextColor="#CBD5E1"
              />
            </View>
            <View style={[styles.fieldBlock, { flex: isTablet ? 1.5 : undefined }]}>
              <Text style={styles.fieldLabel}>Nomor Rekening</Text>
              <RNTextInput
                style={styles.fieldInput}
                value={bankAccount}
                onChangeText={setBankAccount}
                placeholder="1234567..."
                placeholderTextColor="#CBD5E1"
                keyboardType="numeric"
              />
            </View>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Nama Pemilik Rekening</Text>
            <RNTextInput
              style={styles.fieldInput}
              value={bankHolder}
              onChangeText={setBankHolder}
              placeholder="Sesuai buku tabungan..."
              placeholderTextColor="#CBD5E1"
            />
          </View>

          <Divider style={{ marginVertical: 18, backgroundColor: '#F0E5DE' }} />

          {/* ATTENDANCE REQUIREMENT TOGGLE */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1E293B' }}>Wajibkan Absensi Harian</Text>
              <Text style={{ fontSize: 11, color: activePlan && !activePlan.has_attendance ? '#EF4444' : '#64748B', marginTop: 2 }}>
                {activePlan && !activePlan.has_attendance 
                  ? 'Fitur Absensi tidak tersedia di paket langganan Anda. Silakan upgrade paket.' 
                  : 'Karyawan harus melakukan clock-in/out harian (Default: Tidak wajib).'}
              </Text>
            </View>
            <Switch
              value={requireAttendance}
              onValueChange={setRequireAttendance}
              trackColor={{ false: '#E2E8F0', true: '#FCDAD0' }}
              thumbColor={requireAttendance ? '#f06209' : '#94A3B8'}
              disabled={activePlan ? !activePlan.has_attendance : false}
            />
          </View>

          <Divider style={{ marginVertical: 18, backgroundColor: '#F0E5DE' }} />

          {/* SECTION 4: LOGIN KASIR ACCOUNT */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={[styles.dialogSectionTitle, { marginBottom: 0 }]}>Akses Fitur Karyawan</Text>
            <Switch
              value={createLogin}
              onValueChange={setCreateLogin}
              trackColor={{ false: '#E2E8F0', true: '#FCDAD0' }}
              thumbColor={createLogin ? '#f06209' : '#94A3B8'}
            />
          </View>

          {createLogin && (
            <View style={{ backgroundColor: '#FAF5F1', borderRadius: 16, padding: 16, borderWidth: 1.2, borderColor: '#E6D8CE', marginBottom: 20 }}>
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Email Login</Text>
                <RNTextInput
                  style={styles.fieldInput}
                  value={loginEmail}
                  onChangeText={setLoginEmail}
                  placeholder="kasir@toko.com"
                  placeholderTextColor="#CBD5E1"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Password Login (min. 6 karakter)</Text>
                <RNTextInput
                  style={styles.fieldInput}
                  value={loginPassword}
                  onChangeText={setLoginPassword}
                  placeholder="******"
                  placeholderTextColor="#CBD5E1"
                  secureTextEntry
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={[styles.fieldBlock, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>PIN Otorisasi Kasir (6 digit)</Text>
                  <RNTextInput
                    style={styles.fieldInput}
                    value={loginPin}
                    onChangeText={setLoginPin}
                    placeholder="123456"
                    placeholderTextColor="#CBD5E1"
                    keyboardType="numeric"
                    maxLength={6}
                  />
                </View>
              </View>

              <View style={{ height: 1, backgroundColor: '#E6D8CE', marginVertical: 12 }} />

              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Izin Akses Aplikasi (Mobile)</Text>
                <View style={{ marginTop: 8, gap: 14 }}>
                  {PERMISSION_GROUPS.map((group, gIdx) => (
                    <View key={gIdx} style={{ marginBottom: 4 }}>
                      {gIdx > 0 && <View style={{ height: 1.2, backgroundColor: '#E6D8CE', marginVertical: 12 }} />}
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#f06209', marginBottom: 8, letterSpacing: 0.3 }}>
                        {group.title.toUpperCase()}
                      </Text>
                      <View style={{ gap: 8 }}>
                        {group.items.map((perm) => {
                          const isChecked = permissions.includes(perm.key);
                          return (
                            <TouchableOpacity
                              key={perm.key}
                              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4 }}
                              onPress={() => togglePermission(perm.key)}
                              activeOpacity={0.8}
                            >
                              <MaterialCommunityIcons
                                name={isChecked ? "checkbox-marked" : "checkbox-blank-outline"}
                                size={22}
                                color={isChecked ? "#f06209" : "#8A7A71"}
                                style={{ marginRight: 8 }}
                              />
                              <Text style={{ fontSize: 14, color: '#2A1C15', fontWeight: '500' }}>{perm.label}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          )}

          {/* Action Row */}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10, marginBottom: 40 }}>
            <Button
              mode="outlined"
              textColor="#8A7A71"
              style={{ flex: 1, borderRadius: 12, borderColor: '#E6D8CE' }}
              onPress={() => setViewMode('list')}
            >
              Batal
            </Button>
            <Button
              mode="contained"
              buttonColor="#f06209"
              textColor="#FFF"
              style={{ flex: 1.5, borderRadius: 12 }}
              onPress={handleSaveEmployee}
              loading={saving}
              disabled={saving}
            >
              Simpan Karyawan
            </Button>
          </View>
        </ScrollView>
      )}

      {/* PORTAL FOR DIALOGS */}
      <Portal>
        {/* EMPLOYEE DETAILS DIALOG */}
        <Dialog visible={detailVisible} onDismiss={() => setDetailVisible(false)} style={styles.dialog}>
          {selectedEmployee && (
            <View style={{ paddingVertical: 10 }}>
              <View style={{ paddingHorizontal: 20, paddingVertical: 12, alignItems: 'center' }}>
                <Avatar.Text
                  size={52}
                  label={selectedEmployee.name.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                  style={{ backgroundColor: '#FEF0ED', marginBottom: 8 }}
                  color="#f06209"
                />
                <Text style={styles.dialogTitle}>{selectedEmployee.name}</Text>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#8A7A71', marginTop: 2 }}>
                  {selectedEmployee.employee_code ?? 'STAF-POS'} • {selectedEmployee.position ?? 'Kasir'}
                </Text>
              </View>

              <ScrollView style={{ maxHeight: 300, paddingHorizontal: 20 }} showsVerticalScrollIndicator={false}>
                {/* Details layout structured like a salary receipt */}
                <Text style={styles.dialogSectionTitle}>Detail Pekerjaan</Text>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Departemen</Text>
                  <Text style={styles.detailValue}>{selectedEmployee.department ?? 'Operasional'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Tipe Kontrak</Text>
                  <Text style={styles.detailValue}>
                    {selectedEmployee.employment_type === 'permanent' ? 'Tetap' :
                     selectedEmployee.employment_type === 'contract' ? 'Kontrak' :
                     selectedEmployee.employment_type === 'parttime' ? 'Part-Time' : 'Magang'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Penempatan Cabang</Text>
                  <Text style={styles.detailValue}>{selectedEmployee.branch?.name || 'Cabang Utama'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Tanggal Gabung</Text>
                  <Text style={styles.detailValue}>{selectedEmployee.join_date ?? '-'}</Text>
                </View>

                <Divider style={styles.dialogDivider} />

                <Text style={styles.dialogSectionTitle}>Gaji & Tunjangan</Text>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Gaji Pokok</Text>
                  <Text style={[styles.detailValue, { color: BRAND }]}>{fmt(selectedEmployee.base_salary)}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Tunjangan Makan</Text>
                  <Text style={styles.detailValue}>{fmt(selectedEmployee.meal_allowance ?? 0)}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Tunjangan Transport</Text>
                  <Text style={styles.detailValue}>{fmt(selectedEmployee.transport_allowance ?? 0)}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Tunjangan Harian</Text>
                  <Text style={styles.detailValue}>{fmt(selectedEmployee.daily_allowance ?? 0)}</Text>
                </View>

                <Divider style={styles.dialogDivider} />

                <Text style={styles.dialogSectionTitle}>Rekening Pembayaran</Text>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Nama Bank</Text>
                  <Text style={styles.detailValue}>{selectedEmployee.bank_name ?? '-'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>No. Rekening</Text>
                  <Text style={styles.detailValue}>{selectedEmployee.bank_account ?? '-'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Nama Pemilik</Text>
                  <Text style={styles.detailValue}>{selectedEmployee.bank_holder ?? '-'}</Text>
                </View>

                {selectedEmployee.user && (
                  <>
                    <Divider style={styles.dialogDivider} />
                    <Text style={styles.dialogSectionTitle}>Akses Fitur Karyawan</Text>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Email Login</Text>
                      <Text style={styles.detailValue}>{selectedEmployee.user.email}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>PIN Otorisasi</Text>
                      <Text style={styles.detailValue}>{selectedEmployee.user.pin ?? 'Belum diset'}</Text>
                    </View>
                  </>
                )}
              </ScrollView>

              <View style={{ paddingHorizontal: 20, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#F0E5DE', alignItems: 'center' }}>
                <Button mode="contained" buttonColor="#f06209" textColor="#FFF" onPress={() => setDetailVisible(false)} style={{ width: '100%', borderRadius: 12 }}>
                  Tutup Slip Detail
                </Button>
              </View>
            </View>
          )}
        </Dialog>

        {/* POSITION PICKER MODAL */}
        <Dialog
          visible={positionPickerVisible}
          onDismiss={() => setPositionPickerVisible(false)}
          style={{ backgroundColor: '#FFF', borderRadius: 20, maxHeight: '80%' }}
        >
          <View style={{ paddingVertical: 10, maxHeight: '80%' }}>
            <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
              <Text style={styles.dialogTitle}>Pilih Jabatan</Text>
            </View>
            <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
              <View style={[styles.customSearchContainer, { marginBottom: 0 }]}>
                <MaterialCommunityIcons name="magnify" size={18} color="#8A7A71" />
                <RNTextInput
                  style={[styles.customSearchInput, { fontSize: 13 }]}
                  placeholder="Cari jabatan..."
                  placeholderTextColor="#A89A90"
                  value={posSearchQuery}
                  onChangeText={setPosSearchQuery}
                />
              </View>
            </View>
            <ScrollView style={{ paddingHorizontal: 20 }} showsVerticalScrollIndicator={false}>
              {/* Option: manual entry */}
              <TouchableOpacity
                style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', flexDirection: 'row', alignItems: 'center', gap: 10 }}
                onPress={() => {
                  setPosSearchQuery('');
                  setPositionPickerVisible(false);
                  setIsManualPosition(true);
                }}
              >
                <MaterialCommunityIcons name="pencil-outline" size={18} color="#94A3B8" />
                <Text style={{ fontSize: 13, color: '#64748B', fontStyle: 'italic' }}>Ketik jabatan manual...</Text>
              </TouchableOpacity>
              {jobPositions
                .filter(p => p.name?.toLowerCase().includes(posSearchQuery.toLowerCase()))
                .map((pos) => (
                  <TouchableOpacity
                    key={pos.id}
                    style={[
                      { paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
                    ]}
                    onPress={() => {
                      setPosition(pos.name);
                      setPosSearchQuery('');
                      setPositionPickerVisible(false);
                    }}
                    activeOpacity={0.75}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: position === pos.name ? '#f06209' : '#1E293B' }}>
                      {pos.name}
                    </Text>
                    {position === pos.name && (
                      <MaterialCommunityIcons name="check-circle" size={18} color="#f06209" />
                    )}
                  </TouchableOpacity>
                ))}
              {jobPositions.filter(p => p.name?.toLowerCase().includes(posSearchQuery.toLowerCase())).length === 0 && (
                <Text style={{ textAlign: 'center', color: '#94A3B8', marginVertical: 20, fontSize: 13 }}>
                  Jabatan tidak ditemukan. Gunakan input manual atau tambah di tab Jabatan.
                </Text>
              )}
              <View style={{ height: 20 }} />
            </ScrollView>
          </View>
        </Dialog>

        {/* POSITION CRUD MODAL */}
        <Dialog
          visible={posModalVisible}
          onDismiss={() => setPosModalVisible(false)}
          style={{ backgroundColor: '#FFF', borderRadius: 20 }}
        >
          <View style={{ paddingVertical: 16 }}>
            <View style={{ paddingHorizontal: 20, marginBottom: 16 }}>
              <Text style={styles.dialogTitle}>
                {editingPosition ? 'Edit Jabatan' : 'Tambah Jabatan Baru'}
              </Text>
            </View>
            <View style={{ paddingHorizontal: 20 }}>
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Nama Jabatan *</Text>
                <RNTextInput
                  style={styles.fieldInput}
                  value={posName}
                  onChangeText={setPosName}
                  placeholder="Contoh: Kasir, Supervisor, Manager"
                  placeholderTextColor="#CBD5E1"
                />
              </View>
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>Deskripsi (Opsional)</Text>
                <RNTextInput
                  style={[styles.fieldInput, { height: 70, textAlignVertical: 'top', paddingTop: 10 }]}
                  value={posDescription}
                  onChangeText={setPosDescription}
                  placeholder="Deskripsi singkat tentang jabatan ini..."
                  placeholderTextColor="#CBD5E1"
                  multiline
                />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 10 }}>
              <TouchableOpacity
                style={{ flex: 1, height: 46, borderRadius: 12, borderWidth: 1.5, borderColor: '#E6D8CE', alignItems: 'center', justifyContent: 'center' }}
                onPress={() => setPosModalVisible(false)}
              >
                <Text style={{ fontWeight: '700', color: '#8A7A71' }}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1.5, height: 46, borderRadius: 12, backgroundColor: '#f06209', alignItems: 'center', justifyContent: 'center', opacity: posSaving ? 0.6 : 1 }}
                onPress={savePosModal}
                disabled={posSaving}
              >
                {posSaving ? (
                  <ActivityIndicator size={16} color="#FFF" />
                ) : (
                  <Text style={{ fontWeight: '800', color: '#FFF' }}>
                    {editingPosition ? 'Simpan Perubahan' : 'Tambah Jabatan'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Dialog>

        {/* ATTENDANCE SETTINGS MODAL */}
        <Dialog
          visible={attSettingsModalVisible}
          onDismiss={() => setAttSettingsModalVisible(false)}
          style={{ backgroundColor: '#FFF', borderRadius: 20 }}
        >
          <View style={{ paddingVertical: 16 }}>
            <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
              <Text style={styles.dialogTitle}>Aturan Presensi Karyawan</Text>
              <Text style={{ fontSize: 13, color: '#64748B', marginTop: 4 }}>
                Atur persyaratan absensi bagi karyawan toko Anda. Pengaturan ini disinkronkan langsung dengan Web Panel dan Aplikasi Kasir.
              </Text>
            </View>

            {loadingAttSettings ? (
              <View style={{ padding: 30, alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator size="large" color={BRAND} />
                <Text style={{ marginTop: 10, color: '#64748B', fontSize: 13 }}>Memuat pengaturan...</Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 350, paddingHorizontal: 20 }} showsVerticalScrollIndicator={true}>
                <View style={{ gap: 16, marginVertical: 8 }}>
                  {/* GPS Requirement */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
                    <View style={{ flex: 1, paddingRight: 16 }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#1E293B' }}>Wajibkan Lokasi GPS</Text>
                      <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                        Karyawan harus berada di lokasi toko dan mengizinkan akses GPS saat melakukan absensi.
                      </Text>
                    </View>
                    <Switch
                      value={attendanceRequireLocation}
                      onValueChange={setAttendanceRequireLocation}
                      trackColor={{ false: '#E2E8F0', true: BRAND }}
                      thumbColor={Platform.OS === 'ios' ? undefined : '#FFFFFF'}
                    />
                  </View>

                  {attendanceRequireLocation && (
                    <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 10 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>Lokasi Koordinat Toko</Text>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 10, color: '#64748B', marginBottom: 4 }}>Latitude</Text>
                          <RNTextInput
                            style={[styles.fieldInput, { height: 38, paddingVertical: 4, marginVertical: 0 }]}
                            value={attendanceLocationLat}
                            onChangeText={setAttendanceLocationLat}
                            placeholder="Contoh: -6.2088"
                            keyboardType="numeric"
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 10, color: '#64748B', marginBottom: 4 }}>Longitude</Text>
                          <RNTextInput
                            style={[styles.fieldInput, { height: 38, paddingVertical: 4, marginVertical: 0 }]}
                            value={attendanceLocationLng}
                            onChangeText={setAttendanceLocationLng}
                            placeholder="Contoh: 106.8456"
                            keyboardType="numeric"
                          />
                        </View>
                      </View>

                      <TouchableOpacity
                        onPress={handleGetCurrentLocation}
                        disabled={gettingLocation}
                        style={{
                          backgroundColor: '#FFF',
                          borderWidth: 1,
                          borderColor: BRAND,
                          borderRadius: 8,
                          height: 36,
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexDirection: 'row',
                          gap: 6,
                          marginTop: 4
                        }}
                      >
                        {gettingLocation ? (
                          <ActivityIndicator size="small" color={BRAND} />
                        ) : (
                          <>
                            <MaterialCommunityIcons name="map-marker-radius-outline" size={16} color={BRAND} />
                            <Text style={{ fontSize: 11, fontWeight: 'bold', color: BRAND }}>Gunakan Lokasi GPS Saya Saat Ini</Text>
                          </>
                        )}
                      </TouchableOpacity>

                      <View>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 }}>Radius Toleransi (Meter)</Text>
                        <RNTextInput
                          style={[styles.fieldInput, { height: 38, paddingVertical: 4, marginVertical: 0 }]}
                          value={attendanceLocationRadius}
                          onChangeText={setAttendanceLocationRadius}
                          placeholder="Default: 100"
                          keyboardType="numeric"
                        />
                      </View>
                    </View>
                  )}

                  <Divider style={{ backgroundColor: '#E2E8F0' }} />

                  {/* Selfie Requirement */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
                    <View style={{ flex: 1, paddingRight: 16 }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#1E293B' }}>Wajibkan Foto Selfie</Text>
                      <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                        Karyawan wajib mengambil foto wajah (selfie) sebelum dapat melakukan clock-in atau clock-out.
                      </Text>
                    </View>
                    <Switch
                      value={attendanceRequireSelfie}
                      onValueChange={setAttendanceRequireSelfie}
                      trackColor={{ false: '#E2E8F0', true: BRAND }}
                      thumbColor={Platform.OS === 'ios' ? undefined : '#FFFFFF'}
                    />
                  </View>

                  <Divider style={{ backgroundColor: '#E2E8F0' }} />

                  {/* Clock-In Time Limit Toggle */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
                    <View style={{ flex: 1, paddingRight: 16 }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#1E293B' }}>Batasi Jam Mulai & Tutup Absen</Text>
                      <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                        Karyawan hanya diizinkan melakukan absensi masuk & keluar pada jam yang ditentukan.
                      </Text>
                    </View>
                    <Switch
                      value={attendanceClockInEnabled}
                      onValueChange={setAttendanceClockInEnabled}
                      trackColor={{ false: '#E2E8F0', true: BRAND }}
                      thumbColor={Platform.OS === 'ios' ? undefined : '#FFFFFF'}
                    />
                  </View>

                  {attendanceClockInEnabled && (
                    <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 10 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>Batas Waktu Absen Masuk (Clock In)</Text>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 10, color: '#64748B', marginBottom: 4 }}>Jam Mulai</Text>
                          <RNTextInput
                            style={[styles.fieldInput, { height: 38, paddingVertical: 4, marginVertical: 0 }]}
                            value={attendanceClockInStart}
                            onChangeText={setAttendanceClockInStart}
                            placeholder="07:00"
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 10, color: '#64748B', marginBottom: 4 }}>Jam Tutup</Text>
                          <RNTextInput
                            style={[styles.fieldInput, { height: 38, paddingVertical: 4, marginVertical: 0 }]}
                            value={attendanceClockInEnd}
                            onChangeText={setAttendanceClockInEnd}
                            placeholder="10:00"
                          />
                        </View>
                      </View>

                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 6 }}>Batas Waktu Absen Keluar (Clock Out)</Text>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 10, color: '#64748B', marginBottom: 4 }}>Jam Mulai</Text>
                          <RNTextInput
                            style={[styles.fieldInput, { height: 38, paddingVertical: 4, marginVertical: 0 }]}
                            value={attendanceClockOutStart}
                            onChangeText={setAttendanceClockOutStart}
                            placeholder="16:00"
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 10, color: '#64748B', marginBottom: 4 }}>Jam Tutup</Text>
                          <RNTextInput
                            style={[styles.fieldInput, { height: 38, paddingVertical: 4, marginVertical: 0 }]}
                            value={attendanceClockOutEnd}
                            onChangeText={setAttendanceClockOutEnd}
                            placeholder="20:00"
                          />
                        </View>
                      </View>
                    </View>
                  )}
                </View>
              </ScrollView>
            )}

            <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 16 }}>
              <TouchableOpacity
                style={{ flex: 1, height: 46, borderRadius: 12, borderWidth: 1.5, borderColor: '#E6D8CE', alignItems: 'center', justifyContent: 'center' }}
                onPress={() => setAttSettingsModalVisible(false)}
                disabled={savingAttSettings}
              >
                <Text style={{ fontWeight: '700', color: '#8A7A71' }}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1.5, height: 46, borderRadius: 12, backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center', opacity: savingAttSettings ? 0.6 : 1 }}
                onPress={handleSaveAttendanceSettings}
                disabled={savingAttSettings || loadingAttSettings}
              >
                {savingAttSettings ? (
                  <ActivityIndicator size={16} color="#FFF" />
                ) : (
                  <Text style={{ fontWeight: '800', color: '#FFF' }}>Simpan Aturan</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Dialog>

        {/* SELFIE VIEW MODAL */}
        <Modal
          visible={!!selectedSelfieUrl}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setSelectedSelfieUrl(null)}
        >
          <View style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.6)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 20
          }}>
            <View style={{
              width: '100%',
              maxWidth: 320,
              backgroundColor: '#FFFFFF',
              borderRadius: 24,
              overflow: 'hidden',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.25,
              shadowRadius: 10,
              elevation: 10
            }}>
              {/* Header */}
              <View style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingHorizontal: 20,
                paddingTop: 18,
                paddingBottom: 12
              }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#2A1C15' }}>Foto Selfie Absensi</Text>
                <TouchableOpacity
                  onPress={() => setSelectedSelfieUrl(null)}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: '#F3F4F6',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <MaterialCommunityIcons name="close" size={16} color="#8A7A71" />
                </TouchableOpacity>
              </View>

              {/* Photo Area */}
              <View style={{ paddingHorizontal: 20, paddingBottom: 20 }}>
                <View style={{
                  borderRadius: 16,
                  overflow: 'hidden',
                  backgroundColor: '#F3F4F6',
                  borderWidth: 1.5,
                  borderColor: '#E6D8CE'
                }}>
                  {selectedSelfieUrl && (
                    <RNImage
                      source={{ uri: selectedSelfieUrl }}
                      style={{ width: '100%', height: 340 }}
                      resizeMode="cover"
                    />
                  )}
                </View>
              </View>
            </View>
          </View>
        </Modal>
      </Portal>

      {/* SNACKBAR */}
      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={3000}
        style={{ backgroundColor: '#2A1C15', borderRadius: 12 }}
      >
        {snackbarMessage}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG },
  whiteHeader: {
    height: Platform.OS === 'ios' ? 100 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 56 : 80),
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 44 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 4 : 28),
    borderBottomWidth: 1,
    borderBottomColor: '#F0E5DE' },
  whiteHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#f06209',
    textAlign: 'center' },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20 },
  listSubHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F0E5DE' },
  customSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    paddingHorizontal: 12,
    height: 44 },
  customSearchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#2D1910' },
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 16 },
  loaderContainer: {
    paddingVertical: 40,
    alignItems: 'center' },
  loaderText: {
    marginTop: 12,
    color: '#8A7A71',
    fontWeight: '600' },
  emptyCard: {
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderColor: '#E6D8CE',
    borderStyle: 'dashed',
    borderWidth: 1.5,
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center' },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#5C4A41',
    marginTop: 12 },
  emptySubtitle: {
    fontSize: 12,
    color: '#8A7A71',
    marginTop: 4,
    fontWeight: '500',
    textAlign: 'center',
    paddingHorizontal: 20 },
  mockupCard: {
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    marginBottom: 12,
    overflow: 'hidden' },
  mockupCardPressable: {
    flexDirection: 'row',
    padding: 14,
    justifyContent: 'space-between',
    alignItems: 'center' },
  mockupCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1 },
  mockupDetails: {
    marginLeft: 12,
    flex: 1 },
  mockupName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1C15' },
  mockupSku: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8A7A71',
    marginTop: 2 },
  mockupCardRight: {
    alignItems: 'flex-end',
    justifyContent: 'center' },
  mockupPrice: {
    fontSize: 13,
    fontWeight: '800' },
  mockupStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6 },
  mockupStatusText: {
    fontWeight: '800' },
  cardFooterDivider: {
    height: 1,
    backgroundColor: '#FAF5F1' },
  cardFooterRow: {
    flexDirection: 'row',
    backgroundColor: '#FAF5F1',
    paddingVertical: 8,
    paddingHorizontal: 14,
    justifyContent: 'space-between',
    alignItems: 'center' },
  chipFilter: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    backgroundColor: '#FFFFFF' },
  chipFilterText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#8A7A71' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    paddingHorizontal: 16,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#f06209',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65 },
  // Form Styling
  fieldBlock: {
    marginBottom: 14 },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 6 },
  fieldInput: {
    height: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 13,
    fontWeight: '700',
    color: '#2A1C15' },
  periodButton: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#FFFFFF' },
  periodButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#8A7A71' },
  // Dialog Styling
  dialog: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    maxHeight: '80%' },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    color: '#2A1C15' },
  dialogSectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#f06209',
    marginBottom: 10,
    marginTop: 6,
    letterSpacing: 0.5 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6 },
  detailLabel: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '600' },
  detailValue: {
    fontSize: 12,
    color: '#2A1C15',
    fontWeight: '700' },
  dialogDivider: {
    marginVertical: 10,
    backgroundColor: '#F0E5DE' },
  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F1F5F9' },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: '#E2E8F0' },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    height: 34,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6 },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2 },
  tabLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B' },
  tabLabelActive: {
    color: '#f06209',
    fontWeight: '800' } });
