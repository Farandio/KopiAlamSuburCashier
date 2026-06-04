import React, { useState, useEffect } from 'react';
import tenantService from '../services/tenantService';
import userService from '../services/userService';
import outletService from '../services/outletService';
import printerService from '../services/printerService';
import discountService from '../services/discountService';
import customerService from '../services/customerService';
import { 
  Store, 
  MapPin, 
  Phone, 
  CreditCard, 
  Save, 
  Loader2, 
  CheckCircle2,
  Building2,
  QrCode,
  DollarSign,
  Printer,
  FileText,
  Trash2,
  AlertTriangle,
  X,
  Users,
  User,
  UserPlus,
  Shield,
  Key,
  Plus,
  Edit2,
  Crown,
  Upload,
  Image,
  Banknote,
  Eye,
  Camera,
  ToggleLeft,
  ToggleRight,
  Bluetooth,
  Usb,
  Unplug,
  TestTube,
  Receipt,
  Percent,
  Tag,
  UserCircle,
  ChevronRight,
  RefreshCw
} from 'lucide-react';

const TABS = [
  { id: 'bisnis', label: 'Bisnis', icon: 'Store' },
  { id: 'pembayaran', label: 'Pembayaran', icon: 'Banknote' },
  { id: 'printer', label: 'Printer', icon: 'Printer' },
  { id: 'pengguna', label: 'Pengguna', icon: 'Users' },
  { id: 'pelanggan', label: 'Pelanggan', icon: 'UserCircle' },
  { id: 'diskon', label: 'Diskon', icon: 'Tag' },
  { id: 'langganan', label: 'Langganan', icon: 'Crown' },
];

const TAB_ICONS = { Store, Banknote, Printer, Users, Crown, Tag, UserCircle };

const SettingsPage = () => {
  const [activeTab, setActiveTab] = useState('bisnis');
  const [settings, setSettings] = useState({
    name: '', address: '', phone: '', tax_rate: 0, currency: 'IDR', bank_name: '', bank_account_name: '', bank_account_number: '', qris_enabled: 1, qris_image_url: '', auto_print: 0, logo_url: '', receipt_footer: 'Terima Kasih', receipt_paper_size: '58mm'
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // User Management
  const [users, setUsers] = useState([]);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'cashier' });

  // Outlet Management
  const [outlets, setOutlets] = useState([]);
  const [showAddOutlet, setShowAddOutlet] = useState(false);
  const [newOutlet, setNewOutlet] = useState({ name: '', address: '', phone: '' });
  const [editingOutlet, setEditingOutlet] = useState(null);

  // Danger Zone
  const [showDangerModal, setShowDangerModal] = useState(false);
  const [dangerAction, setDangerAction] = useState(null);
  const [confirmText, setConfirmText] = useState('');

  // QRIS Upload
  const [uploadingQris, setUploadingQris] = useState(false);
  const [qrisPreview, setQrisPreview] = useState(null);

  // Logo Upload
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);

  // Printer
  const [printerStatus, setPrinterStatus] = useState(printerService.getStatus());
  const [connectingPrinter, setConnectingPrinter] = useState(false);
  const [showConnectPrinterModal, setShowConnectPrinterModal] = useState(false);
  
  // Native Bluetooth Scanner
  const [showBluetoothScannerModal, setShowBluetoothScannerModal] = useState(false);
  const [btDevices, setBtDevices] = useState([]);
  const [pairedBtDevices, setPairedBtDevices] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');

  useEffect(() => {
    const unsub = printerService.onStatusChange(setPrinterStatus);
    return unsub;
  }, []);

  const handleScanBluetooth = async () => {
    setIsScanning(true);
    setScanError('');
    setBtDevices([]);
    try {
      const paired = await printerService.getPairedBluetooth();
      setPairedBtDevices(paired);
      const scanned = await printerService.scanBluetooth();
      setBtDevices(scanned);
    } catch (err) {
      setScanError(err.message || 'Gagal memindai perangkat Bluetooth. Pastikan Bluetooth aktif dan izin telah diberikan.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleConnectNativeBluetooth = async (device) => {
    setConnectingPrinter(true);
    try {
      await printerService.connectNativeBluetooth(device.id || device.address, device.name);
      setShowBluetoothScannerModal(false);
    } catch (e) {
      alert(e.message);
    } finally {
      setConnectingPrinter(false);
    }
  };

  // Discounts
  const [discounts, setDiscounts] = useState([]);
  const [showAddDiscount, setShowAddDiscount] = useState(false);
  const [newDiscount, setNewDiscount] = useState({ name: '', type: 'percentage', value: '', is_active: true });
  const [editingDiscount, setEditingDiscount] = useState(null);

  // Customers
  const [customers, setCustomers] = useState([]);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', email: '', address: '', city: '', birth_date: '', gender: '', customer_type: 'Regular', notes: '', is_active: true });
  const [editingCustomer, setEditingCustomer] = useState(null);

  // Subscription
  const [licenseKey, setLicenseKey] = useState('');
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    fetchSettings();
    fetchUsers();
    fetchOutlets();
    fetchDiscounts();
    fetchCustomers();
  }, []);

  const handleActivateKey = async (e) => {
    e.preventDefault();
    if (!licenseKey) return;
    setActivating(true);
    try {
        const res = await tenantService.activateKey(licenseKey);
        alert(res.message);
        setLicenseKey('');
        fetchSettings();
        window.location.reload();
    } catch (err) {
        alert(err.response?.data?.error || 'Gagal aktivasi');
    } finally {
        setActivating(false);
    }
  };

  const fetchSettings = async () => {
    try { 
      const data = await tenantService.getSettings(); 
      if (data) {
        setSettings(data);
      } else {
        setSettings({ name: '', address: '', phone: '', tax_rate: 0, currency: 'IDR', bank_name: '', bank_account_name: '', bank_account_number: '', qris_enabled: 1, qris_image_url: '', auto_print: 0, logo_url: '', receipt_footer: 'Terima Kasih', receipt_paper_size: '58mm' });
      }
    } catch (err) {} finally { setLoading(false); }
  };

  const fetchUsers = async () => { 
    try { 
      const data = await userService.getUsers(); 
      setUsers(Array.isArray(data) ? data : []); 
    } catch (err) {
      setUsers([]);
    } 
  };

  const fetchOutlets = async () => { 
    try { 
      const data = await outletService.getOutlets(); 
      setOutlets(Array.isArray(data) ? data : []); 
    } catch (err) {
      setOutlets([]);
    } 
  };

  const fetchDiscounts = async () => {
    try { const data = await discountService.getDiscounts(); setDiscounts(data); } catch(e) { setDiscounts([]); }
  };

  const fetchCustomers = async () => {
    try { const data = await customerService.getCustomers(); setCustomers(data); } catch(e) { setCustomers([]); }
  };

  const handleAddDiscount = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...newDiscount, value: parseFloat(newDiscount.value) };
      if (editingDiscount) {
        await discountService.updateDiscount(editingDiscount.id, payload);
      } else {
        await discountService.addDiscount(payload);
      }
      setNewDiscount({ name: '', type: 'percentage', value: '', is_active: true });
      setShowAddDiscount(false);
      setEditingDiscount(null);
      fetchDiscounts();
      setShowSuccess(true); setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) { alert('Gagal menyimpan diskon: ' + (err.message || '')); }
  };

  const handleDeleteDiscount = async (id) => {
    if (!window.confirm('Hapus diskon ini?')) return;
    try { await discountService.deleteDiscount(id); fetchDiscounts(); } catch(e) { alert('Gagal menghapus diskon'); }
  };

  const handleToggleDiscount = async (disc) => {
    try { await discountService.updateDiscount(disc.id, { is_active: !disc.is_active }); fetchDiscounts(); } catch(e) { alert('Gagal mengubah status'); }
  };

  const handleAddCustomer = async (e) => {
    e.preventDefault();
    try {
      if (editingCustomer) {
        await customerService.updateCustomer(editingCustomer.id, newCustomer);
      } else {
        await customerService.addCustomer(newCustomer);
      }
      setShowAddCustomer(false);
      setNewCustomer({ name: '', phone: '', email: '', address: '', city: '', birth_date: '', gender: '', customer_type: 'Regular', notes: '', is_active: true });
      setEditingCustomer(null);
      fetchCustomers();
      setShowSuccess(true);
    } catch (err) {
      alert(err.message || 'Gagal menyimpan pelanggan');
    }
  };

  const toggleCustomerActive = async (id, currentStatus) => {
    try {
      await customerService.updateCustomer(id, { is_active: !currentStatus });
      fetchCustomers();
    } catch (err) {
      alert('Gagal mengubah status pelanggan');
    }
  };

  const handleDeleteCustomer = async (id) => {
    if (!window.confirm('Hapus pelanggan ini?')) return;
    try { 
        await customerService.deleteCustomer(id); 
        fetchCustomers(); 
        setShowSuccess(true);
    } catch (err) { 
        alert('Gagal menghapus pelanggan'); 
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    try { 
      await userService.addUser(newUser); 
      setNewUser({ name: '', email: '', password: '', role: 'cashier' }); 
      setShowAddUser(false); 
      fetchUsers(); 
      setShowSuccess(true); 
    } catch (err) { 
      alert(err.message || err.response?.data?.error || 'Gagal menambahkan karyawan'); 
    }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Hapus karyawan ini?')) return;
    try { 
        await userService.deleteUser(id); 
        fetchUsers(); 
        setShowSuccess(true);
    } catch (err) { 
        alert(err.message || err.response?.data?.error || 'Gagal menghapus user'); 
    }
  };

  const handleAddOutlet = async (e) => {
    e.preventDefault();
    try {
        if (editingOutlet) {
            await outletService.updateOutlet(editingOutlet.id, newOutlet);
        } else {
            await outletService.addOutlet(newOutlet);
        }
        setNewOutlet({ name: '', address: '', phone: '' });
        setShowAddOutlet(false);
        setEditingOutlet(null);
        fetchOutlets();
        setShowSuccess(true);
    } catch (err) { alert('Gagal memproses outlet'); }
  };

  const handleDeleteOutlet = async (id) => {
    if (!window.confirm('Hapus cabang ini? Data di dalamnya akan hilang!')) return;
    try { await outletService.deleteOutlet(id); fetchOutlets(); } catch (err) { alert(err.response?.data?.error); }
  };

  const handleUpgrade = async (planName, months) => {
    if (!window.confirm(`Upgrade ke paket ${planName}?`)) return;
    try {
        await tenantService.upgradeSubscription({ plan_name: planName, duration_months: months });
        fetchSettings();
        setShowSuccess(true);
        window.location.reload(); // To update sidebar too
    } catch (err) {
        alert('Gagal upgrade');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try { 
        await tenantService.updateSettings(settings); 
        setShowSuccess(true); 
        setTimeout(() => setShowSuccess(false), 3000); 
    } catch (err) {
        alert('Gagal menyimpan pengaturan');
    } finally { 
        setSaving(false); 
    }
  };

  const handleQrisUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('File harus berupa gambar (JPG/PNG)');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran file maksimal 5MB');
      return;
    }
    setUploadingQris(true);
    try {
      const url = await tenantService.uploadQrisImage(file);
      setSettings(prev => ({ ...prev, qris_image_url: url }));
      setQrisPreview(null);
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) {
      alert('Gagal upload gambar QRIS: ' + (err.message || 'Unknown error'));
    } finally {
      setUploadingQris(false);
    }
  };

  const handleDeleteQris = async () => {
    if (!window.confirm('Hapus gambar QRIS toko?')) return;
    setUploadingQris(true);
    try {
      await tenantService.deleteQrisImage(settings.qris_image_url);
      setSettings(prev => ({ ...prev, qris_image_url: null }));
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) {
      alert('Gagal menghapus gambar QRIS');
    } finally {
      setUploadingQris(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { alert('File harus berupa gambar'); return; }
    if (file.size > 2 * 1024 * 1024) { alert('Ukuran file maksimal 2MB'); return; }
    setUploadingLogo(true);
    try {
      const url = await tenantService.uploadLogo(file);
      setSettings(prev => ({ ...prev, logo_url: url }));
      setShowSuccess(true); setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) { alert('Gagal upload logo: ' + (err.message || '')); }
    finally { setUploadingLogo(false); }
  };

  const handleDeleteLogo = async () => {
    if (!window.confirm('Hapus logo struk?')) return;
    setUploadingLogo(true);
    try {
      await tenantService.deleteLogo(settings.logo_url);
      setSettings(prev => ({ ...prev, logo_url: null }));
      setShowSuccess(true); setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) { alert('Gagal menghapus logo'); }
    finally { setUploadingLogo(false); }
  };

  if (loading) return <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin text-primary" size={40} /></div>;

  return (
    <div className="max-w-4xl mx-auto pb-20 px-4">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Pengaturan</h1>
        <p className="text-theme-secondary text-sm">Kelola bisnis, pembayaran, dan perangkat</p>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 mb-8 overflow-x-auto pb-2 scrollbar-hide">
        {TABS.map(tab => {
          const Icon = TAB_ICONS[tab.icon];
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-bold whitespace-nowrap transition-all ${
              activeTab === tab.id ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-theme-surface-soft border border-theme-border-strong text-theme-muted hover:bg-theme-surface-strong'
            }`}>
              <Icon size={16} />{tab.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-8">
      {activeTab === 'bisnis' && (<>
        <form onSubmit={handleSubmit} className="space-y-8">
        <section className="glass-card p-8 space-y-6">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3"><Building2 className="text-accent" size={24} /><h2 className="text-xl font-bold">Manajemen Cabang (Outlet)</h2></div>
                <button type="button" onClick={() => { setEditingOutlet(null); setNewOutlet({ name: '', address: '', phone: '' }); setShowAddOutlet(true); }} className="flex items-center gap-2 text-sm font-bold text-accent hover:bg-accent/10 px-4 py-2 rounded-xl transition-all"><Plus size={18} /> Tambah Cabang</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {outlets.map(outlet => (
                    <div key={outlet.id} className="p-5 bg-theme-surface-soft border border-theme-border-strong rounded-2xl flex justify-between items-start group">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <p className="font-bold">{outlet.name}</p>
                                {outlet.is_main === 1 && <span className="text-[9px] bg-primary/20 text-primary px-2 py-0.5 rounded-full font-black uppercase tracking-tighter">Utama</span>}
                            </div>
                            <p className="text-xs text-theme-secondary flex items-center gap-1"><MapPin size={12} /> {outlet.address || 'Alamat belum diset'}</p>
                        </div>
                        <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                            <button type="button" onClick={() => { setEditingOutlet(outlet); setNewOutlet({ name: outlet.name, address: outlet.address, phone: outlet.phone }); setShowAddOutlet(true); }} className="p-2 text-theme-secondary hover:text-white"><Edit2 size={16} /></button>
                            {!outlet.is_main && <button type="button" onClick={() => handleDeleteOutlet(outlet.id)} className="p-2 text-theme-secondary hover:text-red-500"><Trash2 size={16} /></button>}
                        </div>
                    </div>
                ))}
            </div>
        </section>

        {/* Identitas Bisnis */}
        <section className="glass-card p-8 space-y-6">
          <div className="flex items-center gap-3 mb-2"><Store className="text-primary" size={24} /><h2 className="text-xl font-bold">Profil Bisnis</h2></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><label className="block text-sm font-medium text-theme-muted mb-2">Nama Bisnis Utama</label><input type="text" className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 focus:outline-none focus:border-primary" value={settings.name || ''} onChange={(e) => setSettings({...settings, name: e.target.value})} /></div>
            <div><label className="block text-sm font-medium text-theme-muted mb-2">No. Kontak Pusat</label><input type="text" className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 focus:outline-none focus:border-primary" value={settings.phone || ''} onChange={(e) => setSettings({...settings, phone: e.target.value})} /></div>
          </div>
        </section>

        <div className="flex justify-end"><button type="submit" disabled={saving} className="premium-button bg-primary text-white px-12 py-4">{saving ? <Loader2 className="animate-spin" /> : <Save size={20} />} Simpan Perubahan</button></div>
        </form>
      </>)}

      {/* ===== TAB: PEMBAYARAN ===== */}
      {activeTab === 'pembayaran' && (<>
        <form onSubmit={handleSubmit} className="space-y-8">
        <section className="glass-card p-8 space-y-6">
          <div className="flex items-center gap-3 mb-2"><Banknote className="text-green-400" size={24} /><h2 className="text-xl font-bold">Pengaturan Pembayaran</h2></div>
          <p className="text-sm text-theme-secondary -mt-4">Kelola rekening transfer dan gambar QRIS toko Anda</p>
          
          {/* Rekening Transfer */}
          <div className="p-6 bg-theme-surface-soft border border-theme-border-strong rounded-2xl space-y-5">
            <div className="flex items-center gap-2 mb-2">
              <CreditCard size={18} className="text-primary" />
              <h3 className="font-bold">Rekening Transfer Bank</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-theme-muted uppercase mb-2">Nama Bank</label>
                <input type="text" className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 focus:outline-none focus:border-primary" placeholder="BCA / BRI / Mandiri" value={settings.bank_name || ''} onChange={(e) => setSettings({...settings, bank_name: e.target.value})} />
              </div>
              <div>
                <label className="block text-xs font-bold text-theme-muted uppercase mb-2">Nomor Rekening</label>
                <input type="text" className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 focus:outline-none focus:border-primary font-mono tracking-wider" placeholder="1234567890" value={settings.bank_account_number || ''} onChange={(e) => setSettings({...settings, bank_account_number: e.target.value})} />
              </div>
              <div>
                <label className="block text-xs font-bold text-theme-muted uppercase mb-2">Atas Nama</label>
                <input type="text" className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 focus:outline-none focus:border-primary" placeholder="Nama Pemilik Rekening" value={settings.bank_account_name || ''} onChange={(e) => setSettings({...settings, bank_account_name: e.target.value})} />
              </div>
            </div>
            {settings.bank_account_number && (
              <div className="p-4 bg-primary/5 border border-primary/20 rounded-xl">
                <p className="text-[10px] uppercase font-bold text-primary mb-1">Preview Tampilan di Kasir</p>
                <p className="text-sm font-black">{settings.bank_name || '-'}</p>
                <p className="text-lg font-bold tracking-wider font-mono">{settings.bank_account_number}</p>
                <p className="text-xs text-theme-secondary">a.n {settings.bank_account_name || '-'}</p>
              </div>
            )}
          </div>

          {/* QRIS Image */}
          <div className="p-6 bg-theme-surface-soft border border-theme-border-strong rounded-2xl space-y-5">
            <div className="flex items-center gap-2 mb-2">
              <QrCode size={18} className="text-accent" />
              <h3 className="font-bold">Gambar QRIS Toko</h3>
            </div>
            <p className="text-xs text-theme-secondary">Upload gambar QR Code QRIS toko Anda. Gambar ini akan ditampilkan di halaman kasir saat pelanggan memilih pembayaran QRIS.</p>
            
            <div className="flex flex-col md:flex-row gap-6 items-start">
              {/* Preview */}
              <div className="w-48 h-48 bg-white rounded-2xl border-2 border-dashed border-theme-border-strong flex items-center justify-center overflow-hidden shrink-0">
                {settings.qris_image_url ? (
                  <img src={settings.qris_image_url} alt="QRIS Toko" className="w-full h-full object-contain p-2" />
                ) : (
                  <div className="text-center p-4">
                    <Image size={40} className="text-gray-300 mx-auto mb-2" />
                    <p className="text-[10px] text-theme-muted font-bold">Belum ada QRIS</p>
                  </div>
                )}
              </div>
              
              {/* Upload Controls */}
              <div className="flex-1 space-y-4">
                <label className="flex items-center gap-3 px-6 py-4 bg-primary/10 border border-primary/20 rounded-2xl cursor-pointer hover:bg-primary/20 transition-all group">
                  <input type="file" accept="image/*" className="hidden" onChange={handleQrisUpload} disabled={uploadingQris} />
                  {uploadingQris ? (
                    <Loader2 size={20} className="animate-spin text-primary" />
                  ) : (
                    <Upload size={20} className="text-primary group-hover:scale-110 transition-transform" />
                  )}
                  <div>
                    <p className="font-bold text-sm">{uploadingQris ? 'Mengupload...' : 'Upload Gambar QRIS'}</p>
                    <p className="text-[10px] text-theme-secondary">Format: JPG, PNG • Maks 5MB</p>
                  </div>
                </label>
                
                {settings.qris_image_url && (
                  <button 
                    type="button"
                    onClick={handleDeleteQris}
                    disabled={uploadingQris}
                    className="flex items-center gap-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 px-4 py-2 rounded-xl transition-all"
                  >
                    <Trash2 size={16} />
                    Hapus Gambar QRIS
                  </button>
                )}
                
                <div className="p-3 bg-yellow-500/5 border border-yellow-500/10 rounded-xl">
                  <p className="text-[10px] text-yellow-500/80 font-bold">💡 Tips: Screenshot QRIS dari aplikasi bank/e-wallet Anda, lalu upload di sini.</p>
                </div>
              </div>
            </div>
          </div>
        </section>
        <div className="flex justify-end"><button type="submit" disabled={saving} className="premium-button bg-primary text-white px-12 py-4">{saving ? <Loader2 className="animate-spin" /> : <Save size={20} />} Simpan Perubahan</button></div>
        </form>
      </>)}

      {/* ===== TAB: PRINTER ===== */}
      {activeTab === 'printer' && (<>
        <form onSubmit={handleSubmit} className="space-y-8">
        <section className="glass-card p-8 space-y-6">
          <div className="flex items-center gap-3 mb-2"><Printer className="text-blue-400" size={24} /><h2 className="text-xl font-bold">Kelola Printer & Struk</h2></div>
          <p className="text-sm text-theme-secondary -mt-4">Atur tampilan struk dan pengaturan cetak</p>

          {/* Status Printer */}
          <div className={`p-5 rounded-2xl border flex items-center justify-between ${printerStatus.connected ? 'bg-green-500/5 border-green-500/20' : 'bg-red-500/5 border-red-500/20'}`}>
            <div className="flex items-center gap-3">
              {printerStatus.connected ? (
                <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
                  {printerStatus.type === 'bluetooth' ? <Bluetooth size={20} className="text-green-500" /> : printerStatus.type === 'usb' ? <Usb size={20} className="text-green-500" /> : <Printer size={20} className="text-green-500" />}
                </div>
              ) : (
                <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center">
                  <Bluetooth size={20} className="text-red-400" />
                </div>
              )}
              <div>
                <p className="font-bold text-sm">Status Printer</p>
                {printerStatus.connected ? (
                  <p className="text-xs text-green-500 font-semibold">{printerStatus.name} ({printerStatus.type === 'bluetooth' ? 'Bluetooth' : printerStatus.type === 'usb' ? 'USB' : 'Sistem Bawaan'})</p>
                ) : (
                  <p className="text-xs text-red-400 font-semibold">Tidak Terhubung</p>
                )}
              </div>
            </div>
            {printerStatus.connected ? (
              <div className="flex gap-2">
                <button type="button" onClick={async () => {
                  try { await printerService.printTestPage(); } catch(e) { alert('Gagal test print: ' + e.message); }
                }} className="px-4 py-2.5 bg-green-500/10 text-green-500 rounded-xl text-xs font-bold hover:bg-green-500/20 transition-all flex items-center gap-2">
                  <TestTube size={14} /> Test Print
                </button>
                <button type="button" onClick={() => printerService.disconnect()} className="px-4 py-2.5 bg-red-500/10 text-red-400 rounded-xl text-xs font-bold hover:bg-red-500/20 transition-all flex items-center gap-2">
                  <Unplug size={14} /> Putuskan
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowConnectPrinterModal(true)} className="px-5 py-3 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-all flex items-center gap-2">
                  <Printer size={16} /> Hubungkan Printer
                </button>
              </div>
            )}
          </div>

          {/* Ukuran Kertas */}
          <div className="p-5 bg-theme-surface-soft border border-theme-border-strong rounded-2xl">
            <p className="text-xs font-bold text-theme-muted uppercase mb-3">Ukuran Kertas</p>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setSettings({...settings, receipt_paper_size: '58mm'})} className={`py-3 rounded-xl text-sm font-bold transition-all border ${settings.receipt_paper_size === '58mm' ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' : 'bg-theme-surface-soft text-theme-muted border-theme-border-strong hover:bg-theme-surface-strong'}`}>58mm</button>
              <button type="button" onClick={() => setSettings({...settings, receipt_paper_size: '80mm'})} className={`py-3 rounded-xl text-sm font-bold transition-all border ${settings.receipt_paper_size === '80mm' ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' : 'bg-theme-surface-soft text-theme-muted border-theme-border-strong hover:bg-theme-surface-strong'}`}>80mm</button>
            </div>
          </div>

          {/* Toggle Options */}
          <div className="space-y-1">
            {/* Auto Print */}
            <div className="flex items-center justify-between p-5 bg-theme-surface-soft border border-theme-border-strong rounded-2xl">
              <div><p className="font-bold text-sm">Auto Print</p><p className="text-xs text-theme-secondary">Cetak struk otomatis setelah checkout</p></div>
              <button type="button" onClick={() => setSettings({...settings, auto_print: settings.auto_print ? 0 : 1})} className="transition-all">
                {settings.auto_print ? <ToggleRight size={36} className="text-primary" /> : <ToggleLeft size={36} className="text-theme-secondary" />}
              </button>
            </div>
          </div>

          {/* Logo Struk */}
          <div className="p-5 bg-theme-surface-soft border border-theme-border-strong rounded-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div><p className="font-bold text-sm">Logo Struk</p><p className="text-xs text-theme-secondary">Tampilkan logo toko di bagian atas struk</p></div>
            </div>
            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <div className="w-32 h-32 bg-white rounded-2xl border-2 border-dashed border-theme-border-strong flex items-center justify-center overflow-hidden shrink-0">
                {settings.logo_url ? (
                  <img src={settings.logo_url} alt="Logo Struk" className="w-full h-full object-contain p-2" />
                ) : (
                  <div className="text-center"><Camera size={32} className="text-gray-300 mx-auto mb-1" /><p className="text-[9px] text-theme-muted font-bold">Belum ada</p></div>
                )}
              </div>
              <div className="flex-1 space-y-3">
                <label className="flex items-center gap-3 px-5 py-3 bg-primary/10 border border-primary/20 rounded-xl cursor-pointer hover:bg-primary/20 transition-all group">
                  <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} disabled={uploadingLogo} />
                  {uploadingLogo ? <Loader2 size={18} className="animate-spin text-primary" /> : <Upload size={18} className="text-primary" />}
                  <span className="font-bold text-sm">{uploadingLogo ? 'Mengupload...' : 'Upload Logo'}</span>
                </label>
                {settings.logo_url && (
                  <button type="button" onClick={handleDeleteLogo} disabled={uploadingLogo} className="flex items-center gap-2 text-sm text-red-400 hover:bg-red-500/10 px-4 py-2 rounded-xl transition-all"><Trash2 size={14} /> Hapus Logo</button>
                )}
              </div>
            </div>
          </div>

          {/* Header & Footer Struk */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 bg-theme-surface-soft border border-theme-border-strong rounded-2xl space-y-3">
              <p className="font-bold text-sm">Header Struk</p>
              <p className="text-xs text-theme-secondary">Info yang tampil di bagian atas struk (otomatis dari Profil Bisnis: nama, alamat, telepon)</p>
              <div className="p-4 bg-theme-surface-soft rounded-xl font-mono text-xs space-y-1">
                <p className="font-bold text-center uppercase">{settings.name || 'Nama Toko'}</p>
                <p className="text-center text-theme-secondary">{settings.address || 'Alamat toko'}</p>
                <p className="text-center text-theme-secondary">{settings.phone || 'No. Telepon'}</p>
              </div>
            </div>
            <div className="p-5 bg-theme-surface-soft border border-theme-border-strong rounded-2xl space-y-3">
              <p className="font-bold text-sm">Footer Struk</p>
              <p className="text-xs text-theme-secondary">Pesan yang muncul di bawah struk</p>
              <textarea className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-primary h-24 resize-none" placeholder="Terima Kasih Atas Kunjungan Anda" value={settings.receipt_footer || ''} onChange={(e) => setSettings({...settings, receipt_footer: e.target.value})} />
            </div>
          </div>

          {/* Preview Struk Button */}
          <button type="button" onClick={() => setShowReceiptPreview(true)} className="w-full flex items-center justify-center gap-2 py-4 bg-theme-surface-soft border border-theme-border-strong rounded-2xl font-bold text-sm hover:bg-theme-surface-strong transition-all">
            <Eye size={18} /> Preview Struk
          </button>
        </section>
        <div className="flex justify-end"><button type="submit" disabled={saving} className="premium-button bg-primary text-white px-12 py-4">{saving ? <Loader2 className="animate-spin" /> : <Save size={20} />} Simpan Perubahan</button></div>
        </form>
      </>)}

      {/* ===== TAB: PENGGUNA ===== */}
      {activeTab === 'pengguna' && (<>
        {/* Manajemen Karyawan - moved here */}
        <section className="glass-card p-8 space-y-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3"><Users className="text-secondary" size={24} /><h2 className="text-xl font-bold">Karyawan Cabang Ini</h2></div>
            <button type="button" onClick={() => setShowAddUser(true)} className="flex items-center gap-2 text-sm font-bold text-primary hover:bg-primary/10 px-4 py-2 rounded-xl transition-all"><UserPlus size={18} /> Tambah Staf</button>
          </div>
          <div className="grid grid-cols-1 gap-4">
            {users.map(user => (
              <div key={user.id} className="flex items-center justify-between p-4 bg-theme-surface-soft rounded-2xl border border-theme-border-soft">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${user.role === 'owner' ? 'bg-primary/20 text-primary' : 'bg-secondary/20 text-secondary'}`}>{user.role === 'owner' ? <Shield size={20} /> : <User size={20} />}</div>
                  <div><p className="font-bold">{user.name}</p><p className="text-xs text-theme-secondary">{user.email} • <span className="capitalize">{user.role}</span></p></div>
                </div>
                {user.role !== 'owner' && <button type="button" onClick={() => handleDeleteUser(user.id)} className="p-2 text-theme-secondary hover:text-red-500 transition-all"><Trash2 size={18} /></button>}
              </div>
            ))}
          </div>
        </section>
      </>)}

      {/* ===== TAB: PELANGGAN ===== */}
      {activeTab === 'pelanggan' && (<>
        <section className="glass-card p-8 space-y-6">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3"><UserCircle className="text-blue-400" size={24} /><h2 className="text-xl font-bold">Kelola Pelanggan</h2></div>
            <button type="button" onClick={() => { setEditingCustomer(null); setNewCustomer({ name: '', phone: '', email: '', address: '', city: '', birth_date: '', gender: '', customer_type: 'Regular', notes: '', is_active: true }); setShowAddCustomer(true); }} className="flex items-center gap-2 text-sm font-bold text-primary hover:bg-primary/10 px-4 py-2 rounded-xl transition-all"><Plus size={18} /> Tambah Pelanggan</button>
          </div>
          <p className="text-sm text-theme-secondary -mt-4">Pusat data pelanggan dan keanggotaan (membership)</p>

          {customers.length === 0 ? (
            <div className="text-center py-10 bg-theme-surface-soft rounded-2xl border border-dashed border-theme-border-strong">
              <UserCircle size={48} className="mx-auto text-theme-secondary mb-3 opacity-30" />
              <p className="text-theme-muted font-bold">Belum ada pelanggan terdaftar</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {customers.map((c, i) => (
                <div key={i} className="flex flex-col md:flex-row md:items-center justify-between p-4 bg-theme-surface-soft border border-theme-border-strong rounded-2xl hover:border-blue-500/30 transition-all gap-4">
                  <div className="flex items-start gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${c.customer_type === 'VIP' ? 'bg-amber-500/10 text-amber-500' : 'bg-blue-500/10 text-blue-400'}`}>
                      {c.customer_type === 'VIP' ? <Crown size={20} /> : <User size={20} />}
                    </div>
                    <div>
                      <h4 className="font-bold">{c.name}</h4>
                      <p className="text-sm text-theme-secondary mt-0.5">{c.phone || '-'}</p>
                      <div className="flex gap-2 mt-2">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${c.customer_type === 'VIP' ? 'bg-amber-500/10 text-amber-500' : 'bg-theme-surface-strong text-gray-300'}`}>{c.customer_type}</span>
                        {c.city && <span className="px-2 py-0.5 rounded-md bg-theme-surface-strong text-gray-300 text-[10px] font-bold flex items-center gap-1"><MapPin size={10} />{c.city}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <button onClick={() => toggleCustomerActive(c.id, c.is_active)} className="flex items-center gap-2">
                      {c.is_active ? <ToggleRight size={32} className="text-green-500" /> : <ToggleLeft size={32} className="text-theme-secondary" />}
                      <span className={`text-xs font-bold ${c.is_active ? 'text-green-500' : 'text-theme-secondary'}`}>{c.is_active ? 'Aktif' : 'Nonaktif'}</span>
                    </button>
                    <button onClick={() => { setEditingCustomer(c); setNewCustomer(c); setShowAddCustomer(true); }} className="p-2 bg-theme-surface-soft text-blue-400 hover:bg-blue-500/20 rounded-xl transition-all"><Edit2 size={16} /></button>
                    <button onClick={() => handleDeleteCustomer(c.id)} className="p-2 bg-theme-surface-soft text-red-400 hover:bg-red-500/20 rounded-xl transition-all"><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </>)}

      {/* ===== TAB: DISKON ===== */}
      {activeTab === 'diskon' && (<>
        <section className="glass-card p-8 space-y-6">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3"><Tag className="text-purple-400" size={24} /><h2 className="text-xl font-bold">Kelola Diskon</h2></div>
            <button type="button" onClick={() => { setEditingDiscount(null); setNewDiscount({ name: '', type: 'percentage', value: '', is_active: true }); setShowAddDiscount(true); }} className="flex items-center gap-2 text-sm font-bold text-primary hover:bg-primary/10 px-4 py-2 rounded-xl transition-all"><Plus size={18} /> Tambah Diskon</button>
          </div>
          <p className="text-sm text-theme-secondary -mt-4">Buat diskon yang bisa digunakan kasir saat checkout</p>

          {discounts.length === 0 ? (
            <div className="py-16 text-center">
              <Percent size={48} className="text-theme-secondary/30 mx-auto mb-4" />
              <p className="text-theme-secondary font-bold">Belum ada diskon</p>
              <p className="text-xs text-theme-secondary/70">Tambahkan diskon untuk mulai menggunakan</p>
            </div>
          ) : (
            <div className="space-y-3">
              {discounts.map(disc => (
                <div key={disc.id} className={`p-5 rounded-2xl border flex items-center justify-between transition-all ${
                  disc.is_active ? 'bg-theme-surface-soft border-theme-border-strong' : 'bg-white/[0.02] border-theme-border-soft opacity-60'
                }`}>
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg ${
                      disc.type === 'percentage' ? 'bg-purple-500/10 text-purple-400' : 'bg-green-500/10 text-green-400'
                    }`}>
                      {disc.type === 'percentage' ? <Percent size={20} /> : 'Rp'}
                    </div>
                    <div>
                      <p className="font-bold">{disc.name}</p>
                      <p className="text-xs text-theme-secondary">
                        {disc.type === 'percentage' ? `${disc.value}%` : `Rp ${Number(disc.value).toLocaleString()}`}
                        {disc.is_active ? <span className="ml-2 text-green-400">• Aktif</span> : <span className="ml-2 text-theme-secondary">• Nonaktif</span>}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => handleToggleDiscount(disc)} className="transition-all">
                      {disc.is_active ? <ToggleRight size={32} className="text-primary" /> : <ToggleLeft size={32} className="text-theme-secondary" />}
                    </button>
                    <button type="button" onClick={() => { setEditingDiscount(disc); setNewDiscount({ name: disc.name, type: disc.type, value: disc.value.toString(), is_active: disc.is_active }); setShowAddDiscount(true); }} className="p-2 text-theme-secondary hover:text-white transition-all"><Edit2 size={16} /></button>
                    <button type="button" onClick={() => handleDeleteDiscount(disc.id)} className="p-2 text-theme-secondary hover:text-red-500 transition-all"><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </>)}

      {/* ===== TAB: LANGGANAN ===== */}
      {activeTab === 'langganan' && (<>
        <section className="glass-card p-8 border-primary/20 bg-primary/5">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3"><Crown className="text-primary" size={24} /><h2 className="text-xl font-bold">Aktivasi Layanan Premium</h2></div>
                <div className="bg-primary/10 px-4 py-2 rounded-xl border border-primary/20">
                    <p className="text-[10px] text-theme-secondary uppercase font-bold tracking-widest">Status Akun</p>
                    <p className="text-sm font-bold text-primary">{settings.subscription_status === 'active' ? 'PREMIUM ACTIVE' : 'TRIAL / EXPIRED'}</p>
                </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 p-6 bg-theme-surface-soft border border-theme-border-strong rounded-3xl flex flex-col justify-center">
                    <div className="flex items-center gap-2 mb-4 text-primary"><Key size={18} /><h3 className="font-bold">Aktivasi Lisensi</h3></div>
                    <p className="text-xs text-theme-secondary mb-4">Masukkan kode lisensi untuk memperpanjang masa aktif.</p>
                    <form onSubmit={handleActivateKey} className="space-y-3">
                        <input type="text" className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 text-sm focus:border-primary outline-none" placeholder="KAS-XXXX-XXXX" value={licenseKey} onChange={(e) => setLicenseKey(e.target.value)} />
                        <button disabled={activating} className="w-full bg-primary text-white py-3 rounded-xl text-xs font-bold hover:bg-primary/90 transition-all disabled:opacity-50">{activating ? 'Memproses...' : 'Aktivasi Sekarang'}</button>
                    </form>
                </div>
                <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <PlanCard name="Paket Bulanan" price="Hubungi Admin" features={['Akses Semua Fitur', 'Cabang Unlimited', 'Laporan & Analitik', 'Support Prioritas']} active={settings.plan_name === 'Premium' && Math.ceil((new Date(settings.expiry_date) - new Date()) / (1000 * 60 * 60 * 24)) <= 31} onUpgrade={() => handleUpgrade('Premium', 1)} duration={null} />
                    <PlanCard name="Paket Tahunan" price="Hubungi Admin" features={['Hemat 30%!', 'Akses Semua Fitur', 'Cabang Unlimited', 'Laporan & Analitik', 'Support Prioritas']} active={settings.plan_name === 'Premium' && Math.ceil((new Date(settings.expiry_date) - new Date()) / (1000 * 60 * 60 * 24)) > 31} onUpgrade={() => handleUpgrade('Premium', 12)} duration={null} />
                </div>
            </div>
        </section>
      </>)}
      </div>

      {/* Modals - outside tabs */}

      {/* Tambah/Edit Diskon Modal */}
      {showAddDiscount && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-dark/90 backdrop-blur-md">
          <div className="bg-white text-gray-900 w-full max-w-md p-8 rounded-3xl shadow-2xl animate-in zoom-in">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">{editingDiscount ? 'Edit Diskon' : 'Tambah Diskon'}</h3>
              <button onClick={() => setShowAddDiscount(false)}><X size={24} /></button>
            </div>
            <form onSubmit={handleAddDiscount} className="space-y-5">
              <div>
                <label className="text-xs font-bold text-theme-muted uppercase">Nama Diskon</label>
                <input required type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1 focus:ring-2 focus:ring-primary/20 outline-none" placeholder="Contoh: Diskon Akhir Tahun" value={newDiscount.name} onChange={(e) => setNewDiscount({...newDiscount, name: e.target.value})} />
              </div>
              <div>
                <label className="text-xs font-bold text-theme-muted uppercase">Tipe Diskon</label>
                <div className="grid grid-cols-2 gap-3 mt-2">
                  <button type="button" onClick={() => setNewDiscount({...newDiscount, type: 'percentage'})} className={`py-3 rounded-xl text-sm font-bold transition-all border ${newDiscount.type === 'percentage' ? 'bg-primary text-white border-primary' : 'bg-gray-100 text-gray-600 border-gray-200'}`}>Persentase (%)</button>
                  <button type="button" onClick={() => setNewDiscount({...newDiscount, type: 'nominal'})} className={`py-3 rounded-xl text-sm font-bold transition-all border ${newDiscount.type === 'nominal' ? 'bg-primary text-white border-primary' : 'bg-gray-100 text-gray-600 border-gray-200'}`}>Nominal (Rp)</button>
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-theme-muted uppercase">Nilai Diskon</label>
                <input required type="number" step="any" min="0" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1 focus:ring-2 focus:ring-primary/20 outline-none" placeholder={newDiscount.type === 'percentage' ? 'Contoh: 10' : 'Contoh: 5000'} value={newDiscount.value} onChange={(e) => setNewDiscount({...newDiscount, value: e.target.value})} />
              </div>
              <div>
                <label className="text-xs font-bold text-theme-muted uppercase mb-2 block">Aktifkan Diskon</label>
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-200">
                  <div><p className="font-bold text-sm text-gray-800">Diskon Aktif</p><p className="text-xs text-theme-secondary">Diskon hanya dapat dipilih saat status aktif</p></div>
                  <button type="button" onClick={() => setNewDiscount({...newDiscount, is_active: !newDiscount.is_active})}>
                    {newDiscount.is_active ? <ToggleRight size={36} className="text-primary" /> : <ToggleLeft size={36} className="text-theme-muted" />}
                  </button>
                </div>
              </div>
              <button className="w-full bg-primary hover:bg-primary/90 text-white py-4 rounded-2xl font-bold mt-2 shadow-xl shadow-primary/20 transition-all active:scale-[0.98]">
                {editingDiscount ? 'Simpan Perubahan' : 'Tambah Diskon'}
              </button>
            </form>
          </div>
        </div>
      )}
      {showAddOutlet && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-dark/90 backdrop-blur-md">
            <div className="bg-white text-gray-900 w-full max-w-md p-8 rounded-3xl shadow-2xl animate-in zoom-in">
                <div className="flex justify-between items-center mb-6"><h3 className="text-xl font-bold">{editingOutlet ? 'Edit Cabang' : 'Tambah Cabang Baru'}</h3><button onClick={() => setShowAddOutlet(false)}><X size={24} /></button></div>
                <form onSubmit={handleAddOutlet} className="space-y-4">
                    <div><label className="text-xs font-bold text-theme-muted uppercase">Nama Cabang</label><input required type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1 focus:ring-2 focus:ring-primary/20 outline-none" value={newOutlet.name} onChange={(e) => setNewOutlet({...newOutlet, name: e.target.value})} /></div>
                    <div><label className="text-xs font-bold text-theme-muted uppercase">Alamat Cabang</label><textarea required className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1 h-20 focus:ring-2 focus:ring-primary/20 outline-none" value={newOutlet.address} onChange={(e) => setNewOutlet({...newOutlet, address: e.target.value})} /></div>
                    <div><label className="text-xs font-bold text-theme-muted uppercase">No. Telepon Cabang</label><input type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1 focus:ring-2 focus:ring-primary/20 outline-none" value={newOutlet.phone} onChange={(e) => setNewOutlet({...newOutlet, phone: e.target.value})} /></div>
                    <button className="w-full bg-primary hover:bg-primary/90 text-white py-5 rounded-2xl font-bold mt-4 shadow-xl shadow-primary/20 transition-all active:scale-[0.98]">
                        {editingOutlet ? 'Simpan Perubahan Cabang' : 'Daftarkan Cabang Baru'}
                    </button>
                </form>
            </div>
        </div>
      )}

      {/* Tambah Pelanggan Modal */}
      {showAddCustomer && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-dark/90 backdrop-blur-md">
          <div className="bg-white text-gray-900 w-full max-w-md p-6 rounded-3xl shadow-2xl animate-in zoom-in max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">{editingCustomer ? 'Edit Pelanggan' : 'Tambah Pelanggan'}</h3>
              <button onClick={() => setShowAddCustomer(false)}><X size={24} /></button>
            </div>
            <form onSubmit={handleAddCustomer} className="space-y-4">
              <div className="space-y-4">
                <h4 className="text-sm font-bold border-b pb-2">Informasi Dasar</h4>
                <div>
                  <label className="text-xs font-bold text-theme-muted uppercase">Nama Lengkap *</label>
                  <input required type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" placeholder="Masukkan nama lengkap" value={newCustomer.name} onChange={(e) => setNewCustomer({...newCustomer, name: e.target.value})} />
                </div>
                <div>
                  <label className="text-xs font-bold text-theme-muted uppercase">Nomor Telepon *</label>
                  <input required type="tel" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" placeholder="Masukkan nomor telepon" value={newCustomer.phone} onChange={(e) => setNewCustomer({...newCustomer, phone: e.target.value})} />
                </div>
                <div>
                  <label className="text-xs font-bold text-theme-muted uppercase">Email</label>
                  <input type="email" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" placeholder="Masukkan email (opsional)" value={newCustomer.email} onChange={(e) => setNewCustomer({...newCustomer, email: e.target.value})} />
                </div>
              </div>

              <div className="space-y-4 pt-2">
                <h4 className="text-sm font-bold border-b pb-2">Detail Pelanggan</h4>
                <div>
                  <label className="text-xs font-bold text-theme-muted uppercase">Alamat</label>
                  <input type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" placeholder="Masukkan alamat (opsional)" value={newCustomer.address} onChange={(e) => setNewCustomer({...newCustomer, address: e.target.value})} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-theme-muted uppercase">Kota</label>
                    <input type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" placeholder="Kota" value={newCustomer.city} onChange={(e) => setNewCustomer({...newCustomer, city: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-theme-muted uppercase">Tanggal Lahir</label>
                    <input type="date" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" value={newCustomer.birth_date} onChange={(e) => setNewCustomer({...newCustomer, birth_date: e.target.value})} />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-theme-muted uppercase">Jenis Kelamin</label>
                  <div className="flex gap-4 mt-2">
                    <label className="flex items-center gap-2 text-sm"><input type="radio" name="gender" value="Laki-laki" checked={newCustomer.gender === 'Laki-laki'} onChange={(e) => setNewCustomer({...newCustomer, gender: e.target.value})} /> Laki-laki</label>
                    <label className="flex items-center gap-2 text-sm"><input type="radio" name="gender" value="Perempuan" checked={newCustomer.gender === 'Perempuan'} onChange={(e) => setNewCustomer({...newCustomer, gender: e.target.value})} /> Perempuan</label>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-theme-muted uppercase">Tipe Pelanggan</label>
                  <select className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1 outline-none" value={newCustomer.customer_type} onChange={(e) => setNewCustomer({...newCustomer, customer_type: e.target.value})}>
                    <option value="Regular">Regular</option>
                    <option value="VIP">VIP</option>
                    <option value="Grosir">Grosir</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-theme-muted uppercase">Catatan</label>
                  <textarea className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1 min-h-[80px]" placeholder="Catatan tambahan (opsional)" value={newCustomer.notes} onChange={(e) => setNewCustomer({...newCustomer, notes: e.target.value})}></textarea>
                </div>
              </div>

              <div className="flex items-center justify-between bg-gray-50 p-4 rounded-xl border mt-4">
                <span className="font-bold text-sm">Status Aktif</span>
                <div onClick={() => setNewCustomer({...newCustomer, is_active: !newCustomer.is_active})} className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${newCustomer.is_active ? 'bg-green-500' : 'bg-gray-300'}`}>
                  <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${newCustomer.is_active ? 'translate-x-6' : ''}`}></div>
                </div>
              </div>

              <div className="flex gap-3 mt-6 pt-4 border-t">
                <button type="button" onClick={() => setShowAddCustomer(false)} className="flex-1 py-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-all">Batal</button>
                <button type="submit" className="flex-1 py-4 bg-green-500 hover:bg-green-600 text-white font-bold rounded-xl transition-all shadow-xl shadow-green-500/20">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddUser && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-dark/90 backdrop-blur-md">
          <div className="bg-white text-gray-900 w-full max-w-md p-8 rounded-3xl shadow-2xl animate-in zoom-in">
            <div className="flex justify-between items-center mb-6"><h3 className="text-xl font-bold">Tambah Karyawan</h3><button onClick={() => setShowAddUser(false)}><X size={24} /></button></div>
            <form onSubmit={handleAddUser} className="space-y-4">
              <div><label className="text-xs font-bold text-theme-muted uppercase">Nama Lengkap</label><input required type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" value={newUser.name} onChange={(e) => setNewUser({...newUser, name: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-theme-muted uppercase">Email / Username</label><input required type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" value={newUser.email} onChange={(e) => setNewUser({...newUser, email: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-theme-muted uppercase">Password</label><input required type="password" title="Minimal 6 karakter" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" value={newUser.password} onChange={(e) => setNewUser({...newUser, password: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-theme-muted uppercase">Role</label><select className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" value={newUser.role} onChange={(e) => setNewUser({...newUser, role: e.target.value})}><option value="cashier">Kasir / Staf</option><option value="owner">Manajer Cabang</option></select></div>
              <button className="w-full bg-primary text-white py-4 rounded-2xl font-bold mt-4">Daftarkan Karyawan</button>
            </form>
          </div>
        </div>
      )}
      {/* Receipt Preview Modal */}
      {showReceiptPreview && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="bg-white text-gray-800 w-full max-w-xs rounded-3xl shadow-2xl animate-in zoom-in overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-bold text-sm">Preview Struk ({settings.receipt_paper_size || '58mm'})</h3>
              <button onClick={() => setShowReceiptPreview(false)}><X size={20} /></button>
            </div>
            <div className="px-6 py-5 font-mono text-xs leading-relaxed" style={{maxHeight: '70vh', overflowY: 'auto'}}>
              {settings.logo_url && <div className="text-center mb-3"><img src={settings.logo_url} alt="Logo" className="h-12 mx-auto object-contain grayscale" /></div>}
              <p className="text-center font-bold text-sm uppercase">{settings.name || 'NAMA TOKO'}</p>
              <p className="text-center text-[10px] text-theme-secondary">{settings.address || 'Alamat toko'}</p>
              <p className="text-center text-[10px] text-theme-secondary">{settings.phone || ''}</p>
              <div className="border-t border-dashed border-gray-300 my-3"></div>
              <div className="flex justify-between text-[10px]"><span>ID:</span><span>#PREVIEW001</span></div>
              <div className="flex justify-between text-[10px]"><span>Waktu:</span><span>{new Date().toLocaleString('id-ID', {hour:'2-digit',minute:'2-digit'})}</span></div>
              <div className="flex justify-between text-[10px]"><span>Kasir:</span><span>Staff</span></div>
              <div className="border-t border-dashed border-gray-300 my-3"></div>
              <div className="space-y-2">
                <div><p className="font-bold text-[11px]">Kopi Susu Gula Aren</p><div className="flex justify-between text-[10px]"><span>2 x 18.000</span><span>36.000</span></div></div>
                <div><p className="font-bold text-[11px]">Matcha Latte</p><div className="flex justify-between text-[10px]"><span>1 x 22.000</span><span>22.000</span></div></div>
              </div>
              <div className="border-t border-dashed border-gray-300 my-3"></div>
              <div className="flex justify-between text-[10px]"><span>Subtotal</span><span>58.000</span></div>
              <div className="flex justify-between text-[10px]" style={{color:'#a855f7'}}><span>Diskon (Akhir Tahun 10%)</span><span>-5.800</span></div>
              <div className="flex justify-between font-bold text-sm"><span>TOTAL</span><span>Rp 52.200</span></div>
              <div className="flex justify-between text-[10px]"><span>Metode</span><span>Cash</span></div>
              <div className="flex justify-between text-[10px]"><span>Bayar</span><span>100.000</span></div>
              <div className="flex justify-between text-[10px]"><span>Kembali</span><span>42.000</span></div>
              <div className="border-t border-dashed border-gray-300 my-3"></div>
              <p className="text-center text-[10px] font-bold whitespace-pre-wrap">{settings.receipt_footer || 'Terima Kasih'}</p>
              <p className="text-center text-[8px] text-theme-muted mt-1">Powered by SaaS POS</p>
            </div>
          </div>
        </div>
      )}

      {/* Modal Hubungkan Printer */}
      {showConnectPrinterModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-theme-surface-solid border border-theme-border-strong rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-scale-up">
            <div className="p-6 border-b border-theme-border-strong flex items-center justify-between">
              <h3 className="text-xl font-bold">Pilih Tipe Koneksi</h3>
              <button onClick={() => setShowConnectPrinterModal(false)} className="p-2 bg-theme-surface-soft hover:bg-theme-surface-strong rounded-full transition-all text-theme-secondary"><X size={20} /></button>
            </div>
            
            <div className="p-6 space-y-4">
              <p className="text-sm text-theme-secondary mb-4 text-center">Bagaimana Anda ingin menyambungkan printer ke perangkat ini?</p>
              
              <button 
                type="button" 
                disabled={connectingPrinter} 
                onClick={async () => {
                  if (printerService.isNativePlatform()) {
                    setShowConnectPrinterModal(false);
                    setShowBluetoothScannerModal(true);
                    handleScanBluetooth();
                  } else {
                    setConnectingPrinter(true);
                    try { 
                      await printerService.connectBluetooth(); 
                      setShowConnectPrinterModal(false);
                    } catch(e) { alert(e.message); }
                    finally { setConnectingPrinter(false); }
                  }
                }} 
                className="w-full p-4 bg-blue-600/10 border border-blue-600/20 hover:bg-blue-600/20 rounded-2xl transition-all flex items-center justify-between group disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white">
                    {connectingPrinter ? <Loader2 size={24} className="animate-spin" /> : <Bluetooth size={24} />}
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-blue-500 text-lg">Bluetooth</p>
                    <p className="text-xs text-blue-500/70">Printer Wireless/Portable</p>
                  </div>
                </div>
                <ChevronRight size={20} className="text-blue-500 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
              </button>
              
              <button 
                type="button" 
                disabled={connectingPrinter} 
                onClick={async () => {
                  setConnectingPrinter(true);
                  try { 
                    await printerService.connectUsb(); 
                    setShowConnectPrinterModal(false);
                  } catch(e) { alert(e.message); }
                  finally { setConnectingPrinter(false); }
                }} 
                className="w-full p-4 bg-theme-surface-soft border border-theme-border-strong hover:bg-theme-surface-strong rounded-2xl transition-all flex items-center justify-between group disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-theme-surface-stronger rounded-xl flex items-center justify-center text-theme-muted">
                    {connectingPrinter ? <Loader2 size={24} className="animate-spin" /> : <Usb size={24} />}
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-lg">Kabel USB</p>
                    <p className="text-xs text-theme-secondary">Printer Thermal Desktop</p>
                  </div>
                </div>
                <ChevronRight size={20} className="text-theme-secondary opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
              </button>

              <button 
                type="button" 
                disabled={connectingPrinter} 
                onClick={async () => {
                  setConnectingPrinter(true);
                  try { 
                    await printerService.connectSystem(); 
                    setShowConnectPrinterModal(false);
                  } catch(e) { alert(e.message); }
                  finally { setConnectingPrinter(false); }
                }} 
                className="w-full p-4 bg-emerald-600/10 border border-emerald-600/20 hover:bg-emerald-600/20 rounded-2xl transition-all flex items-center justify-between group disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-emerald-600 rounded-xl flex items-center justify-center text-white">
                    {connectingPrinter ? <Loader2 size={24} className="animate-spin" /> : <Printer size={24} />}
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-emerald-500 text-lg">Cetak Sistem OS</p>
                    <p className="text-xs text-emerald-500/70">Default HP / Komputer</p>
                  </div>
                </div>
                <ChevronRight size={20} className="text-emerald-500 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Scanner Bluetooth Native */}
      {showBluetoothScannerModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[100] animate-fade-in">
          <div className="bg-theme-surface-solid border border-theme-border-strong rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-scale-up flex flex-col max-h-[80vh]">
            <div className="p-6 border-b border-theme-border-strong flex items-center justify-between shrink-0">
              <h3 className="text-xl font-bold">Printer Bluetooth</h3>
              <button onClick={() => setShowBluetoothScannerModal(false)} className="p-2 bg-theme-surface-soft hover:bg-theme-surface-strong rounded-full transition-all text-theme-secondary"><X size={20} /></button>
            </div>
            
            <div className="p-6 flex-1 overflow-y-auto space-y-6">
              <button 
                onClick={handleScanBluetooth}
                disabled={isScanning}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <RefreshCw size={18} className={isScanning ? 'animate-spin' : ''} />
                {isScanning ? 'Memindai...' : 'Pindai Perangkat'}
              </button>

              {scanError && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-xs font-bold flex items-start gap-2">
                  <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                  <p>{scanError}</p>
                </div>
              )}

              {pairedBtDevices.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-bold text-theme-secondary uppercase">Perangkat Tersimpan ({pairedBtDevices.length})</p>
                  {pairedBtDevices.map((device, i) => (
                    <button key={`paired-${i}`} onClick={() => handleConnectNativeBluetooth(device)} disabled={connectingPrinter} className="w-full flex items-center justify-between p-4 bg-theme-surface-soft border border-theme-border-strong hover:border-primary/50 rounded-xl transition-all group">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-500/10 text-blue-500 rounded-lg flex items-center justify-center"><Bluetooth size={20} /></div>
                        <div className="text-left">
                          <p className="font-bold text-sm">{device.name || 'Unknown Device'}</p>
                          <p className="text-[10px] text-theme-secondary">{device.id || device.address}</p>
                        </div>
                      </div>
                      <ChevronRight size={16} className="text-theme-secondary opacity-50 group-hover:opacity-100 transition-all" />
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                <p className="text-xs font-bold text-theme-secondary uppercase">Perangkat Ditemukan ({btDevices.length})</p>
                {isScanning ? (
                   <div className="py-10 flex flex-col items-center justify-center text-theme-secondary">
                     <Loader2 size={32} className="animate-spin mb-3 text-primary" />
                     <p className="text-xs font-bold">Mencari printer di sekitar...</p>
                   </div>
                ) : btDevices.length === 0 ? (
                  <div className="py-10 flex flex-col items-center justify-center text-theme-secondary">
                    <Bluetooth size={48} className="mb-3 opacity-20" />
                    <p className="font-bold text-sm">Tidak ada perangkat ditemukan</p>
                    <p className="text-xs mt-1 text-center max-w-xs">Pastikan printer Bluetooth dalam mode pairing dan berada di dekat Anda.</p>
                  </div>
                ) : (
                  btDevices.map((device, i) => (
                    <button key={`scan-${i}`} onClick={() => handleConnectNativeBluetooth(device)} disabled={connectingPrinter} className="w-full flex items-center justify-between p-4 bg-theme-surface-soft border border-theme-border-strong hover:border-primary/50 rounded-xl transition-all group">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-theme-surface-stronger text-theme-muted rounded-lg flex items-center justify-center"><Bluetooth size={20} /></div>
                        <div className="text-left">
                          <p className="font-bold text-sm">{device.name || 'Unknown Device'}</p>
                          <p className="text-[10px] text-theme-secondary">{device.id || device.address}</p>
                        </div>
                      </div>
                      <ChevronRight size={16} className="text-theme-secondary opacity-50 group-hover:opacity-100 transition-all" />
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showSuccess && <div className="fixed bottom-10 right-10 bg-green-500 text-white px-6 py-4 rounded-2xl shadow-2xl animate-slide-up"><CheckCircle2 size={24} /> Berhasil!</div>}
    </div>
  );
};

const PlanCard = ({ name, price, features, active, onUpgrade, duration }) => (
    <div className={`p-6 rounded-3xl border ${active ? 'bg-primary/20 border-primary' : 'bg-theme-surface-soft border-theme-border-soft'} transition-all flex flex-col`}>
        <div className="mb-4">
            <h3 className="text-lg font-bold">{name}</h3>
            <p className="text-2xl font-black text-primary">
                {price}
                {duration && <span className="text-xs text-theme-secondary font-normal">/{duration}</span>}
            </p>
        </div>
        <ul className="space-y-2 mb-6 flex-1">
            {features.map((f, i) => (
                <li key={i} className="text-xs text-theme-muted flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary"></div>
                    {f}
                </li>
            ))}
        </ul>
        {active ? (
            <div className="w-full py-3 bg-green-500/10 text-green-400 rounded-xl text-center text-xs font-bold">PAKET AKTIF</div>
        ) : (
            <button 
                type="button"
                onClick={onUpgrade}
                className="w-full py-3 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary/90 transition-all"
            >
                Pilih Paket
            </button>
        )}
    </div>
);

export default SettingsPage;
