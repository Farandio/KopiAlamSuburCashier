import React, { useState, useEffect } from 'react';
import { 
  Calculator, 
  LayoutDashboard, 
  Settings, 
  LogOut, 
  Menu, 
  X,
  Coffee,
  Package,
  History,
  Store,
  ChevronDown,
  ChevronRight,
  Sun,
  Moon
} from 'lucide-react';
import authService from '../services/authService';
import outletService from '../services/outletService';
import tenantService from '../services/tenantService';
import transactionService from '../services/transactionService';
import { Crown, AlertTriangle } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import logoImg from '../assets/ALAM SUBUR.jpeg';

const MainLayout = ({ user, currentView, setView, children }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const isNative = Capacitor.isNativePlatform();
  const [outlets, setOutlets] = useState([]);
  const [tenant, setTenant] = useState(null);
  const [selectedOutletId, setSelectedOutletId] = useState(authService.getSelectedOutlet());
  const [showOutletSelector, setShowOutletSelector] = useState(false);

  // Theme
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      transactionService.syncOfflineTransactions();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Sync on mount if online
    if (navigator.onLine) {
      transactionService.syncOfflineTransactions();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (user.role === 'owner') {
        fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    try {
        const [oData, tData] = await Promise.all([
            outletService.getOutlets(),
            tenantService.getSettings()
        ]);
        
        if (Array.isArray(oData)) {
            setOutlets(oData);
            if (!selectedOutletId && oData.length > 0) {
                const main = oData.find(o => o.is_main) || oData[0];
                authService.setSelectedOutlet(main.id);
                setSelectedOutletId(main.id);
            }
        }
        setTenant(tData);
    } catch (err) {
        console.error('Failed to fetch layout data');
        setOutlets([]);
    }
  };

  const activeOutlet = (Array.isArray(outlets) ? outlets.find(o => o.id === selectedOutletId) : null) || { name: 'Pilih Outlet' };

  const handleOutletSwitch = (id) => {
    authService.setSelectedOutlet(id);
    setSelectedOutletId(id);
    setShowOutletSelector(false);
    window.location.reload(); // Refresh to ensure all data states are reset for the new outlet
  };

  const navItems = [
    { id: 'cashier', label: 'Kasir POS', icon: Calculator, roles: ['owner', 'admin', 'cashier', 'staff'], showNative: true },
    { id: 'kitchen', label: 'Kitchen KDS', icon: Coffee, roles: ['owner', 'admin', 'cashier', 'staff'], showNative: true },
    { id: 'owner', label: 'Dashboard', icon: LayoutDashboard, roles: ['owner'], showNative: false },
    { id: 'products', label: 'Inventory', icon: Package, roles: ['owner', 'admin'], showNative: false },
    { id: 'history', label: 'Riwayat', icon: History, roles: ['owner', 'admin', 'cashier', 'staff'], showNative: true },
    { id: 'settings', label: 'Pengaturan', icon: Settings, roles: ['owner'], showNative: false },
  ];

  const handleLogout = () => {
    authService.logout();
    window.location.reload();
  };

  return (
    <div className="h-screen w-screen flex bg-dark overflow-hidden">


      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-72 backdrop-blur-2xl transition-all duration-500 ease-in-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `} style={{ backgroundColor: 'var(--bg-surface-solid)', borderRight: '1px solid var(--border-subtle)' }}>
        <div className="flex flex-col h-full p-8">
          {/* Logo & Offline Status Badge */}
          <div className="flex items-center gap-3 mb-12">
            <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-lg shadow-primary/20 border border-theme-border-strong bg-theme-surface-soft flex items-center justify-center">
              <img src={logoImg} alt="Alam Subur Logo" className="w-full h-full object-cover" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-lg leading-tight">Alam Subur</h2>
                <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500 shadow-md shadow-green-500/50' : 'bg-yellow-500 shadow-md shadow-yellow-500/50 animate-pulse'}`}></span>
              </div>
              <p className="text-[10px] text-theme-secondary">
                {isOnline ? 'SaaS Multi-Tenant' : 'Offline Mode (Local)'}
              </p>
            </div>
            <button 
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden ml-auto p-2 text-theme-secondary hover:text-white"
            >
              <X size={20} />
            </button>
          </div>

          {/* Outlet Switcher (Owner Only) */}
          {user.role === 'owner' && (
            <div className="mb-8 relative">
                <button 
                    onClick={() => setShowOutletSelector(!showOutletSelector)}
                    className="w-full flex items-center gap-3 p-4 bg-theme-surface-soft border border-theme-border-strong rounded-2xl hover:bg-theme-surface-strong transition-all text-left"
                >
                    <div className="w-8 h-8 bg-secondary/20 text-secondary rounded-xl flex items-center justify-center">
                        <Store size={18} />
                    </div>
                    <div className="flex-1 overflow-hidden">
                        <p className="text-[10px] text-theme-secondary uppercase font-bold tracking-widest">Cabang Aktif</p>
                        <p className="font-bold truncate text-sm">{activeOutlet.name}</p>
                    </div>
                    <ChevronDown size={16} className={`text-theme-secondary transition-transform ${showOutletSelector ? 'rotate-180' : ''}`} />
                </button>

                {showOutletSelector && (
                    <div className="absolute top-full left-0 right-0 mt-2 z-[60] bg-dark/90 backdrop-blur-xl border border-theme-border-strong rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="p-2 space-y-1">
                            {outlets.map(outlet => (
                                <button 
                                    key={outlet.id}
                                    onClick={() => handleOutletSwitch(outlet.id)}
                                    className={`
                                        w-full flex items-center justify-between p-3 rounded-xl transition-all
                                        ${selectedOutletId === outlet.id ? 'bg-primary/20 text-primary' : 'hover:bg-theme-surface-soft text-theme-muted'}
                                    `}
                                >
                                    <span className="font-bold text-sm">{outlet.name}</span>
                                    {selectedOutletId === outlet.id && <ChevronRight size={14} />}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
          )}

          {/* Subscription Status (Owner Only) */}
          {user.role === 'owner' && tenant && (
            <div className="mb-6 p-4 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/5 border border-theme-border-soft">
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <Crown size={14} className="text-primary" />
                        <span className="text-[10px] font-bold uppercase tracking-widest text-theme-muted">Paket Layanan</span>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        tenant.subscription_status === 'active' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'
                    }`}>
                        {tenant.subscription_status === 'active' ? 'AKTIF' : 'EXPIRED'}
                    </span>
                </div>
                <p className="text-sm font-bold mb-1">{tenant.plan_name || 'Trial'}</p>
                <div className="flex items-center justify-between">
                    <p className="text-[10px] text-theme-secondary">
                        Sisa {Math.ceil((new Date(tenant.expiry_date) - new Date()) / (1000 * 60 * 60 * 24))} Hari
                    </p>
                    <button 
                        onClick={() => setView('settings')}
                        className="text-[10px] font-bold text-primary hover:underline"
                    >
                        Upgrade
                    </button>
                </div>
            </div>
          )}

          {/* Navigation */}
          <nav className="flex-1 space-y-2">
            {navItems
              .filter(item => item.roles.includes(user.role))
              .filter(item => isNative ? item.showNative : true)
              .map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setView(item.id);
                  setIsSidebarOpen(false);
                }}
                className={`
                  w-full flex items-center gap-4 px-4 py-4 rounded-2xl transition-all group
                  ${currentView === item.id 
                    ? 'bg-primary text-white shadow-lg shadow-primary/10' 
                    : 'text-theme-muted hover:text-white hover:bg-theme-surface-soft'}
                `}
              >
                <item.icon size={20} className={currentView === item.id ? 'text-white' : 'group-hover:scale-110 transition-transform'} />
                <span className="font-semibold">{item.label}</span>
                {currentView === item.id && (
                  <div className="ml-auto w-1.5 h-1.5 bg-white rounded-full"></div>
                )}
              </button>
            ))}
          </nav>

          {/* Theme Toggle & User Profile & Logout */}
          <div className="mt-auto pt-8 border-t border-theme-border-soft">
            {/* Theme Toggle */}
            <button 
              onClick={toggleTheme}
              className="w-full flex items-center gap-4 px-4 py-3 mb-4 rounded-2xl text-theme-muted hover:text-white hover:bg-theme-surface-soft transition-all font-semibold group"
            >
              {theme === 'dark' ? (
                <Sun size={20} className="group-hover:rotate-45 transition-transform" />
              ) : (
                <Moon size={20} className="group-hover:-rotate-12 transition-transform" />
              )}
              {theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
            </button>

            <button 
              onClick={() => {
                setView('account');
                setIsSidebarOpen(false);
              }}
              className="w-full flex items-center gap-3 mb-6 p-2 -ml-2 rounded-2xl hover:bg-theme-surface-soft transition-all text-left"
            >
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center font-bold text-white shrink-0">
                {(user?.name || user?.email || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="overflow-hidden flex-1">
                <p className="font-bold truncate">{user?.name || user?.email || 'Unknown User'}</p>
                <p className="text-xs text-theme-secondary truncate capitalize">{user?.role || 'User'}</p>
              </div>
              <ChevronRight size={16} className="text-theme-secondary" />
            </button>
            <button 
              onClick={handleLogout}
              className="w-full flex items-center gap-4 px-4 py-3 rounded-2xl text-red-400 hover:bg-red-400/10 transition-all font-semibold"
            >
              <LogOut size={20} />
              Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto">
        {/* Mobile Header Bar */}
        <div className="lg:hidden sticky top-0 left-0 right-0 z-30 flex items-center justify-between px-6 py-4 backdrop-blur-md border-b" style={{ backgroundColor: 'color-mix(in srgb, var(--bg-page) 60%, transparent)', borderColor: 'var(--border-subtle)' }}>
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 hover:bg-theme-surface-soft rounded-xl transition-all"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl overflow-hidden shadow-lg shadow-primary/20 border border-theme-border-strong bg-theme-surface-soft flex items-center justify-center">
              <img src={logoImg} alt="Alam Subur Logo" className="w-full h-full object-cover" />
            </div>
            <span className="font-bold text-sm tracking-tight">Alam Subur</span>
          </div>
          <button 
            onClick={handleLogout}
            className="p-2 hover:bg-red-500/10 text-red-400 hover:text-red-400 rounded-xl transition-all flex items-center justify-center"
            title="Keluar"
          >
            <LogOut size={20} />
          </button>
        </div>

        {/* Overlay for mobile sidebar */}
        {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[45] lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
          ></div>
        )}
        
        <div className="p-6 pt-6 lg:p-10 lg:pt-10">
          {children}
        </div>
      </main>
    </div>
  );
};

export default MainLayout;
