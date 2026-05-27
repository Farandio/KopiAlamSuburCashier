import React, { useState, useEffect } from 'react';
import tenantService from '../services/tenantService';
import userService from '../services/userService';
import outletService from '../services/outletService';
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
  Crown
} from 'lucide-react';

const SettingsPage = () => {
  const [settings, setSettings] = useState({
    name: '', address: '', phone: '', tax_rate: 0, currency: 'IDR', bank_name: '', bank_account_name: '', bank_account_number: '', qris_enabled: 1, auto_print: 0, logo_url: '', receipt_footer: 'Terima Kasih'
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

  // Subscription
  const [licenseKey, setLicenseKey] = useState('');
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    fetchSettings();
    fetchUsers();
    fetchOutlets();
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
    try { const data = await tenantService.getSettings(); setSettings(data); } catch (err) {} finally { setLoading(false); }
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

  if (loading) return <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin text-primary" size={40} /></div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20 px-4">
      <div className="flex items-center justify-between">
        <div><h1 className="text-3xl font-bold">Pengaturan Bisnis</h1><p className="text-gray-500">Kelola cabang, karyawan, dan langganan</p></div>
      </div>

      <div className="space-y-8">
        {/* Subscription Plans */}
        <section className="glass-card p-8 border-primary/20 bg-primary/5">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3"><Crown className="text-primary" size={24} /><h2 className="text-xl font-bold">Aktivasi Layanan Premium</h2></div>
                <div className="bg-primary/10 px-4 py-2 rounded-xl border border-primary/20">
                    <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Status Akun</p>
                    <p className="text-sm font-bold text-primary">{settings.subscription_status === 'active' ? 'PREMIUM ACTIVE' : 'TRIAL / EXPIRED'}</p>
                </div>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Activation Box */}
                <div className="lg:col-span-1 p-6 bg-white/5 border border-white/10 rounded-3xl flex flex-col justify-center">
                    <div className="flex items-center gap-2 mb-4 text-primary">
                        <Key size={18} />
                        <h3 className="font-bold">Aktivasi Lisensi</h3>
                    </div>
                    <p className="text-xs text-gray-500 mb-4">Masukkan kode lisensi yang Anda beli dari developer untuk memperpanjang masa aktif.</p>
                    <form onSubmit={handleActivateKey} className="space-y-3">
                        <input 
                            type="text" 
                            className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:border-primary outline-none"
                            placeholder="KAS-XXXX-XXXX"
                            value={licenseKey}
                            onChange={(e) => setLicenseKey(e.target.value)}
                        />
                        <button 
                            disabled={activating}
                            className="w-full bg-primary text-white py-3 rounded-xl text-xs font-bold hover:bg-primary/90 transition-all disabled:opacity-50"
                        >
                            {activating ? 'Memproses...' : 'Aktivasi Sekarang'}
                        </button>
                    </form>
                </div>

                {/* Plans List */}
                <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <PlanCard 
                        name="Paket Bulanan" 
                        price="Hubungi Admin" 
                        features={['Akses Semua Fitur', 'Cabang Unlimited', 'Laporan & Analitik', 'Support Prioritas']} 
                        active={settings.plan_name === 'Premium' && Math.ceil((new Date(settings.expiry_date) - new Date()) / (1000 * 60 * 60 * 24)) <= 31}
                        onUpgrade={() => handleUpgrade('Premium', 1)}
                        duration={null}
                    />
                    <PlanCard 
                        name="Paket Tahunan" 
                        price="Hubungi Admin" 
                        features={['Hemat 30%!', 'Akses Semua Fitur', 'Cabang Unlimited', 'Laporan & Analitik', 'Support Prioritas']} 
                        active={settings.plan_name === 'Premium' && Math.ceil((new Date(settings.expiry_date) - new Date()) / (1000 * 60 * 60 * 24)) > 31}
                        onUpgrade={() => handleUpgrade('Premium', 12)}
                        duration={null}
                    />
                </div>
            </div>
        </section>

        <form onSubmit={handleSubmit} className="space-y-8">
        {/* Manajemen Outlet */}
        <section className="glass-card p-8 space-y-6">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3"><Building2 className="text-accent" size={24} /><h2 className="text-xl font-bold">Manajemen Cabang (Outlet)</h2></div>
                <button type="button" onClick={() => { setEditingOutlet(null); setNewOutlet({ name: '', address: '', phone: '' }); setShowAddOutlet(true); }} className="flex items-center gap-2 text-sm font-bold text-accent hover:bg-accent/10 px-4 py-2 rounded-xl transition-all"><Plus size={18} /> Tambah Cabang</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {outlets.map(outlet => (
                    <div key={outlet.id} className="p-5 bg-white/5 border border-white/10 rounded-2xl flex justify-between items-start group">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <p className="font-bold">{outlet.name}</p>
                                {outlet.is_main === 1 && <span className="text-[9px] bg-primary/20 text-primary px-2 py-0.5 rounded-full font-black uppercase tracking-tighter">Utama</span>}
                            </div>
                            <p className="text-xs text-gray-500 flex items-center gap-1"><MapPin size={12} /> {outlet.address || 'Alamat belum diset'}</p>
                        </div>
                        <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                            <button type="button" onClick={() => { setEditingOutlet(outlet); setNewOutlet({ name: outlet.name, address: outlet.address, phone: outlet.phone }); setShowAddOutlet(true); }} className="p-2 text-gray-500 hover:text-white"><Edit2 size={16} /></button>
                            {!outlet.is_main && <button type="button" onClick={() => handleDeleteOutlet(outlet.id)} className="p-2 text-gray-500 hover:text-red-500"><Trash2 size={16} /></button>}
                        </div>
                    </div>
                ))}
            </div>
        </section>

        {/* Manajemen Karyawan */}
        <section className="glass-card p-8 space-y-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3"><Users className="text-secondary" size={24} /><h2 className="text-xl font-bold">Karyawan Cabang Ini</h2></div>
            <button type="button" onClick={() => setShowAddUser(true)} className="flex items-center gap-2 text-sm font-bold text-primary hover:bg-primary/10 px-4 py-2 rounded-xl transition-all"><UserPlus size={18} /> Tambah Staf</button>
          </div>
          <div className="grid grid-cols-1 gap-4">
            {users.map(user => (
              <div key={user.id} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${user.role === 'owner' ? 'bg-primary/20 text-primary' : 'bg-secondary/20 text-secondary'}`}>{user.role === 'owner' ? <Shield size={20} /> : <User size={20} />}</div>
                  <div><p className="font-bold">{user.name}</p><p className="text-xs text-gray-500">{user.email} • <span className="capitalize">{user.role}</span></p></div>
                </div>
                {user.role !== 'owner' && <button type="button" onClick={() => handleDeleteUser(user.id)} className="p-2 text-gray-500 hover:text-red-500 transition-all"><Trash2 size={18} /></button>}
              </div>
            ))}
          </div>
        </section>

        {/* Identitas Bisnis */}
        <section className="glass-card p-8 space-y-6">
          <div className="flex items-center gap-3 mb-2"><Store className="text-primary" size={24} /><h2 className="text-xl font-bold">Profil Bisnis</h2></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><label className="block text-sm font-medium text-gray-400 mb-2">Nama Bisnis Utama</label><input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-primary" value={settings.name || ''} onChange={(e) => setSettings({...settings, name: e.target.value})} /></div>
            <div><label className="block text-sm font-medium text-gray-400 mb-2">No. Kontak Pusat</label><input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-primary" value={settings.phone || ''} onChange={(e) => setSettings({...settings, phone: e.target.value})} /></div>
          </div>
        </section>

        <div className="flex justify-end"><button type="submit" disabled={saving} className="premium-button bg-primary text-white px-12 py-4">{saving ? <Loader2 className="animate-spin" /> : <Save size={20} />} Simpan Semua Perubahan</button></div>
      </form>
      </div>

      {/* Modals */}
      {showAddOutlet && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-dark/90 backdrop-blur-md">
            <div className="bg-white text-dark w-full max-w-md p-8 rounded-3xl shadow-2xl animate-in zoom-in">
                <div className="flex justify-between items-center mb-6"><h3 className="text-xl font-bold">{editingOutlet ? 'Edit Cabang' : 'Tambah Cabang Baru'}</h3><button onClick={() => setShowAddOutlet(false)}><X size={24} /></button></div>
                <form onSubmit={handleAddOutlet} className="space-y-4">
                    <div><label className="text-xs font-bold text-gray-400 uppercase">Nama Cabang</label><input required type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1 focus:ring-2 focus:ring-primary/20 outline-none" value={newOutlet.name} onChange={(e) => setNewOutlet({...newOutlet, name: e.target.value})} /></div>
                    <div><label className="text-xs font-bold text-gray-400 uppercase">Alamat Cabang</label><textarea required className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1 h-20 focus:ring-2 focus:ring-primary/20 outline-none" value={newOutlet.address} onChange={(e) => setNewOutlet({...newOutlet, address: e.target.value})} /></div>
                    <div><label className="text-xs font-bold text-gray-400 uppercase">No. Telepon Cabang</label><input type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1 focus:ring-2 focus:ring-primary/20 outline-none" value={newOutlet.phone} onChange={(e) => setNewOutlet({...newOutlet, phone: e.target.value})} /></div>
                    <button className="w-full bg-primary hover:bg-primary/90 text-white py-5 rounded-2xl font-bold mt-4 shadow-xl shadow-primary/20 transition-all active:scale-[0.98]">
                        {editingOutlet ? 'Simpan Perubahan Cabang' : 'Daftarkan Cabang Baru'}
                    </button>
                </form>
            </div>
        </div>
      )}

      {showAddUser && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-dark/90 backdrop-blur-md">
          <div className="bg-white text-dark w-full max-w-md p-8 rounded-3xl shadow-2xl animate-in zoom-in">
            <div className="flex justify-between items-center mb-6"><h3 className="text-xl font-bold">Tambah Karyawan</h3><button onClick={() => setShowAddUser(false)}><X size={24} /></button></div>
            <form onSubmit={handleAddUser} className="space-y-4">
              <div><label className="text-xs font-bold text-gray-400 uppercase">Nama Lengkap</label><input required type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" value={newUser.name} onChange={(e) => setNewUser({...newUser, name: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-400 uppercase">Email / Username</label><input required type="text" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" value={newUser.email} onChange={(e) => setNewUser({...newUser, email: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-400 uppercase">Password</label><input required type="password" title="Minimal 6 karakter" className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" value={newUser.password} onChange={(e) => setNewUser({...newUser, password: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-400 uppercase">Role</label><select className="w-full bg-gray-100 rounded-xl py-3 px-4 mt-1" value={newUser.role} onChange={(e) => setNewUser({...newUser, role: e.target.value})}><option value="cashier">Kasir / Staf</option><option value="owner">Manajer Cabang</option></select></div>
              <button className="w-full bg-primary text-white py-4 rounded-2xl font-bold mt-4">Daftarkan Karyawan</button>
            </form>
          </div>
        </div>
      )}

      {showSuccess && <div className="fixed bottom-10 right-10 bg-green-500 text-white px-6 py-4 rounded-2xl shadow-2xl animate-slide-up"><CheckCircle2 size={24} /> Berhasil!</div>}
    </div>
  );
};

const PlanCard = ({ name, price, features, active, onUpgrade, duration }) => (
    <div className={`p-6 rounded-3xl border ${active ? 'bg-primary/20 border-primary' : 'bg-white/5 border-white/5'} transition-all flex flex-col`}>
        <div className="mb-4">
            <h3 className="text-lg font-bold">{name}</h3>
            <p className="text-2xl font-black text-primary">
                {price}
                {duration && <span className="text-xs text-gray-500 font-normal">/{duration}</span>}
            </p>
        </div>
        <ul className="space-y-2 mb-6 flex-1">
            {features.map((f, i) => (
                <li key={i} className="text-xs text-gray-400 flex items-center gap-2">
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
