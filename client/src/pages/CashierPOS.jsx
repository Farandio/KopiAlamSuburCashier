import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useCartStore } from '../store/useCartStore';
import { 
  ShoppingCart, 
  Plus, 
  Minus, 
  Trash2, 
  Loader2, 
  CheckCircle2, 
  Search,
  ChevronRight,
  Coffee,
  Printer
} from 'lucide-react';
import transactionService from '../services/transactionService';
import productService from '../services/productService';
import categoryService from '../services/categoryService';
import tenantService from '../services/tenantService';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import audioService from '../services/audioService';
import Skeleton from '../components/Skeleton';
import shiftService from '../services/shiftService';
import { Lock, Unlock, Store } from 'lucide-react';

const ProductCard = React.memo(({ product, onAdd }) => {
  return (
    <div 
      onClick={() => onAdd(product)}
      className="glass-card p-4 cursor-pointer group flex flex-col hover:-translate-y-1 transition-all duration-200"
      style={{ willChange: 'transform' }}
    >
      <div className="aspect-square bg-gradient-to-br from-white/5 to-white/10 rounded-2xl mb-4 flex items-center justify-center overflow-hidden group-hover:scale-105 transition-transform">
        {product.image_url ? (
          <img 
            src={product.image_url} 
            alt={product.name} 
            className="w-full h-full object-cover" 
            loading="lazy"
            decoding="async"
          />
        ) : (
          <Coffee size={40} className="text-primary opacity-50" />
        )}
      </div>
      <h3 className="font-bold text-lg mb-1 truncate">{product.name}</h3>
      <p className="text-primary font-bold text-xl mt-auto">Rp {product.price.toLocaleString()}</p>
      <div className="mt-3 flex items-center text-xs text-gray-500 gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <span>Klik untuk tambah</span>
        <ChevronRight size={12} />
      </div>
    </div>
  );
});

ProductCard.displayName = 'ProductCard';

const CashierPOS = () => {
  const { items, addItem, removeItem, updateQuantity, clearCart } = useCartStore();

  const handleAddItem = useCallback(async (product) => {
    addItem(product);
    audioService.playPop();
    try { await Haptics.impact({ style: ImpactStyle.Light }); } catch(e) {}
  }, [addItem]);

  const handleUpdateQuantity = async (id, qty) => {
    updateQuantity(id, qty);
    audioService.playPop();
    try { await Haptics.impact({ style: ImpactStyle.Light }); } catch(e) {}
  };

  const handleRemoveItem = async (id) => {
    removeItem(id);
    audioService.playError();
    try { await Haptics.impact({ style: ImpactStyle.Heavy }); } catch(e) {}
  };
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');

  // Helper: extract clean name from possible JSON-stringified category
  const catDisplayName = (name) => {
    if (!name) return '';
    if (typeof name === 'string' && name.startsWith('{')) {
      try { return JSON.parse(name).name || name; } catch(e) { return name; }
    }
    return name;
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [tenantSettings, setTenantSettings] = useState(null);
  const [cashReceived, setCashReceived] = useState('');
  const [lastCompletedTx, setLastCompletedTx] = useState(null);

  // Shift Management States
  const [activeShift, setActiveShift] = useState(null);
  const [checkingShift, setCheckingShift] = useState(true);
  const [startingCash, setStartingCash] = useState('');
  const [showCloseShiftModal, setShowCloseShiftModal] = useState(false);
  const [actualCash, setActualCash] = useState('');
  const [expectedCashInDrawer, setExpectedCashInDrawer] = useState(0);

  // QRIS Simulation States
  const [qrisStatus, setQrisStatus] = useState('waiting');

  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }, [items]);

  const tax = subtotal * ((tenantSettings?.tax_rate || 0) / 100);
  const total = subtotal + tax;

  useEffect(() => {
    fetchData();
    fetchSettings();
    checkShift();
  }, []);

  const checkShift = async () => {
    setCheckingShift(true);
    try {
      const shift = await shiftService.getActiveShift();
      setActiveShift(shift);
    } catch (err) {
      console.error('Failed to get active shift', err);
    } finally {
      setCheckingShift(false);
    }
  };

  const handleStartShift = async () => {
    if (!startingCash || parseFloat(startingCash) < 0) {
      alert("Masukkan nominal modal awal yang valid");
      return;
    }
    try {
      const shift = await shiftService.startShift(startingCash);
      setActiveShift(shift);
      audioService.playPop();
    } catch (err) {
      alert("Gagal memulai shift: " + err.message);
    }
  };

  const loadExpectedCash = async () => {
    if (!activeShift) return;
    try {
      const expected = await shiftService.getExpectedCash(activeShift.id);
      setExpectedCashInDrawer(expected);
    } catch (err) {
      console.error('Failed to load expected cash', err);
    }
  };

  useEffect(() => {
    if (showCloseShiftModal) {
      loadExpectedCash();
    }
  }, [showCloseShiftModal]);

  const handleCloseShift = async () => {
    if (!actualCash || parseFloat(actualCash) < 0) {
      alert("Masukkan nominal uang laci yang valid");
      return;
    }
    try {
      await shiftService.closeShift(activeShift.id, actualCash);
      setActiveShift(null);
      setShowCloseShiftModal(false);
      setActualCash('');
      audioService.playSuccess();
    } catch (err) {
      alert("Gagal menutup shift: " + err.message);
    }
  };

  // Reset QRIS status when switching payment method
  useEffect(() => {
    if (paymentMethod === 'qris') {
      setQrisStatus('waiting');
    }
  }, [paymentMethod]);

  const fetchSettings = async () => {
    try {
      const data = await tenantService.getSettings();
      setTenantSettings(data);
    } catch (err) {
      console.error('Failed to fetch settings');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pData, cData] = await Promise.all([
        productService.getProducts(),
        categoryService.getCategories()
      ]);
      setProducts(pData.filter(p => p.is_active));
      setCategories([{ id: 'all', name: 'All' }, ...cData]);
    } catch (err) {
      console.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter(p => 
      (activeCategory === 'All' || p.category === activeCategory) &&
      p.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [products, activeCategory, searchQuery]);

  const handleCheckout = async () => {
    if (items.length === 0) return;
    setIsProcessing(true);
    try {
      const response = await transactionService.createTransaction({
        items,
        total_amount: total,
        payment_method: paymentMethod
      });
      
      const newTx = response.transaction;
      setLastCompletedTx(newTx);
      setShowSuccess(true);
      
      audioService.playSuccess();
      try { await Haptics.notification({ type: 'SUCCESS' }); } catch(e) {}
      
      // Auto print if enabled
      if (tenantSettings?.auto_print) {
        setTimeout(() => window.print(), 500);
      }

      clearCart();
      setIsCartOpen(false);
      setPaymentMethod('cash');
      setCashReceived('');
      setTimeout(() => setShowSuccess(false), 5000);
    } catch (err) {
      audioService.playError();
      try { await Haptics.notification({ type: 'ERROR' }); } catch(e) {}
      alert('Gagal: ' + (err.response?.data?.error || err.message));
    } finally {
      setIsProcessing(false);
    }
  };

  if (checkingShift) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-500 py-20">
        <Loader2 className="animate-spin mb-4 text-primary" size={40} />
        <p>Memeriksa status shift kasir...</p>
      </div>
    );
  }

  if (!activeShift) {
    return (
      <div className="h-[calc(100vh-140px)] flex items-center justify-center p-6">
        <div className="glass-card p-10 max-w-md w-full shadow-[0_0_80px_rgba(139,69,19,0.15)] animate-slide-up">
          <div className="w-16 h-16 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mb-6">
            <Store size={32} />
          </div>
          <h2 className="text-2xl font-bold mb-2">Buka Shift Kasir</h2>
          <p className="text-gray-400 text-sm mb-6 leading-relaxed">
            Sebelum memulai transaksi hari ini, masukkan jumlah modal kas awal di laci uang Anda.
          </p>
          <div className="space-y-4 mb-8">
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-500 mb-1 block">Modal Awal Kas</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold">Rp</span>
                <input 
                  type="number" 
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 font-bold focus:border-primary focus:outline-none"
                  placeholder="0"
                  value={startingCash}
                  onChange={(e) => setStartingCash(e.target.value)}
                />
              </div>
            </div>
          </div>
          <button 
            onClick={handleStartShift}
            className="w-full bg-primary hover:bg-primary/90 text-white py-4 rounded-2xl font-bold transition-all active:scale-95 flex items-center justify-center gap-2"
          >
            Buka Shift Sekarang
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row gap-6 h-[calc(100vh-140px)] md:h-[calc(100vh-140px)] overflow-hidden">
      
      {/* Product Section */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header Tools */}
        <div className="flex flex-col md:flex-row gap-4 mb-8">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={20} />
            <input 
              type="text" 
              placeholder="Cari menu favorit..."
              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-primary transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide">
            <button 
              onClick={() => setShowCloseShiftModal(true)}
              className="px-6 py-4 rounded-2xl font-bold bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all flex items-center gap-2 whitespace-nowrap active:scale-95"
            >
              <Lock size={16} />
              Tutup Shift
            </button>
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.name)}
                className={`
                  px-6 py-4 rounded-2xl font-bold whitespace-nowrap transition-all
                  ${activeCategory === cat.name ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white/5 text-gray-400 hover:bg-white/10'}
                `}
              >
                {catDisplayName(cat.name)}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto pr-2 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 pb-20 md:pb-0" style={{ contain: 'layout' }}>
          {loading ? (
            Array(8).fill(0).map((_, i) => (
              <div key={i} className="glass-card p-4 flex flex-col gap-3">
                <Skeleton className="w-full aspect-square" />
                <Skeleton className="w-3/4 h-6" />
                <Skeleton className="w-1/2 h-5 mt-auto" />
              </div>
            ))
          ) : filteredProducts.map((product, idx) => (
            <ProductCard 
              key={product.id || idx}
              product={product}
              onAdd={handleAddItem}
            />
          ))}
        </div>
      </div>

      {/* Cart Section (Desktop/Tablet Sidebar / Mobile Bottom Sheet) */}
      <div className={`
        fixed inset-y-0 right-0 z-[60] w-full max-w-sm md:relative md:translate-x-0 transition-transform duration-300
        ${isCartOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'}
      `}>
        {/* Mobile Cart Overlay */}
        {isCartOpen && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm md:hidden -z-10" onClick={() => setIsCartOpen(false)}></div>
        )}

        <div className="h-full glass-card overflow-hidden flex flex-col border-none md:border md:border-white/5 rounded-none md:rounded-3xl shadow-2xl">
          <div className="p-5 border-b border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
                <ShoppingCart size={18} />
              </div>
              <h2 className="text-lg font-bold">Detail Pesanan</h2>
            </div>
            <button className="md:hidden text-gray-500" onClick={() => setIsCartOpen(false)}>
              <Trash2 size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {items.map((item) => (
              <div key={item.id} className="flex gap-3 items-center">
                <div className="w-11 h-11 bg-white/5 rounded-xl flex items-center justify-center text-xl text-primary shrink-0 transition-transform hover:scale-105">
                  {item.image || <Coffee size={20} />}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-sm truncate">{item.name}</h4>
                  <p className="text-xs text-gray-500">Rp {item.price.toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2.5 bg-white/5 p-1.5 rounded-xl">
                  <button 
                    onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                    className="p-1 hover:text-primary transition-colors active:scale-90"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="font-bold text-sm min-w-[16px] text-center">{item.quantity}</span>
                  <button 
                    onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                    className="p-1 hover:text-primary transition-colors active:scale-90"
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <button onClick={() => handleRemoveItem(item.id)} className="text-red-500/50 hover:text-red-500 p-1.5 active:scale-90 transition-transform">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            {items.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center opacity-30 py-16">
                <ShoppingCart size={48} className="mb-3" />
                <p className="font-medium text-sm italic">Keranjang masih kosong...</p>
              </div>
            )}
          </div>

          <div className="p-5 bg-white/5 border-t border-white/5">
            {/* Payment Method Selector */}
            <div className="mb-6">
                <p className="text-sm font-bold text-gray-500 mb-3">Metode Pembayaran</p>
                <div className="grid grid-cols-3 gap-2">
                    <button 
                        onClick={() => setPaymentMethod('cash')}
                        className={`py-3 rounded-xl text-xs font-bold transition-all border ${paymentMethod === 'cash' ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' : 'bg-white/5 text-gray-400 border-transparent hover:bg-white/10'}`}
                    >
                        Cash
                    </button>
                    <button 
                        onClick={() => setPaymentMethod('qris')}
                        className={`py-3 rounded-xl text-xs font-bold transition-all border ${paymentMethod === 'qris' ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' : 'bg-white/5 text-gray-400 border-transparent hover:bg-white/10'}`}
                    >
                        QRIS
                    </button>
                    <button 
                        onClick={() => setPaymentMethod('transfer')}
                        className={`py-3 rounded-xl text-xs font-bold transition-all border ${paymentMethod === 'transfer' ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' : 'bg-white/5 text-gray-400 border-transparent hover:bg-white/10'}`}
                    >
                        Transfer
                    </button>
                </div>
            </div>

            {/* Cash Calculator */}
            {paymentMethod === 'cash' && items.length > 0 && (
                <div className="mb-6 space-y-3 animate-in slide-in-from-top-2 duration-300">
                    <div>
                        <label className="text-[10px] uppercase font-bold text-gray-500 mb-1 block">Uang Diterima</label>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">Rp</span>
                            <input 
                                type="number" 
                                className="w-full bg-white/10 border border-white/10 rounded-xl py-3 pl-10 pr-4 font-bold focus:border-primary focus:outline-none"
                                placeholder="0"
                                value={cashReceived}
                                onChange={(e) => setCashReceived(e.target.value)}
                            />
                        </div>
                    </div>
                    {cashReceived && Number(cashReceived) >= total && (
                        <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-xl">
                            <p className="text-[10px] uppercase font-bold text-green-500 mb-1">Kembalian</p>
                            <p className="text-xl font-black text-green-400">Rp {(Number(cashReceived) - total).toLocaleString()}</p>
                        </div>
                    )}
                </div>
            )}

            {/* QRIS Display */}
            {paymentMethod === 'qris' && (
                <div className="mb-6 p-4 bg-white rounded-2xl flex flex-col items-center gap-3 animate-in zoom-in duration-300">
                    <div className="w-full aspect-square max-w-[280px] bg-gray-50 rounded-2xl flex items-center justify-center border-2 border-primary/20 relative overflow-hidden p-3 transition-all shadow-inner">
                        <img 
                            src={tenantSettings?.qris_image_url || `https://api.qrserver.com/v1/create-qr-code/?size=300x300&color=8B4513&data=qris://kopialamsubur/pay?amount=${total}&tx=${Date.now()}`} 
                            alt="QRIS QR Code" 
                            className="w-full h-full object-contain"
                        />
                        {qrisStatus === 'paid' && (
                          <div className="absolute inset-0 bg-green-500/90 flex flex-col items-center justify-center text-white animate-in fade-in duration-300">
                            <CheckCircle2 size={56} className="animate-bounce" />
                            <span className="text-xs font-black uppercase tracking-widest mt-2">LUNAS</span>
                          </div>
                        )}
                    </div>
                    
                    {qrisStatus === 'waiting' ? (
                      <div className="flex flex-col items-center gap-3 w-full">
                        <div className="flex items-center gap-2 px-4 py-2 bg-yellow-500/10 text-yellow-600 rounded-full text-xs font-black animate-pulse">
                          <span className="w-2 h-2 rounded-full bg-yellow-500"></span>
                          <span>MENUNGGU PEMBAYARAN</span>
                        </div>
                        <button 
                          onClick={() => {
                            setQrisStatus('paid');
                            audioService.playSuccess();
                            try { Haptics.impact({ style: ImpactStyle.Medium }); } catch(e) {}
                          }}
                          className="w-full py-3 bg-green-500 hover:bg-green-600 text-white rounded-xl font-bold text-sm transition-all active:scale-95 flex items-center justify-center gap-2"
                        >
                          <CheckCircle2 size={18} />
                          Konfirmasi Pembayaran Diterima
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 px-4 py-2 bg-green-500/10 text-green-500 rounded-full text-xs font-black shadow-sm">
                        <CheckCircle2 size={14} />
                        <span>TERVERIFIKASI — SIAP CHECKOUT</span>
                      </div>
                    )}
                    <p className="text-[9px] font-bold text-dark/40 uppercase tracking-widest italic text-center">Scan QRIS di atas untuk membayar</p>
                </div>
            )}

            {/* Transfer Display */}
            {paymentMethod === 'transfer' && tenantSettings?.bank_account_number && (
                <div className="mb-6 p-4 bg-primary/5 border border-primary/20 rounded-2xl animate-in slide-in-from-top-2 duration-300">
                    <p className="text-[10px] uppercase font-bold text-primary mb-1">Rekening Tujuan</p>
                    <p className="text-sm font-black">{tenantSettings.bank_name}</p>
                    <p className="text-lg font-bold tracking-wider">{tenantSettings.bank_account_number}</p>
                    <p className="text-xs text-gray-500">a.n {tenantSettings.bank_account_name}</p>
                </div>
            )}

            <div className="space-y-3 mb-8">
              <div className="flex justify-between text-gray-400">
                <span>Subtotal</span>
                <span>Rp {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-gray-400">
                <span>Pajak ({tenantSettings?.tax_rate || 0}%)</span>
                <span>Rp {tax.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-2xl font-bold">
                <span>Total</span>
                <span className="text-primary">Rp {total.toLocaleString()}</span>
              </div>
            </div>
            <button 
              disabled={items.length === 0 || isProcessing}
              onClick={handleCheckout}
              className="w-full bg-primary hover:bg-primary/90 text-white py-5 rounded-2xl font-bold shadow-xl shadow-primary/20 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3"
            >
              {isProcessing ? <Loader2 className="animate-spin" /> : 'Selesaikan Pembayaran'}
            </button>
          </div>
        </div>
      </div>

      {/* Floating Mobile Cart Button */}
      {items.length > 0 && !isCartOpen && (
        <button 
          onClick={() => setIsCartOpen(true)}
          className="md:hidden fixed bottom-6 left-6 right-6 z-40 bg-primary text-white p-5 rounded-2xl flex items-center justify-between shadow-2xl animate-slide-up"
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <ShoppingCart size={24} />
              <span className="absolute -top-2 -right-2 bg-white text-primary text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                {items.length}
              </span>
            </div>
            <span className="font-bold text-lg">Lihat Pesanan</span>
          </div>
          <span className="font-bold text-xl">Rp {total.toLocaleString()}</span>
        </button>
      )}

      {/* Success Modal */}
      {showSuccess && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-dark/80 backdrop-blur-md animate-in fade-in duration-300 no-print">
          <div className="glass-card p-10 max-w-sm w-full text-center shadow-[0_0_100px_rgba(139,69,19,0.2)] animate-in zoom-in duration-300">
            <div className="w-24 h-24 bg-green-500 text-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-green-500/20">
              <CheckCircle2 size={56} />
            </div>
            <h2 className="text-3xl font-bold mb-3">Selesai!</h2>
            <p className="text-gray-400 leading-relaxed mb-8">Transaksi telah berhasil diproses.</p>
            
            <div className="space-y-3">
                <button 
                    onClick={handlePrint}
                    className="w-full bg-white text-dark py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-gray-200 transition-all"
                >
                    <Printer size={20} />
                    Cetak Struk
                </button>
                <button 
                    onClick={() => setShowSuccess(false)}
                    className="w-full py-4 text-gray-500 font-bold hover:text-white transition-all"
                >
                    Tutup
                </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden Receipt for Printing */}
      {lastCompletedTx && (
          <div className="hidden-receipt">
              <div className="receipt-content">
                  {tenantSettings?.logo_url && (
                      <div className="receipt-logo-container">
                        <img src={tenantSettings.logo_url} alt="Logo" className="receipt-logo" />
                      </div>
                  )}
                  <h2 className="receipt-header">{tenantSettings?.name || 'KOPI ALAM SUBUR'}</h2>
                  <p className="receipt-sub">{tenantSettings?.address || 'Laporan Transaksi Digital'}</p>
                  <p className="receipt-sub">{tenantSettings?.phone || ''}</p>
                  
                  <div className="receipt-divider"></div>
                  
                  <div className="receipt-info">
                      <p><span>ID Transaksi:</span> <span>#{lastCompletedTx.id}</span></p>
                      <p><span>Waktu:</span> <span>{new Date(lastCompletedTx.created_at).toLocaleString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span></p>
                      <p><span>Kasir:</span> <span>{lastCompletedTx.user_name || 'Staff'}</span></p>
                  </div>
                  
                  <div className="receipt-divider"></div>
                  
                  <div className="receipt-items">
                      {lastCompletedTx.items.map((item, idx) => (
                          <div key={idx} className="receipt-item">
                              <p className="item-name">{item.name}</p>
                              <div className="item-details">
                                  <span>{item.quantity} x {item.price.toLocaleString()}</span>
                                  <span>{(item.quantity * item.price).toLocaleString()}</span>
                              </div>
                          </div>
                      ))}
                  </div>
                  
                  <div className="receipt-divider"></div>
                  
                  <div className="receipt-totals">
                      <div className="total-row font-bold">
                          <span>TOTAL</span>
                          <span>Rp {lastCompletedTx.total_amount.toLocaleString()}</span>
                      </div>
                      <div className="total-row text-sm">
                          <span>Metode</span>
                          <span className="capitalize">{lastCompletedTx.payment_method}</span>
                      </div>
                      {paymentMethod === 'cash' && cashReceived && (
                          <>
                            <div className="total-row text-sm">
                                <span>Bayar</span>
                                <span>{Number(cashReceived).toLocaleString()}</span>
                            </div>
                            <div className="total-row text-sm">
                                <span>Kembali</span>
                                <span>{(Number(cashReceived) - lastCompletedTx.total_amount).toLocaleString()}</span>
                            </div>
                          </>
                      )}
                  </div>
                  
                  <div className="receipt-divider"></div>
                  <p className="receipt-footer">{tenantSettings?.receipt_footer || 'Terima Kasih Atas Kunjungan Anda'}</p>
                  <p className="receipt-footer" style={{fontSize: '8px', opacity: 0.5}}>Powered by SaaS POS</p>
              </div>
          </div>
      )}
      {/* Tutup Shift Modal */}
      {showCloseShiftModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-dark/80 backdrop-blur-md animate-in fade-in duration-300 no-print">
          <div className="glass-card p-10 max-w-md w-full shadow-[0_0_100px_rgba(239,68,68,0.15)] animate-in zoom-in duration-300">
            <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-2xl flex items-center justify-center mb-6">
              <Lock size={32} />
            </div>
            <h2 className="text-2xl font-bold mb-2">Tutup Shift & Rekap Laci</h2>
            <p className="text-gray-400 text-sm mb-6 leading-relaxed">
              Selesaikan shift saat ini dan hitung uang fisik yang ada di laci kasir Anda.
            </p>

            <div className="space-y-4 mb-8">
              <div className="p-4 bg-white/5 border border-white/5 rounded-2xl space-y-2">
                <div className="flex justify-between text-sm text-gray-400">
                  <span>Modal Awal:</span>
                  <span className="font-bold text-white">Rp {activeShift?.starting_cash?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm text-gray-400">
                  <span>Estimasi Uang Tunai di Laci:</span>
                  <span className="font-bold text-primary text-lg">Rp {expectedCashInDrawer.toLocaleString()}</span>
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-gray-500 mb-1 block">Uang Fisik Aktual di Laci</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold">Rp</span>
                  <input 
                    type="number" 
                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 font-bold focus:border-red-500 focus:outline-none"
                    placeholder="0"
                    value={actualCash}
                    onChange={(e) => setActualCash(e.target.value)}
                  />
                </div>
              </div>

              {actualCash && (
                <div className={`p-4 rounded-2xl border ${
                  parseFloat(actualCash) - expectedCashInDrawer === 0 
                    ? 'bg-green-500/10 border-green-500/20 text-green-400' 
                    : parseFloat(actualCash) - expectedCashInDrawer > 0 
                      ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' 
                      : 'bg-red-500/10 border-red-500/20 text-red-400'
                }`}>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] uppercase font-bold">Selisih Rekap</span>
                    <span className="font-black text-lg">
                      Rp {(parseFloat(actualCash) - expectedCashInDrawer).toLocaleString()}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-4">
              <button 
                onClick={() => setShowCloseShiftModal(false)}
                className="flex-1 py-4 text-gray-500 font-bold hover:text-white transition-all active:scale-95"
              >
                Batal
              </button>
              <button 
                onClick={handleCloseShift}
                className="flex-1 bg-red-500 hover:bg-red-600 text-white py-4 rounded-2xl font-bold transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                Tutup Shift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CashierPOS;
