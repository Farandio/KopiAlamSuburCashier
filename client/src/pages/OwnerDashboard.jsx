import React, { useEffect, useState } from 'react';
import socketService from '../services/socket';
import { 
  TrendingUp, 
  Users, 
  CreditCard, 
  Clock, 
  ArrowUpRight,
  Coffee
} from 'lucide-react';
import analyticsService from '../services/analyticsService';
import authService from '../services/authService';
import { 
  AreaChart, 
  Area, 
  BarChart,
  Bar,
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';

const OwnerDashboard = ({ tenantId }) => {
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [stats, setStats] = useState({
    todayTotal: 0,
    todayCount: 0,
    chartData: []
  });
  const [topProducts, setTopProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tenantId) return;

    fetchDashboardData();

    const activeOutletId = authService.getSelectedOutlet();
    socketService.connect(tenantId, activeOutletId);
    socketService.onNewTransaction((data) => {
      // Re-fetch everything to ensure charts and stats are 100% accurate
      fetchDashboardData();
      
      // Still update recent transactions list for immediate feedback
      setRecentTransactions((prev) => [data, ...prev].slice(0, 10));
    });

    return () => socketService.disconnect();
  }, [tenantId]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [statsData, topData, recentData] = await Promise.all([
        analyticsService.getDashboardStats(),
        analyticsService.getTopProducts(),
        analyticsService.getRecentTransactions()
      ]);
      setStats(statsData);
      setTopProducts(topData);
      setRecentTransactions(recentData);
    } catch (err) {
      console.error('Dashboard fetch failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 pb-10">
      {/* Header Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Pendapatan Hari Ini" 
          value={`Rp ${stats.todayTotal.toLocaleString()}`} 
          icon={TrendingUp} 
          color="primary"
        />
        <StatCard 
          title="Total Transaksi" 
          value={stats.todayCount} 
          icon={CreditCard} 
          color="accent"
        />
        <StatCard 
          title="Pelanggan Baru" 
          value={stats.newCustomers || 0} 
          icon={Users} 
          color="secondary"
        />
        <StatCard 
          title="Rata-rata Order" 
          value={`Rp ${Math.round(stats.avgOrder || 0).toLocaleString()}`} 
          icon={Clock} 
          color="gray"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Main Chart */}
        <div className="xl:col-span-2 glass-card p-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-xl font-bold">Analitik Penjualan</h3>
              <p className="text-sm text-theme-secondary">Performa penjualan hari ini</p>
            </div>
          </div>
          <div className="h-80 w-full">
            {stats.chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.chartData}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B4513" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#8B4513" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis dataKey="name" stroke="#666" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#666" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `Rp ${value/1000}k`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1A1A1A', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                    itemStyle={{ color: '#8B4513' }}
                  />
                  <Area type="monotone" dataKey="total" stroke="#8B4513" strokeWidth={3} fillOpacity={1} fill="url(#colorTotal)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-theme-secondary italic">Belum ada data penjualan hari ini</div>
            )}
          </div>
        </div>

        {/* Top Products Chart */}
        <div className="glass-card p-8">
          <div className="mb-8">
            <h3 className="text-xl font-bold">Produk Terlaris</h3>
            <p className="text-sm text-theme-secondary">Volume penjualan per item</p>
          </div>
          <div className="h-80 w-full">
            {topProducts.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts} layout="vertical">
                  <XAxis type="number" hide />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    stroke="#666" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false}
                    width={60}
                  />
                  <Tooltip 
                    cursor={{fill: 'transparent'}}
                    contentStyle={{ backgroundColor: '#1A1A1A', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                  />
                  <Bar dataKey="total" radius={[0, 8, 8, 0]} barSize={20}>
                    {topProducts.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-theme-secondary italic">Belum ada data produk terlaris</div>
            )}
          </div>
        </div>

        {/* Live Feed - Moved to bottom or full width below */}
        <div className="xl:col-span-3 glass-card flex flex-col">
          <div className="p-8 border-b border-theme-border-soft flex items-center justify-between">
            <h3 className="text-xl font-bold">Live Activity</h3>
            <span className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
          </div>
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recentTransactions.map((tx, idx) => (
              <div key={idx} className="flex items-center gap-4 animate-slide-up bg-theme-surface-soft p-4 rounded-2xl">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                  <Coffee size={20} />
                </div>
                <div className="flex-1">
                  <p className="font-bold">Pesanan #{tx.id ? tx.id.slice(0, 8) : 'Baru'}</p>
                  <p className="text-xs text-theme-secondary">{new Date(tx.created_at).toLocaleTimeString()}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-green-400">Rp {tx.total_amount.toLocaleString()}</p>
                </div>
              </div>
            ))}
            {recentTransactions.length === 0 && (
              <div className="col-span-full h-full flex flex-col items-center justify-center text-center opacity-30 py-10">
                <p className="text-sm font-bold italic">Menunggu transaksi baru untuk ditampilkan di sini...</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, trend, icon: Icon, color }) => {
  const colorMap = {
    primary: 'text-primary bg-primary/10',
    accent: 'text-accent bg-accent/10',
    secondary: 'text-secondary bg-secondary/10',
    gray: 'text-theme-muted bg-theme-surface-soft'
  };

  return (
    <div className="glass-card p-6 group">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-2xl ${colorMap[color]} transition-transform group-hover:scale-110`}>
          <Icon size={24} />
        </div>
        {trend && (
          <div className={`flex items-center gap-1 text-sm font-bold ${trend.startsWith('+') ? 'text-green-400' : 'text-red-400'}`}>
            {trend}
            <ArrowUpRight size={14} />
          </div>
        )}
      </div>
      <p className="text-theme-secondary text-sm font-medium mb-1">{title}</p>
      <h4 className="text-2xl font-bold">{value}</h4>
    </div>
  );
};

export default OwnerDashboard;
