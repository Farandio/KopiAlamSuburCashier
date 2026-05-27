import React, { useState, useEffect } from 'react';
import transactionService from '../services/transactionService';
import tenantService from '../services/tenantService';
import { 
  History, 
  Search, 
  Calendar, 
  ChevronRight, 
  FileText, 
  User, 
  CreditCard,
  Loader2,
  X,
  Printer,
  Download
} from 'lucide-react';

const HistoryPage = () => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [selectedTx, setSelectedTx] = useState(null);
  const [tenantSettings, setTenantSettings] = useState(null);

  useEffect(() => {
    fetchTransactions();
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const data = await tenantService.getSettings();
      setTenantSettings(data);
    } catch (err) {
      console.error('Failed to fetch settings');
    }
  };

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const data = await transactionService.getTransactions();
      setTransactions(data);
    } catch (err) {
      console.error('Failed to fetch history');
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = () => {
    if (transactions.length === 0) return;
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
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Laporan_Penjualan_${filterDate || 'Semua'}_${new Date().getTime()}.csv`);
    link.click();
  };

  const filteredTransactions = transactions.filter(tx => {
    const matchesSearch = 
        String(tx.id || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.user_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.items?.some(item => item.name?.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesDate = !filterDate || tx.created_at.startsWith(filterDate);
    return matchesSearch && matchesDate;
  });

  const handlePrintReport = () => {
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

    const totalIncome = filteredTransactions.reduce((sum, tx) => sum + (tx.total_amount || 0), 0);

    printWindow.document.write(`
      <html>
        <head>
          <title>LAPORAN PREMIUM - ${tenantSettings?.name || 'Kopi Alam Subur'}</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
            body { font-family: 'Inter', sans-serif; padding: 40px; background: white; color: black; -webkit-print-color-adjust: exact !important; }
            th { background-color: #8B4513 !important; color: white !important; padding: 15px !important; text-align: left; font-size: 11px; text-transform: uppercase; -webkit-print-color-adjust: exact !important; }
          </style>
        </head>
        <body>
          <div class="flex justify-between items-start mb-16">
            <div>
              <div class="flex items-center gap-6 mb-6">
                ${tenantSettings?.logo_url ? `<img src="${tenantSettings.logo_url}" style="height: 64px; object-fit: contain; filter: grayscale(100%);" />` : ''}
                <div>
                  <h1 style="font-size: 40px; font-weight: 900; color: #8B4513; text-transform: uppercase; letter-spacing: -2px; line-height: 1;">${tenantSettings?.name || 'Kopi Alam Subur'}</h1>
                  <p style="color: #999; font-weight: bold; font-size: 12px; text-transform: uppercase; letter-spacing: 2px;">${tenantSettings?.address || 'Laporan Resmi Penjualan'}</p>
                </div>
              </div>
              <div style="display: flex; gap: 40px;">
                <div><p style="font-size: 10px; color: #999; text-transform: uppercase; font-weight: 900;">Periode</p><p style="font-weight: 900;">${filterDate || 'Semua Waktu'}</p></div>
                <div><p style="font-size: 10px; color: #999; text-transform: uppercase; font-weight: 900;">Total</p><p style="font-weight: 900;">${filteredTransactions.length} Transaksi</p></div>
              </div>
            </div>
            <div style="text-align: right;">
              <div style="background: #1A1A1A; color: white; padding: 8px 16px; border-radius: 8px; font-weight: 900; font-size: 10px; display: inline-block; margin-bottom: 12px;">LAPORAN FINAL</div>
              <p style="font-size: 11px; color: #999;">Merchant ID: <b>${String(tenantSettings?.id || '').substring(0,8)}</b></p>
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
          <div style="margin-top: 100px; display: flex; justify-content: space-between; border-top: 2px solid #eee; padding-top: 30px; page-break-inside: avoid;">
            <div style="max-width: 400px;">
              <p style="font-size: 11px; font-weight: 900; color: #999; text-transform: uppercase;">Legal Disclaimer</p>
              <p style="font-size: 10px; color: #999; font-style: italic;">Dokumen ini merupakan laporan resmi Kopi Alam Subur SaaS POS. Segala bentuk manipulasi data pada laporan ini merupakan pelanggaran kebijakan.</p>
            </div>
            <div style="text-align: center; width: 250px;">
              <p style="font-size: 10px; font-weight: 900; color: #999; text-transform: uppercase; margin-bottom: 80px;">Otorisasi,</p>
              <div style="height: 2px; background: #eee; margin-bottom: 8px;"></div>
              <p style="font-weight: 900; text-transform: uppercase;">${tenantSettings?.name || 'Owner'}</p>
            </div>
          </div>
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
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div><h1 className="text-3xl font-bold">Riwayat Transaksi</h1><p className="text-theme-secondary">Log lengkap penjualan harian Anda</p></div>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-theme-secondary" size={20} />
          <input type="text" placeholder="Cari..." className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-primary transition-all" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </div>
        <input type="date" className="bg-theme-surface-soft border border-theme-border-strong rounded-2xl py-4 px-6 focus:outline-none focus:border-primary text-gray-300 cursor-pointer" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
        <button onClick={handlePrintReport} className="premium-button bg-primary text-white shadow-lg shadow-primary/20"><Printer size={20} /> Cetak Laporan Premium</button>
        <button onClick={exportToCSV} className="premium-button bg-theme-surface-soft text-theme-muted"><Download size={20} /></button>
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="p-20 flex flex-col items-center justify-center gap-4 text-theme-secondary"><Loader2 className="animate-spin" size={40} /></div>
        ) : (
          filteredTransactions.map((tx, idx) => (
            <div key={tx.id || idx} onClick={() => setSelectedTx(tx)} className="glass-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-white/[0.05]">
              <div className="flex items-center gap-6">
                <div className="w-14 h-14 bg-theme-surface-soft rounded-2xl flex items-center justify-center text-primary"><FileText size={24} /></div>
                <div><h4 className="font-bold text-lg">#{tx.id}</h4><p className="text-sm text-theme-secondary">{new Date(tx.created_at).toLocaleString()}</p></div>
              </div>
              <div className="flex items-center gap-8"><div className="text-right"><p className="text-xl font-bold text-primary">Rp {tx.total_amount.toLocaleString()}</p><span className="text-xs text-theme-secondary">{tx.user_name} • {tx.payment_method}</span></div><ChevronRight className="text-gray-700" /></div>
            </div>
          ))
        )}
      </div>

      {selectedTx && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-dark/80 backdrop-blur-md">
          <div className="bg-white text-gray-900 w-full max-w-md p-8 rounded-3xl shadow-2xl relative animate-in zoom-in duration-300">
            <button onClick={() => setSelectedTx(null)} className="absolute top-6 right-6 text-theme-muted"><X size={24} /></button>
            <div className="text-center mb-8">
              <h2 className="text-2xl font-black text-primary uppercase leading-tight">{tenantSettings?.name || 'Kopi Alam Subur'}</h2>
              <p className="text-[10px] text-theme-secondary uppercase font-bold tracking-widest">{tenantSettings?.address}</p>
            </div>
            <div className="border-y border-dashed border-gray-200 py-4 mb-6 text-sm space-y-1">
                <div className="flex justify-between"><span>No. Transaksi</span><span className="font-bold">#{selectedTx.id}</span></div>
                <div className="flex justify-between"><span>Kasir</span><span>{selectedTx.user_name}</span></div>
                <div className="flex justify-between"><span>Waktu</span><span>{new Date(selectedTx.created_at).toLocaleString()}</span></div>
            </div>
            <div className="space-y-4 mb-8 max-h-60 overflow-y-auto">
              {selectedTx.items?.map((item, idx) => (
                <div key={idx} className="flex justify-between text-sm font-bold"><span>{item.name} ({item.quantity}x)</span><span>Rp {(item.quantity * item.price_at_time).toLocaleString()}</span></div>
              ))}
            </div>
            <div className="border-t-2 border-dark pt-4 flex justify-between text-lg font-black uppercase"><span>TOTAL</span><span>Rp {selectedTx.total_amount.toLocaleString()}</span></div>
            <button onClick={() => handlePrintReceipt(selectedTx)} className="w-full mt-8 bg-dark text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-gray-800 transition-all"><Printer size={18} /> Cetak Struk</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default HistoryPage;
