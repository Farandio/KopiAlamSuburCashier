import React, { useState, useEffect, useMemo } from 'react';
import transactionService from '../services/transactionService';
import tenantService from '../services/tenantService';
import productService from '../services/productService';
import expenseService from '../services/expenseService';
import { 
  Search, Calendar, ChevronRight, FileText, 
  Loader2, X, Printer, Download,
  ArrowLeft, Plus,
  TrendingUp, TrendingDown, DollarSign, SlidersHorizontal, Receipt, PieChart as PieChartIcon,
  AlertCircle, CreditCard, ChevronDown, ChevronUp, PackageX
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from 'recharts';

const HistoryPage = () => {
  const [activeTab, setActiveTab] = useState('transaksi'); // 'transaksi' | 'pengeluaran' | 'laporan'
  
  const [transactions, setTransactions] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tenantSettings, setTenantSettings] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterDate, setFilterDate] = useState('');
  
  const [selectedTx, setSelectedTx] = useState(null);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [newExpense, setNewExpense] = useState({ amount: '', category: 'Bahan Baku', description: '', expense_date: '' });

  const fetchSettings = async () => {
    try {
      const data = await tenantService.getSettings();
      setTenantSettings(data);
    } catch (error) {
      console.error('Failed to fetch settings', error);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [txData, exData, prData] = await Promise.all([
        transactionService.getTransactions(),
        expenseService.getExpenses(),
        productService.getProducts()
      ]);
      setTransactions(txData);
      setExpenses(exData);
      setProducts(prData);
    } catch (error) {
      console.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchSettings();
  }, []);

  const filteredTransactions = transactions.filter(tx => {
    const matchesSearch = 
        String(tx.id || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.user_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.items?.some(item => item.name?.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesDate = !filterDate || tx.created_at.startsWith(filterDate);
    return matchesSearch && matchesDate;
  });

  const filteredExpenses = expenses.filter(ex => {
    const matchesSearch = ex.category?.toLowerCase().includes(searchQuery.toLowerCase()) || (ex.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDate = !filterDate || ex.expense_date === filterDate;
    return matchesSearch && matchesDate;
  });

  const totalIncome = useMemo(() => filteredTransactions.reduce((sum, tx) => sum + (tx.total_amount || 0), 0), [filteredTransactions]);
  const totalExpense = useMemo(() => filteredExpenses.reduce((sum, ex) => sum + (ex.amount || 0), 0), [filteredExpenses]);
  const netProfit = totalIncome - totalExpense;

  const analyticsData = useMemo(() => {
    // 1. Daily Trend
    const dailyMap = {};
    const addToDaily = (dateString, type, amount) => {
      if (!dateString) return;
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return;
      const isoDate = d.toISOString().split('T')[0];
      const displayDate = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      if (!dailyMap[isoDate]) dailyMap[isoDate] = { isoDate, name: displayDate, Pemasukan: 0, Pengeluaran: 0 };
      dailyMap[isoDate][type] += amount;
    };
    
    filteredTransactions.forEach(tx => addToDaily(tx.created_at, 'Pemasukan', tx.total_amount || 0));
    filteredExpenses.forEach(ex => addToDaily(ex.expense_date, 'Pengeluaran', ex.amount || 0));
    
    const dailyTrend = Object.values(dailyMap).sort((a, b) => a.isoDate.localeCompare(b.isoDate)).slice(-14); // Last 14 days

    // 2. Top Products
    const productMap = {};
    filteredTransactions.forEach(tx => {
      tx.items?.forEach(item => {
        if (!productMap[item.name]) productMap[item.name] = { name: item.name, Terjual: 0, Pendapatan: 0 };
        productMap[item.name].Terjual += item.quantity;
        productMap[item.name].Pendapatan += item.quantity * item.price_at_time;
      });
    });
    const topProducts = Object.values(productMap).sort((a, b) => b.Terjual - a.Terjual).slice(0, 5);

    // 3. Expense by Category
    const expCatMap = {};
    filteredExpenses.forEach(ex => {
      if (!expCatMap[ex.category]) expCatMap[ex.category] = { name: ex.category, value: 0 };
      expCatMap[ex.category].value += ex.amount || 0;
    });
    const expenseCategories = Object.values(expCatMap).sort((a, b) => b.value - a.value);

    // 4. Least Selling Products
    const productSalesMap = {};
    products.forEach(p => {
      if (p.is_active) {
        let catName = 'Tanpa Kategori';
        if (p.category) {
          if (typeof p.category === 'string') {
            try {
              const parsed = JSON.parse(p.category);
              catName = parsed.name || p.category;
            } catch {
              catName = p.category;
            }
          } else if (typeof p.category === 'object' && p.category.name) {
            catName = p.category.name;
          } else {
            catName = String(p.category);
          }
        }
        productSalesMap[p.name] = { id: p.id, name: p.name, category: catName, price: p.price, Terjual: 0, Pendapatan: 0 };
      }
    });

    filteredTransactions.forEach(tx => {
      tx.items?.forEach(item => {
        if (!productSalesMap[item.name]) {
           productSalesMap[item.name] = { name: item.name, category: 'Lainnya', price: item.price_at_time, Terjual: 0, Pendapatan: 0 };
        }
        productSalesMap[item.name].Terjual += item.quantity;
        productSalesMap[item.name].Pendapatan += item.quantity * item.price_at_time;
      });
    });
    const leastSellingProducts = Object.values(productSalesMap).sort((a, b) => a.Terjual - b.Terjual).slice(0, 10);
    const bestSellingProducts = Object.values(productSalesMap).sort((a, b) => b.Terjual - a.Terjual).slice(0, 10);

    // 5. Low Stock Products
    const lowStockProducts = products.filter(p => p.is_active && p.stock <= 5).sort((a, b) => a.stock - b.stock);

    // 6. Payment Methods
    const paymentMap = {};
    filteredTransactions.forEach(tx => {
      const method = tx.payment_method || 'lainnya';
      const label = method === 'cash' ? 'Tunai' : method === 'qris' ? 'QRIS' : method === 'transfer' ? 'Transfer' : method === 'kasbon' ? 'Kasbon' : method;
      if (!paymentMap[label]) paymentMap[label] = { name: label, transaksi: 0, revenue: 0, original_method: method };
      paymentMap[label].transaksi += 1;
      paymentMap[label].revenue += tx.total_amount || 0;
    });
    const paymentMethods = Object.values(paymentMap).sort((a, b) => b.revenue - a.revenue);

    return { dailyTrend, topProducts, expenseCategories, leastSellingProducts, bestSellingProducts, lowStockProducts, paymentMethods };
  }, [filteredTransactions, filteredExpenses, products]);

  const COLORS = ['#8B4513', '#A0522D', '#CD853F', '#DEB887', '#D2B48C'];

  const handleAddExpense = async (e) => {
    e.preventDefault();
    try {
      await expenseService.addExpense(newExpense);
      setShowAddExpense(false);
      setNewExpense({ amount: '', category: 'Bahan Baku', description: '', expense_date: '' });
      fetchData();
    } catch (error) {
      alert("Gagal mencatat pengeluaran");
      console.error(error);
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!window.confirm("Hapus pengeluaran ini?")) return;
    try {
      await expenseService.deleteExpense(id);
      fetchData();
    } catch (error) {
      alert("Gagal menghapus");
      console.error(error);
    }
  };

  const exportToCSV = () => {
    if (activeTab === 'transaksi') {
        if (filteredTransactions.length === 0) return;
        const headers = ['ID Transaksi', 'Waktu', 'Kasir', 'Daftar Item', 'Total (Rp)', 'Metode Bayar'];
        const rows = filteredTransactions.map(tx => [
        tx.id,
        new Date(tx.created_at).toLocaleString('id-ID'),
        tx.user_name || 'Staff',
        tx.items?.map(i => `${i.name} (${i.quantity}x)`).join(' | '),
        tx.total_amount,
        tx.payment_method
        ]);
        const csvContent = "\ufeff" + [headers, ...rows].map(e => e.map(cell => `"${cell}"`).join(';')).join('\n');
        downloadCSV(csvContent, 'Transaksi');
    } else if (activeTab === 'pengeluaran') {
        if (filteredExpenses.length === 0) return;
        const headers = ['ID Pengeluaran', 'Waktu', 'Kategori', 'Deskripsi', 'Jumlah (Rp)'];
        const rows = filteredExpenses.map(ex => [
            ex.id,
            ex.expense_date,
            ex.category,
            ex.description || '-',
            ex.amount
        ]);
        const csvContent = "\ufeff" + [headers, ...rows].map(e => e.map(cell => `"${cell}"`).join(';')).join('\n');
        downloadCSV(csvContent, 'Pengeluaran');
    }
  };

  const downloadCSV = (content, prefix) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Laporan_${prefix}_${filterDate || 'Semua'}_${new Date().getTime()}.csv`);
    link.click();
  };

  const handlePrintReport = () => {
    if (activeTab === 'pengeluaran' || activeTab === 'laporan') {
      alert("Fitur cetak saat ini difokuskan untuk tab Transaksi. Silakan gunakan tombol Export CSV untuk Pengeluaran.");
      return;
    }
    if (filteredTransactions.length === 0) {
      alert('Tidak ada data untuk dicetak');
      return;
    }
    const printWindow = window.open('', '_blank', 'width=1100,height=900');
    const tableRows = filteredTransactions.map(tx => `
      <tr style="border-bottom: 1px solid #eee;">
        <td style="padding: 12px; font-family: monospace; font-weight: bold; color: #999;">#${tx.id}</td>
        <td style="padding: 12px; font-weight: bold; white-space: nowrap;">${new Date(tx.created_at).toLocaleString('id-ID')}</td>
        <td style="padding: 12px; font-weight: 900;">${tx.user_name || 'Staff'}</td>
        <td style="padding: 12px; color: #666; font-size: 10px;">${tx.items?.map(i => `${i.name} (${i.quantity}x)`).join(', ')}</td>
        <td style="padding: 12px;">
          <span style="padding: 4px 8px; border-radius: 6px; font-size: 9px; font-weight: 900; text-transform: uppercase; background: ${
            tx.payment_method === 'cash' ? '#dcfce7' : tx.payment_method === 'qris' ? '#dbeafe' : '#f3e8ff'
          }; color: ${
            tx.payment_method === 'cash' ? '#15803d' : tx.payment_method === 'qris' ? '#1d4ed8' : '#7e22ce'
          };">${tx.payment_method}</span>
        </td>
        <td style="padding: 12px; text-align: right; font-weight: 900; white-space: nowrap;">Rp ${tx.total_amount?.toLocaleString()}</td>
      </tr>
    `).join('');

    printWindow.document.write(`
      <html>
        <head>
          <title>LAPORAN PREMIUM - ${tenantSettings?.name || 'Kopi Alam Subur'}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
            body { font-family: 'Inter', sans-serif; padding: 40px; background: white; color: black; -webkit-print-color-adjust: exact !important; }
            th { background-color: #8B4513 !important; color: white !important; padding: 15px !important; text-align: left; font-size: 11px; text-transform: uppercase; -webkit-print-color-adjust: exact !important; }
          </style>
        </head>
        <body>
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 64px;">
            <div>
              <h1 style="font-size: 40px; font-weight: 900; color: #8B4513; text-transform: uppercase; letter-spacing: -2px; margin: 0;">${tenantSettings?.name || 'Kopi Alam Subur'}</h1>
              <p style="color: #999; font-weight: bold; font-size: 12px; text-transform: uppercase; letter-spacing: 2px;">Laporan Resmi Penjualan</p>
              <div style="display: flex; gap: 40px; margin-top: 20px;">
                <div><p style="font-size: 10px; color: #999; text-transform: uppercase; font-weight: 900;">Periode</p><p style="font-weight: 900;">${filterDate || 'Semua Waktu'}</p></div>
                <div><p style="font-size: 10px; color: #999; text-transform: uppercase; font-weight: 900;">Total</p><p style="font-weight: 900;">${filteredTransactions.length} Transaksi</p></div>
              </div>
            </div>
            <div style="text-align: right;">
              <div style="background: #1A1A1A; color: white; padding: 8px 16px; border-radius: 8px; font-weight: 900; font-size: 10px; display: inline-block; margin-bottom: 12px;">LAPORAN FINAL</div>
              <p style="font-size: 11px; color: #999;">Dicetak: ${new Date().toLocaleString('id-ID')}</p>
            </div>
          </div>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background-color: #8B4513; color: white;">
                <th style="padding: 15px; border-top-left-radius: 12px;">ID</th>
                <th style="padding: 15px;">Waktu</th>
                <th style="padding: 15px;">Kasir</th>
                <th style="padding: 15px;">Menu</th>
                <th style="padding: 15px;">Metode</th>
                <th style="padding: 15px; text-align: right; border-top-right-radius: 12px;">Total</th>
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
            <tfoot>
              <tr style="background: #f9f9f9;">
                <td colspan="5" style="padding: 30px; text-align: right; font-weight: 900; color: #999; font-size: 11px; letter-spacing: 2px;">TOTAL PENDAPATAN</td>
                <td style="padding: 30px; text-align: right; font-size: 28px; font-weight: 900; color: #8B4513; white-space: nowrap;">Rp ${totalIncome.toLocaleString()}</td>
              </tr>
            </tfoot>
          </table>
          <script>window.onload = () => { setTimeout(() => { window.print(); window.close(); }, 800); };</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handlePrintReceipt = (tx) => {
    if (!tx) return;
    const printWindow = window.open('', '_blank', 'width=400,height=600');
    const itemsHtml = tx.items?.map(item => `
      <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
        <div style="flex: 1;"><div style="font-weight: bold;">${item.name}</div><div style="font-size: 10px;">${item.quantity} x ${item.price_at_time?.toLocaleString()}</div></div>
        <div style="font-weight: bold;">${(item.quantity * item.price_at_time).toLocaleString()}</div>
      </div>
    `).join('');

    printWindow.document.write(`
      <html>
        <head><title>Struk - ${tx.id}</title><style>@import url('https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&display=swap');body { font-family: 'Courier Prime', monospace; width: 280px; padding: 20px; font-size: 12px; color: black; }.text-center { text-align: center; }.border-dashed { border-top: 1px dashed #000; margin: 10px 0; }.flex-between { display: flex; justify-content: space-between; }.font-bold { font-weight: bold; }</style></head>
        <body>
          <div class="text-center">
            <h2 style="margin: 0; text-transform: uppercase;">${tenantSettings?.name || 'Kopi Alam Subur'}</h2>
            <p style="margin: 4px 0; font-size: 10px;">${tenantSettings?.address || ''}</p>
          </div>
          <div class="border-dashed"></div>
          <div class="flex-between"><span>No:</span><span class="font-bold">#${tx.id}</span></div>
          <div class="flex-between"><span>Kasir:</span><span>${tx.user_name}</span></div>
          <div class="flex-between"><span>Waktu:</span><span>${new Date(tx.created_at).toLocaleString('id-ID')}</span></div>
          <div class="border-dashed"></div>
          <div>${itemsHtml}</div>
          <div class="border-dashed"></div>
          <div class="flex-between font-bold" style="font-size: 16px;"><span>TOTAL</span><span>Rp ${tx.total_amount?.toLocaleString()}</span></div>
          <div class="flex-between" style="margin-top: 4px;"><span>Metode</span><span style="text-transform: uppercase;">${tx.payment_method}</span></div>
          <div class="border-dashed"></div>
          <div class="text-center" style="margin-top: 20px;"><p>TERIMA KASIH</p></div>
          <script>window.onload = () => { setTimeout(() => { window.print(); window.close(); }, 500); };</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl md:text-2xl font-bold">Riwayat & Laporan</h1>
        </div>
        {activeTab !== 'laporan' && (
          <button onClick={exportToCSV} className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700 transition-all text-sm shadow-lg shadow-green-600/20">
            <Download size={16} /> Export
          </button>
        )}
      </div>

      {/* TABS */}
      <div className="flex bg-theme-surface-soft p-1 rounded-xl">
        <button onClick={() => setActiveTab('transaksi')} className={`flex-1 py-2.5 rounded-lg text-sm font-bold flex justify-center items-center gap-2 transition-all ${activeTab === 'transaksi' ? 'bg-primary text-white shadow-md' : 'text-theme-secondary hover:text-white'}`}>
          <Receipt size={16} /> Transaksi
        </button>
        <button onClick={() => setActiveTab('pengeluaran')} className={`flex-1 py-2.5 rounded-lg text-sm font-bold flex justify-center items-center gap-2 transition-all ${activeTab === 'pengeluaran' ? 'bg-primary text-white shadow-md' : 'text-theme-secondary hover:text-white'}`}>
          <TrendingDown size={16} /> Pengeluaran
        </button>
        <button onClick={() => setActiveTab('laporan')} className={`flex-1 py-2.5 rounded-lg text-sm font-bold flex justify-center items-center gap-2 transition-all ${activeTab === 'laporan' ? 'bg-primary text-white shadow-md' : 'text-theme-secondary hover:text-white'}`}>
          <TrendingUp size={16} /> Laporan
        </button>
      </div>

      {/* FILTERS */}
      <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-hide">
        <div className="flex flex-col text-xs font-bold text-theme-muted uppercase tracking-wider min-w-max mr-2">
          Filter Aktif
        </div>
        <div className="relative">
          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-theme-secondary" size={14} />
          <input type="date" className="pl-9 pr-3 py-1.5 bg-theme-surface-soft border border-theme-border-strong rounded-full text-xs focus:outline-none focus:border-primary text-theme-main min-w-max" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
        </div>
        <div className="relative flex-1 min-w-[150px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-theme-secondary" size={14} />
          <input type="text" placeholder="Cari..." className="w-full pl-9 pr-3 py-1.5 bg-theme-surface-soft border border-theme-border-strong rounded-full text-xs focus:outline-none focus:border-primary text-theme-main" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </div>
        {activeTab === 'transaksi' && (
          <button onClick={handlePrintReport} className="ml-auto p-2 bg-theme-surface-soft hover:bg-theme-surface-strong border border-theme-border-strong rounded-full text-theme-secondary transition-colors" title="Print Laporan">
            <Printer size={16} />
          </button>
        )}
      </div>

      {/* CONTENT AREA */}
      <div className="mt-4">
        {loading ? (
          <div className="p-20 flex flex-col items-center justify-center gap-4 text-theme-secondary"><Loader2 className="animate-spin" size={40} /></div>
        ) : (
          <>
            {/* TAB: TRANSAKSI */}
            {activeTab === 'transaksi' && (
              <div className="space-y-4">
                {filteredTransactions.length === 0 ? (
                  <div className="bg-white/70 dark:bg-theme-surface-soft rounded-3xl p-10 flex flex-col items-center text-center">
                    <Receipt size={64} className="text-theme-muted mb-4 opacity-50" />
                    <h3 className="font-bold text-lg text-theme-main mb-1">Tidak ada transaksi</h3>
                    <p className="text-sm text-theme-secondary">Belum ada transaksi pada periode yang dipilih</p>
                  </div>
                ) : (
                  filteredTransactions.map((tx, idx) => (
                    <div key={tx.id || idx} onClick={() => setSelectedTx(tx)} className="glass-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-theme-surface-strong transition-all">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-theme-surface-strong rounded-xl flex items-center justify-center text-primary shrink-0"><FileText size={20} /></div>
                        <div><h4 className="font-bold">#{tx.id}</h4><p className="text-xs text-theme-secondary">{new Date(tx.created_at).toLocaleString()}</p></div>
                      </div>
                      <div className="flex items-center gap-6"><div className="text-right"><p className="text-lg font-bold text-primary">Rp {tx.total_amount.toLocaleString()}</p><span className="text-[10px] uppercase font-bold text-theme-secondary">{tx.user_name} • {tx.payment_method}</span></div><ChevronRight className="text-theme-muted" size={16} /></div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB: PENGELUARAN */}
            {activeTab === 'pengeluaran' && (
              <div className="space-y-4">
                <button onClick={() => setShowAddExpense(true)} className="w-full py-4 border-2 border-dashed border-theme-border-strong rounded-2xl flex items-center justify-center gap-2 font-bold text-theme-secondary hover:text-primary hover:border-primary transition-all hover:bg-primary/5">
                  <Plus size={20} /> Catat Pengeluaran Baru
                </button>
                {filteredExpenses.length === 0 ? (
                  <div className="bg-white/70 dark:bg-theme-surface-soft rounded-3xl p-10 flex flex-col items-center text-center mt-4">
                    <TrendingDown size={64} className="text-theme-muted mb-4 opacity-50" />
                    <h3 className="font-bold text-lg text-theme-main mb-1">Tidak ada pengeluaran</h3>
                    <p className="text-sm text-theme-secondary">Belum ada pengeluaran yang dicatat</p>
                  </div>
                ) : (
                  filteredExpenses.map((ex, idx) => (
                    <div key={ex.id || idx} className="glass-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-red-500/10 rounded-xl flex items-center justify-center text-red-500 shrink-0"><TrendingDown size={20} /></div>
                        <div><h4 className="font-bold">{ex.category}</h4><p className="text-xs text-theme-secondary">{ex.expense_date} • {ex.description || '-'}</p></div>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-right"><p className="text-lg font-bold text-red-500">-Rp {ex.amount.toLocaleString()}</p></div>
                        <button onClick={() => handleDeleteExpense(ex.id)} className="text-red-500/50 hover:text-red-500 p-2"><X size={16} /></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB: LAPORAN */}
            {activeTab === 'laporan' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="glass-card p-6 flex items-start gap-4 bg-gradient-to-br from-green-500/10 to-transparent border-green-500/20">
                    <div className="p-3 bg-green-500/20 text-green-500 rounded-xl"><TrendingUp size={24} /></div>
                    <div>
                      <p className="text-xs font-bold text-theme-muted uppercase tracking-wider mb-1">Total Pemasukan</p>
                      <h3 className="text-2xl font-black text-green-500">Rp {totalIncome.toLocaleString()}</h3>
                      <p className="text-xs text-theme-secondary mt-1">{filteredTransactions.length} Transaksi</p>
                    </div>
                  </div>
                  <div className="glass-card p-6 flex items-start gap-4 bg-gradient-to-br from-red-500/10 to-transparent border-red-500/20">
                    <div className="p-3 bg-red-500/20 text-red-500 rounded-xl"><TrendingDown size={24} /></div>
                    <div>
                      <p className="text-xs font-bold text-theme-muted uppercase tracking-wider mb-1">Total Pengeluaran</p>
                      <h3 className="text-2xl font-black text-red-500">Rp {totalExpense.toLocaleString()}</h3>
                      <p className="text-xs text-theme-secondary mt-1">{filteredExpenses.length} Pencatatan</p>
                    </div>
                  </div>
                  <div className={`glass-card p-6 flex items-start gap-4 bg-gradient-to-br ${netProfit >= 0 ? 'from-primary/10 border-primary/20' : 'from-orange-500/10 border-orange-500/20'} to-transparent`}>
                    <div className={`p-3 rounded-xl ${netProfit >= 0 ? 'bg-primary/20 text-primary' : 'bg-orange-500/20 text-orange-500'}`}><DollarSign size={24} /></div>
                    <div>
                      <p className="text-xs font-bold text-theme-muted uppercase tracking-wider mb-1">Laba Bersih</p>
                      <h3 className={`text-2xl font-black ${netProfit >= 0 ? 'text-primary' : 'text-orange-500'}`}>Rp {netProfit.toLocaleString()}</h3>
                      <p className="text-xs text-theme-secondary mt-1">Sisa Keuntungan</p>
                    </div>
                  </div>
                </div>

                {/* CHARTS SECTION */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Daily Trend */}
                  <div className="glass-card p-6 lg:col-span-2">
                    <h4 className="font-bold mb-6 flex items-center gap-2"><TrendingUp size={18} className="text-primary"/> Tren Pemasukan & Pengeluaran</h4>
                    <div className="h-[300px] w-full">
                      {analyticsData.dailyTrend.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={analyticsData.dailyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff15" vertical={false} />
                            <XAxis dataKey="name" tick={{fill: '#888', fontSize: 12}} axisLine={false} tickLine={false} />
                            <YAxis tick={{fill: '#888', fontSize: 12}} axisLine={false} tickLine={false} tickFormatter={(value) => `Rp${value >= 1000 ? (value/1000)+'k' : value}`} />
                            <RechartsTooltip cursor={{fill: '#ffffff0a'}} contentStyle={{backgroundColor: '#1f1f1f', borderColor: '#333', borderRadius: '12px'}} itemStyle={{color: '#fff'}} formatter={(value) => `Rp ${value.toLocaleString()}`} />
                            <Legend wrapperStyle={{fontSize: '12px', paddingTop: '10px'}} />
                            <Bar dataKey="Pemasukan" fill="#22c55e" radius={[4, 4, 0, 0]} barSize={30} />
                            <Bar dataKey="Pengeluaran" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={30} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center text-theme-secondary opacity-50"><SlidersHorizontal size={32} className="mb-2"/> <p className="text-sm">Data tidak cukup untuk grafik</p></div>
                      )}
                    </div>
                  </div>

                  {/* Top Products */}
                  <div className="glass-card p-6">
                    <h4 className="font-bold mb-6 flex items-center gap-2"><PieChartIcon size={18} className="text-primary"/> 5 Produk Terlaris</h4>
                    <div className="h-[250px] w-full">
                      {analyticsData.topProducts.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={analyticsData.topProducts} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff15" horizontal={false} />
                            <XAxis type="number" hide />
                            <YAxis dataKey="name" type="category" tick={{fill: '#888', fontSize: 12}} axisLine={false} tickLine={false} width={100} />
                            <RechartsTooltip cursor={{fill: '#ffffff0a'}} contentStyle={{backgroundColor: '#1f1f1f', borderColor: '#333', borderRadius: '12px'}} formatter={(value) => `${value} Terjual`} />
                            <Bar dataKey="Terjual" fill="#8B4513" radius={[0, 4, 4, 0]} barSize={20}>
                              {analyticsData.topProducts.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center text-theme-secondary opacity-50"><SlidersHorizontal size={32} className="mb-2"/> <p className="text-sm">Belum ada penjualan</p></div>
                      )}
                    </div>
                  </div>

                  {/* Expense by Category */}
                  <div className="glass-card p-6">
                    <h4 className="font-bold mb-6 flex items-center gap-2"><TrendingDown size={18} className="text-red-500"/> Pengeluaran per Kategori</h4>
                    <div className="h-[250px] w-full">
                      {analyticsData.expenseCategories.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={analyticsData.expenseCategories} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" stroke="none">
                              {analyticsData.expenseCategories.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={['#ef4444', '#f97316', '#eab308', '#3b82f6', '#8b5cf6'][index % 5]} />
                              ))}
                            </Pie>
                            <RechartsTooltip contentStyle={{backgroundColor: '#1f1f1f', borderColor: '#333', borderRadius: '12px'}} formatter={(value) => `Rp ${value.toLocaleString()}`} />
                            <Legend wrapperStyle={{fontSize: '12px'}} />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center text-theme-secondary opacity-50"><SlidersHorizontal size={32} className="mb-2"/> <p className="text-sm">Belum ada pengeluaran</p></div>
                      )}
                    </div>
                  </div>
                </div>

                {/* ADDITIONAL REPORTS SECTION */}
                <div className="space-y-6">
                  
                  {/* Produk Paling Laku */}
                  <div className="glass-card p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h4 className="font-bold text-lg">Produk Paling Laku</h4>
                      <div className="flex items-center gap-2">
                        <span className="bg-blue-500/10 text-blue-500 text-xs font-bold px-3 py-1 rounded-full">10 Teratas</span>
                        <ChevronUp size={20} className="text-theme-secondary" />
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      {analyticsData.bestSellingProducts.length > 0 ? (
                        analyticsData.bestSellingProducts.map((prod, idx) => (
                          <div key={idx} className="flex items-center justify-between p-4 bg-theme-surface-strong rounded-2xl">
                            <div className="flex items-center gap-4">
                              <div className="w-8 h-8 rounded-full bg-blue-500/10 text-blue-500 flex items-center justify-center font-bold text-xs shrink-0">
                                #{idx + 1}
                              </div>
                              <div>
                                <p className="font-bold">{prod.name}</p>
                                <p className="text-xs text-theme-secondary">{prod.category} • {prod.Terjual} Terjual</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-bold">Rp{prod.Pendapatan.toLocaleString()}</p>
                              <p className="text-[10px] text-theme-secondary">Rp{prod.price?.toLocaleString() || 0}/unit</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="py-8 flex flex-col items-center text-theme-secondary opacity-50">
                          <PackageX size={32} className="mb-2"/>
                          <p className="text-sm">Tidak ada data produk</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Produk Paling Tidak Laku */}
                  <div className="glass-card p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h4 className="font-bold text-lg">Produk Paling Tidak Laku</h4>
                      <div className="flex items-center gap-2">
                        <span className="bg-purple-500/10 text-purple-500 text-xs font-bold px-3 py-1 rounded-full">10 Terbawah</span>
                        <ChevronUp size={20} className="text-theme-secondary" />
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      {analyticsData.leastSellingProducts.length > 0 ? (
                        analyticsData.leastSellingProducts.map((prod, idx) => (
                          <div key={idx} className="flex items-center justify-between p-4 bg-theme-surface-strong rounded-2xl">
                            <div className="flex items-center gap-4">
                              <div className="w-8 h-8 rounded-full bg-purple-500/10 text-purple-500 flex items-center justify-center font-bold text-xs shrink-0">
                                #{idx + 1}
                              </div>
                              <div>
                                <p className="font-bold">{prod.name}</p>
                                <p className="text-xs text-theme-secondary">{prod.category} • {prod.Terjual} Terjual</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-bold">Rp{prod.Pendapatan.toLocaleString()}</p>
                              <p className="text-[10px] text-theme-secondary">Rp{prod.price?.toLocaleString() || 0}/unit</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="py-8 flex flex-col items-center text-theme-secondary opacity-50">
                          <PackageX size={32} className="mb-2"/>
                          <p className="text-sm">Tidak ada data produk</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Stok Menipis */}
                  <div className="glass-card p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h4 className="font-bold text-lg">Stok Menipis</h4>
                      <div className="flex items-center gap-2">
                        <span className="bg-orange-500/10 text-orange-500 text-xs font-bold px-3 py-1 rounded-full">{analyticsData.lowStockProducts.length} Produk</span>
                        <ChevronUp size={20} className="text-theme-secondary" />
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      {analyticsData.lowStockProducts.length > 0 ? (
                        analyticsData.lowStockProducts.map((prod, idx) => (
                          <div key={idx} className="flex items-center justify-between p-4 bg-theme-surface-strong rounded-2xl">
                            <div className="flex items-center gap-4">
                              <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center shrink-0">
                                <AlertCircle size={20} />
                              </div>
                              <div>
                                <p className="font-bold">{prod.name}</p>
                                <p className="text-xs text-theme-secondary">Sisa Stok: <span className="font-bold text-orange-500">{prod.stock}</span></p>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="py-12 flex flex-col items-center justify-center text-theme-secondary">
                          <PackageX size={48} className="mb-4 opacity-30" />
                          <p className="font-semibold text-theme-main">Tidak ada produk stok menipis</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Metode Pembayaran */}
                  <div className="glass-card p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h4 className="font-bold text-lg">Metode Pembayaran</h4>
                      <span className="bg-theme-surface-strong text-theme-secondary text-xs font-bold px-3 py-1 rounded-full">
                        Periode: {filterDate ? new Date(filterDate).toLocaleDateString('id-ID', {day:'numeric', month:'short'}) : 'Semua Waktu'}
                      </span>
                    </div>
                    
                    <div className="space-y-4">
                      {analyticsData.paymentMethods.length > 0 ? (
                        <>
                          {analyticsData.paymentMethods.map((method, idx) => {
                            const Icon = method.name === 'Tunai' ? DollarSign : method.name === 'QRIS' ? CreditCard : method.name === 'Transfer' ? TrendingUp : Receipt;
                            const colorClass = method.name === 'Tunai' ? 'text-green-500 bg-green-500/10' : method.name === 'QRIS' ? 'text-blue-500 bg-blue-500/10' : method.name === 'Transfer' ? 'text-orange-500 bg-orange-500/10' : 'text-red-500 bg-red-500/10';
                            return (
                              <div key={idx} className="flex items-center justify-between p-4 bg-theme-surface-strong rounded-2xl">
                                <div className="flex items-center gap-4">
                                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${colorClass}`}>
                                    <Icon size={18} />
                                  </div>
                                  <div>
                                    <p className="font-bold">{method.name}</p>
                                    <p className="text-xs text-theme-secondary">{method.transaksi} transaksi</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-4">
                                  <p className="font-bold">Rp{method.revenue.toLocaleString()}</p>
                                  <ChevronDown size={16} className="text-theme-secondary" />
                                </div>
                              </div>
                            )
                          })}
                          <div className="pt-4 border-t border-theme-border-strong flex items-center justify-between">
                            <p className="text-sm font-bold text-theme-secondary">Total Semua Metode</p>
                            <p className="font-black text-lg">Rp{analyticsData.paymentMethods.reduce((sum, item) => sum + item.revenue, 0).toLocaleString()}</p>
                          </div>
                        </>
                      ) : (
                        <div className="py-8 flex flex-col items-center text-theme-secondary opacity-50">
                          <Receipt size={32} className="mb-2"/>
                          <p className="text-sm">Belum ada transaksi</p>
                        </div>
                      )}
                    </div>
                  </div>
                  
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* MODAL TRANSAKSI DETAIL */}
      {selectedTx && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-dark/80 backdrop-blur-md">
          <div className="bg-white text-gray-900 w-full max-w-md p-8 rounded-3xl shadow-2xl relative animate-in zoom-in duration-300">
            <button onClick={() => setSelectedTx(null)} className="absolute top-6 right-6 text-gray-400 hover:text-black"><X size={24} /></button>
            <div className="text-center mb-8">
              <h2 className="text-2xl font-black text-primary uppercase leading-tight">{tenantSettings?.name || 'Kopi Alam Subur'}</h2>
              <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">{tenantSettings?.address}</p>
            </div>
            <div className="border-y border-dashed border-gray-200 py-4 mb-6 text-sm space-y-1">
                <div className="flex justify-between"><span>No. Transaksi</span><span className="font-bold">#{selectedTx.id}</span></div>
                <div className="flex justify-between"><span>Kasir</span><span>{selectedTx.user_name}</span></div>
                <div className="flex justify-between"><span>Waktu</span><span>{new Date(selectedTx.created_at).toLocaleString()}</span></div>
            </div>
            <div className="space-y-4 mb-8 max-h-60 overflow-y-auto pr-2">
              {selectedTx.items?.map((item, idx) => (
                <div key={idx} className="flex justify-between text-sm font-bold"><span>{item.name} ({item.quantity}x)</span><span>Rp {(item.quantity * item.price_at_time).toLocaleString()}</span></div>
              ))}
            </div>
            <div className="border-t-2 border-black pt-4 flex justify-between text-lg font-black uppercase"><span>TOTAL</span><span>Rp {selectedTx.total_amount.toLocaleString()}</span></div>
            <button onClick={() => handlePrintReceipt(selectedTx)} className="w-full mt-8 bg-black text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-gray-800 transition-all shadow-xl"><Printer size={18} /> Cetak Struk</button>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH PENGELUARAN */}
      {showAddExpense && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-dark/80 backdrop-blur-md">
          <div className="glass-card bg-[var(--bg-surface-solid)] w-full max-w-md p-8 rounded-3xl shadow-2xl relative animate-in zoom-in duration-300">
            <button onClick={() => setShowAddExpense(false)} className="absolute top-6 right-6 text-theme-muted hover:text-white"><X size={24} /></button>
            <h3 className="text-xl font-bold mb-6">Catat Pengeluaran</h3>
            <form onSubmit={handleAddExpense} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-theme-muted uppercase">Tanggal</label>
                <input required type="date" className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 mt-1 focus:outline-none focus:border-primary text-theme-main" value={newExpense.expense_date} onChange={(e) => setNewExpense({...newExpense, expense_date: e.target.value})} />
              </div>
              <div>
                <label className="text-xs font-bold text-theme-muted uppercase">Nominal (Rp)</label>
                <input required type="number" min="0" className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 mt-1 focus:outline-none focus:border-primary text-theme-main font-bold" placeholder="Contoh: 50000" value={newExpense.amount} onChange={(e) => setNewExpense({...newExpense, amount: e.target.value})} />
              </div>
              <div>
                <label className="text-xs font-bold text-theme-muted uppercase">Kategori</label>
                <select required className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 mt-1 focus:outline-none focus:border-primary text-theme-main" value={newExpense.category} onChange={(e) => setNewExpense({...newExpense, category: e.target.value})}>
                  <option value="Bahan Baku">Bahan Baku</option>
                  <option value="Operasional">Operasional</option>
                  <option value="Gaji">Gaji Karyawan</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-theme-muted uppercase">Deskripsi</label>
                <textarea className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 px-4 mt-1 focus:outline-none focus:border-primary text-theme-main resize-none h-24" placeholder="Keterangan pengeluaran..." value={newExpense.description} onChange={(e) => setNewExpense({...newExpense, description: e.target.value})}></textarea>
              </div>
              <button type="submit" className="w-full py-4 bg-primary text-white font-bold rounded-xl mt-4 hover:bg-primary/90 transition-all shadow-lg shadow-primary/20">Simpan Pengeluaran</button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default HistoryPage;
