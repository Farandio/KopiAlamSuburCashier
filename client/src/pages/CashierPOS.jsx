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
  Printer,
  Tag,
  Percent,
  X as XIcon,
  UserCircle
} from 'lucide-react';
import transactionService from '../services/transactionService';
import productService from '../services/productService';
import categoryService from '../services/categoryService';
import tenantService from '../services/tenantService';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import audioService from '../services/audioService';
import Skeleton from '../components/Skeleton';
import shiftService from '../services/shiftService';
import discountService from '../services/discountService';
import customerService from '../services/customerService';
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
      <div className="mt-3 flex items-center text-xs text-theme-secondary gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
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

  // Discount
  const [availableDiscounts, setAvailableDiscounts] = useState([]);
  const [selectedDiscount, setSelectedDiscount] = useState(null);
  const [showDiscountPicker, setShowDiscountPicker] = useState(false);

  // Customer
  const [availableCustomers, setAvailableCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);

  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }, [items]);

  const tax = subtotal * ((tenantSettings?.tax_rate || 0) / 100);
  const discountAmount = useMemo(() => {
    if (!selectedDiscount) return 0;
    if (selectedDiscount.type === 'percentage') return Math.round(subtotal * selectedDiscount.value / 100);
    return Math.min(selectedDiscount.value, subtotal);
  }, [selectedDiscount, subtotal]);
  const total = subtotal + tax - discountAmount;

  useEffect(() => {
    fetchData();
    fetchSettings();
    checkShift();
    fetchDiscounts();
    fetchCustomers();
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

  const fetchDiscounts = async () => {
    try { const data = await discountService.getActiveDiscounts(); setAvailableDiscounts(data); } catch(e) { setAvailableDiscounts([]); }
  };

  const fetchCustomers = async () => {
    try { const data = await customerService.getActiveCustomers(); setAvailableCustomers(data); } catch(e) { setAvailableCustomers([]); }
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
        payment_method: paymentMethod,
        discount_name: selectedDiscount?.name || null,
        discount_amount: discountAmount || 0,
        customer_id: selectedCustomer?.id || null,
        customer_name: selectedCustomer?.name || null,
        customer_phone: selectedCustomer?.phone || null
      });
      
      const newTx = response.transaction;
      // Attach metadata for receipt display
      newTx._discount_name = selectedDiscount?.name || null;
      newTx._discount_amount = discountAmount || 0;
      newTx._customer_name = selectedCustomer?.name || null;
      newTx._customer_phone = selectedCustomer?.phone || null;
      newTx._subtotal = subtotal;
      newTx._tax = tax;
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
      setSelectedDiscount(null);
      setSelectedCustomer(null);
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
      <div className="h-full flex flex-col items-center justify-center text-theme-secondary py-20">
        <Loader2 className="animate-spin mb-4 text-primary" size={40} />
        <p>Memeriksa status shift kasir...</p>
      </div>
    );
  }

  if (!activeShift) {
    return (
      <div className="h-[calc(100vh-140px)] flex items-center justify-center p-6">
        <div className="glass-card bg-[var(--bg-surface-solid)] p-10 max-w-md w-full shadow-[0_0_80px_rgba(139,69,19,0.15)] animate-slide-up">
          <div className="w-16 h-16 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mb-6">
            <Store size={32} />
          </div>
          <h2 className="text-2xl font-bold mb-2">Buka Shift Kasir</h2>
          <p className="text-theme-muted text-sm mb-6 leading-relaxed">
            Sebelum memulai transaksi hari ini, masukkan jumlah modal kas awal di laci uang Anda.
          </p>
          <div className="space-y-4 mb-8">
            <div>
              <label className="text-[10px] uppercase font-bold text-theme-secondary mb-1 block">Modal Awal Kas</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-theme-muted font-bold">Rp</span>
                <input 
                  type="number" 
                  className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-2xl py-4 pl-12 pr-4 font-bold focus:border-primary focus:outline-none"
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
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-theme-secondary" size={20} />
            <input 
              type="text" 
              placeholder="Cari menu favorit..."
              className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-primary transition-all"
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
                  ${activeCategory === cat.name ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-theme-surface-soft text-theme-muted hover:bg-theme-surface-strong'}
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

        <div className="h-full glass-card overflow-hidden flex flex-col border-none md:border md:border-theme-border-soft rounded-none md:rounded-3xl shadow-2xl">
          <div className="p-5 border-b border-theme-border-soft flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
                <ShoppingCart size={18} />
              </div>
              <h2 className="text-lg font-bold">Detail Pesanan</h2>
            </div>
            <button className="md:hidden text-theme-secondary" onClick={() => setIsCartOpen(false)}>
              <Trash2 size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {items.map((item) => (
              <div key={item.id} className="flex gap-3 items-center">
                <div className="w-11 h-11 bg-theme-surface-soft rounded-xl flex items-center justify-center text-xl text-primary shrink-0 transition-transform hover:scale-105">
                  {item.image || <Coffee size={20} />}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-sm truncate">{item.name}</h4>
                  <p className="text-xs text-theme-secondary">Rp {item.price.toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2.5 bg-theme-surface-soft p-1.5 rounded-xl">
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

          <div className="p-5 bg-theme-surface-soft border-t border-theme-border-soft shrink-0 max-h-[50vh] overflow-y-auto scrollbar-hide">
            {/* Payment Method Selector */}
            <div className="mb-6">
                <p className="text-sm font-bold text-theme-secondary mb-3">Metode Pembayaran</p>
                <div className="grid grid-cols-3 gap-2">
                    <button 
                        onClick={() => setPaymentMethod('cash')}
                        className={`py-3 rounded-xl text-xs font-bold transition-all border ${paymentMethod === 'cash' ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' : 'bg-theme-surface-soft text-theme-muted border-transparent hover:bg-theme-surface-strong'}`}
                    >
                        Cash
                    </button>
                    <button 
                        onClick={() => setPaymentMethod('qris')}
                        className={`py-3 rounded-xl text-xs font-bold transition-all border ${paymentMethod === 'qris' ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' : 'bg-theme-surface-soft text-theme-muted border-transparent hover:bg-theme-surface-strong'}`}
                    >
                        QRIS
                    </button>
                    <button 
                        onClick={() => setPaymentMethod('transfer')}
                        className={`py-3 rounded-xl text-xs font-bold transition-all border ${paymentMethod === 'transfer' ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' : 'bg-theme-surface-soft text-theme-muted border-transparent hover:bg-theme-surface-strong'}`}
                    >
                        Transfer
                    </button>
                </div>
            </div>

            {/* Cash Calculator */}
            {paymentMethod === 'cash' && items.length > 0 && (
                <div className="mb-6 space-y-3 animate-in slide-in-from-top-2 duration-300">
                    <div>
                        <label className="text-[10px] uppercase font-bold text-theme-secondary mb-1 block">Uang Diterima</label>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-theme-secondary font-bold">Rp</span>
                            <input 
                                type="number" 
                                className="w-full bg-theme-surface-strong border border-theme-border-strong rounded-xl py-3 pl-10 pr-4 font-bold focus:border-primary focus:outline-none"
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
                            Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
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
                    <p className="text-xs text-theme-secondary">a.n {tenantSettings.bank_account_name}</p>
                </div>
            )}

            {/* Discount Picker */}
            {items.length > 0 && (
              <div className="mb-6">
                {selectedDiscount ? (
                  <div className="flex items-center justify-between p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl animate-in slide-in-from-top-2 duration-200">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
                        {selectedDiscount.type === 'percentage' ? <Percent size={14} className="text-purple-400" /> : <Tag size={14} className="text-purple-400" />}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-purple-400">{selectedDiscount.name}</p>
                        <p className="text-[10px] text-purple-400/70">
                          {selectedDiscount.type === 'percentage' ? `${selectedDiscount.value}%` : `Rp ${Number(selectedDiscount.value).toLocaleString()}`} → -Rp {discountAmount.toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <button type="button" onClick={() => setSelectedDiscount(null)} className="p-1.5 text-purple-400 hover:bg-purple-500/20 rounded-lg transition-all">
                      <XIcon size={16} />
                    </button>
                  </div>
                ) : availableDiscounts.length > 0 && (
                  <button type="button" onClick={() => setShowDiscountPicker(true)} className="w-full flex items-center justify-center gap-2 py-3 bg-theme-surface-soft border border-dashed border-white/15 rounded-xl text-xs font-bold text-theme-muted hover:bg-theme-surface-strong hover:text-purple-400 hover:border-purple-500/30 transition-all">
                    <Tag size={14} /> Gunakan Diskon
                  </button>
                )}
              </div>
            )}

            <div className="space-y-3 mb-8">
              {/* Customer Selection */}
              <div className="flex justify-between items-center py-2 border-b border-theme-border-soft border-dashed mb-2">
                <span className="text-theme-muted">Pelanggan</span>
                {selectedCustomer ? (
                  <div onClick={() => setShowCustomerPicker(true)} className="flex items-center gap-2 bg-blue-500/10 text-blue-400 px-3 py-1.5 rounded-lg hover:bg-blue-500/20 transition-all group cursor-pointer">
                    <UserCircle size={16} />
                    <span className="text-sm font-bold truncate max-w-[100px]">{selectedCustomer.name}</span>
                    <button onClick={(e) => { e.stopPropagation(); setSelectedCustomer(null); }} className="ml-1 opacity-50 hover:opacity-100 hover:text-white"><XIcon size={14} /></button>
                  </div>
                ) : (
                  <button onClick={() => setShowCustomerPicker(true)} className="flex items-center gap-2 bg-theme-surface-soft text-gray-300 px-3 py-1.5 rounded-lg hover:bg-theme-surface-strong transition-all text-sm font-bold">
                    <Plus size={16} /> Pilih
                  </button>
                )}
              </div>

              {/* Subtotal & Tax */}
              <div className="flex justify-between text-theme-muted">
                <span>Subtotal</span>
                <span>Rp {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-theme-muted">
                <span>Pajak ({tenantSettings?.tax_rate || 0}%)</span>
                <span>Rp {tax.toLocaleString()}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-purple-400">
                  <span>Diskon ({selectedDiscount?.name})</span>
                  <span>-Rp {discountAmount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-2xl font-bold">
                <span>Total</span>
                <span className="text-primary">Rp {total.toLocaleString()}</span>
              </div>
            </div>
            <button 
              disabled={items.length === 0 || isProcessing || (paymentMethod === 'cash' && (!cashReceived || Number(cashReceived) < total)) || (paymentMethod === 'qris' && qrisStatus !== 'paid')}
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

      {/* Customer Picker Modal */}
      {showCustomerPicker && (
        <div className="fixed inset-0 z-[100] flex items-end md:items-center justify-center p-0 md:p-6 bg-dark/80 backdrop-blur-md animate-in fade-in duration-200 no-print" onClick={() => setShowCustomerPicker(false)}>
          <div className="glass-card bg-[var(--bg-surface-solid)] w-full max-w-sm rounded-t-3xl md:rounded-3xl p-6 animate-in slide-in-from-bottom-4 duration-300" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2"><UserCircle size={20} className="text-blue-400" /><h3 className="font-bold text-lg">Pilih Pelanggan</h3></div>
              <button onClick={() => setShowCustomerPicker(false)} className="p-1.5 text-theme-secondary hover:text-gray-900"><XIcon size={20} /></button>
            </div>
            <div className="space-y-2 max-h-[50vh] overflow-y-auto">
              {availableCustomers.map(cust => (
                <button key={cust.id} onClick={() => { setSelectedCustomer(cust); setShowCustomerPicker(false); audioService.playPop(); }} className="w-full flex items-center gap-4 p-4 bg-theme-surface-soft hover:bg-blue-500/10 border border-theme-border-strong hover:border-blue-500/20 rounded-xl transition-all text-left group">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cust.customer_type === 'VIP' ? 'bg-amber-500/10 text-amber-500' : 'bg-blue-500/10 text-blue-400'}`}>
                    <UserCircle size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm truncate">{cust.name}</p>
                    <p className="text-xs text-theme-secondary truncate">{cust.phone || cust.email || 'Tidak ada kontak'}</p>
                  </div>
                  <ChevronRight size={16} className="text-theme-secondary group-hover:text-blue-400 transition-colors" />
                </button>
              ))}
              {availableCustomers.length === 0 && (
                <div className="text-center py-8">
                  <p className="text-theme-secondary text-sm">Belum ada pelanggan.</p>
                  <p className="text-xs text-gray-600 mt-1">Tambahkan di menu Pengaturan.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {/* Discount Picker Modal */}
      {showDiscountPicker && (
        <div className="fixed inset-0 z-[100] flex items-end md:items-center justify-center p-0 md:p-6 bg-dark/80 backdrop-blur-md animate-in fade-in duration-200 no-print" onClick={() => setShowDiscountPicker(false)}>
          <div className="glass-card bg-[var(--bg-surface-solid)] w-full max-w-sm rounded-t-3xl md:rounded-3xl p-6 animate-in slide-in-from-bottom-4 duration-300" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2"><Tag size={20} className="text-purple-400" /><h3 className="font-bold text-lg">Pilih Diskon</h3></div>
              <button onClick={() => setShowDiscountPicker(false)} className="p-1.5 text-theme-secondary hover:text-white"><XIcon size={20} /></button>
            </div>
            <div className="space-y-2 max-h-[50vh] overflow-y-auto">
              {availableDiscounts.map(disc => (
                <button key={disc.id} onClick={() => { setSelectedDiscount(disc); setShowDiscountPicker(false); audioService.playPop(); }} className="w-full flex items-center gap-4 p-4 bg-theme-surface-soft hover:bg-purple-500/10 border border-theme-border-strong hover:border-purple-500/20 rounded-xl transition-all text-left group">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${disc.type === 'percentage' ? 'bg-purple-500/10 text-purple-400' : 'bg-green-500/10 text-green-400'}`}>
                    {disc.type === 'percentage' ? <Percent size={18} /> : <span className="text-sm font-black">Rp</span>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm truncate">{disc.name}</p>
                    <p className="text-xs text-theme-secondary">
                      {disc.type === 'percentage' ? `Potongan ${disc.value}%` : `Potongan Rp ${Number(disc.value).toLocaleString()}`}
                      {disc.type === 'percentage' && subtotal > 0 && <span className="text-purple-400 ml-1">(-Rp {Math.round(subtotal * disc.value / 100).toLocaleString()})</span>}
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-theme-secondary group-hover:text-purple-400 transition-colors" />
                </button>
              ))}
              {availableDiscounts.length === 0 && (
                <div className="py-8 text-center text-theme-secondary">
                  <Percent size={32} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm font-bold">Tidak ada diskon aktif</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showSuccess && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-dark/80 backdrop-blur-md animate-in fade-in duration-300 no-print">
          <div className="glass-card bg-[var(--bg-surface-solid)] p-10 max-w-sm w-full text-center shadow-[0_0_100px_rgba(139,69,19,0.2)] animate-in zoom-in duration-300">
            <div className="w-24 h-24 bg-green-500 text-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-green-500/20">
              <CheckCircle2 size={56} />
            </div>
            <h2 className="text-3xl font-bold mb-3">Selesai!</h2>
            <p className="text-theme-muted leading-relaxed mb-8">Transaksi telah berhasil diproses.</p>
            
            <div className="space-y-3">
                <button 
                    onClick={handlePrint}
                    className="w-full bg-white text-gray-900 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-gray-200 transition-all"
                >
                    <Printer size={20} />
                    Cetak Struk
                </button>
                <button 
                    onClick={() => setShowSuccess(false)}
                    className="w-full py-4 text-theme-secondary font-bold hover:text-white transition-all"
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
                      {lastCompletedTx._customer_name && (
                        <p><span>Pelanggan:</span> <span>{lastCompletedTx._customer_name}</span></p>
                      )}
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
                      <div className="total-row text-sm">
                          <span>Subtotal</span>
                          <span>Rp {(lastCompletedTx._subtotal || lastCompletedTx.total_amount).toLocaleString()}</span>
                      </div>
                      {(lastCompletedTx._tax > 0) && (
                        <div className="total-row text-sm">
                          <span>Pajak</span>
                          <span>Rp {lastCompletedTx._tax.toLocaleString()}</span>
                        </div>
                      )}
                      {lastCompletedTx._discount_amount > 0 && (
                        <div className="total-row text-sm" style={{color: '#a855f7'}}>
                          <span>Diskon ({lastCompletedTx._discount_name})</span>
                          <span>-Rp {lastCompletedTx._discount_amount.toLocaleString()}</span>
                        </div>
                      )}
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
          <div className="glass-card bg-[var(--bg-surface-solid)] p-10 max-w-md w-full shadow-[0_0_100px_rgba(239,68,68,0.15)] animate-in zoom-in duration-300">
            <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-2xl flex items-center justify-center mb-6">
              <Lock size={32} />
            </div>
            <h2 className="text-2xl font-bold mb-2">Tutup Shift & Rekap Laci</h2>
            <p className="text-theme-muted text-sm mb-6 leading-relaxed">
              Selesaikan shift saat ini dan hitung uang fisik yang ada di laci kasir Anda.
            </p>

            <div className="space-y-4 mb-8">
              <div className="p-4 bg-theme-surface-soft border border-theme-border-soft rounded-2xl space-y-2">
                <div className="flex justify-between text-sm text-theme-muted">
                  <span>Modal Awal:</span>
                  <span className="font-bold text-white">Rp {activeShift?.starting_cash?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm text-theme-muted">
                  <span>Estimasi Uang Tunai di Laci:</span>
                  <span className="font-bold text-primary text-lg">Rp {expectedCashInDrawer.toLocaleString()}</span>
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-theme-secondary mb-1 block">Uang Fisik Aktual di Laci</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-theme-muted font-bold">Rp</span>
                  <input 
                    type="number" 
                    className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-2xl py-4 pl-12 pr-4 font-bold focus:border-red-500 focus:outline-none"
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
                className="flex-1 py-4 text-theme-secondary font-bold hover:text-white transition-all active:scale-95"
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
