import { supabase } from './supabaseClient';
import authService from './authService';

class AnalyticsService {
  async getDashboardStats() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return {
        todayTotal: 0,
        todayCount: 0,
        chartData: [],
        avgOrder: 0,
        newCustomers: 0
    };

    // Ini bisa dioptimalkan dengan Supabase RPC (Stored Procedure), 
    // namun untuk sekarang kita fetch basic aggregates

    const { data: trxData, error: trxError } = await supabase
      .from('transactions')
      .select('total_amount, created_at')
      .eq('tenant_id', user.tenant_id);

    const { count: productCount, error: pError } = await supabase
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('tenant_id', user.tenant_id);

    if (trxError || pError) {
        console.error("Error fetching stats");
        throw trxError || pError;
    }

    // Filter for today
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayTx = trxData.filter(t => new Date(t.created_at) >= today);
    const todayTotal = todayTx.reduce((sum, t) => sum + t.total_amount, 0);
    const todayCount = todayTx.length;
    const avgOrder = todayCount > 0 ? todayTotal / todayCount : 0;

    // Generate simple chart data (by hour for today)
    const chartData = [];
    for(let i=8; i<=22; i+=2) {
        chartData.push({
            name: `${i}:00`,
            total: todayTx.filter(t => {
                const h = new Date(t.created_at).getHours();
                return h >= i && h < i+2;
            }).reduce((s, t) => s + t.total_amount, 0)
        });
    }

    return {
      todayTotal,
      todayCount,
      chartData,
      avgOrder,
      newCustomers: 0
    };
  }

  async getTopProducts() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return [];

    try {
      // Fetch transaction items for this tenant
      // We can query transaction_items directly; RLS enforces that it belongs to the authenticated user's tenant transactions.
      const { data, error } = await supabase
        .from('transaction_items')
        .select(`
          quantity,
          products (
            name
          )
        `);

      if (error) {
        console.error("Error fetching top products:", error);
        return [];
      }

      if (!data) return [];

      // Aggregate quantities by product name
      const productMap = {};
      data.forEach(item => {
        const name = item.products?.name || 'Unknown Product';
        const qty = item.quantity || 0;
        productMap[name] = (productMap[name] || 0) + qty;
      });

      // Convert to array and sort descending
      const sorted = Object.entries(productMap)
        .map(([name, total]) => ({ name, total }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 5); // Limit to top 5 products

      // Assign warm palette colors matching the Kopi Alam Subur aesthetic
      const colors = ['#8B4513', '#CD853F', '#D2691E', '#F4A460', '#DEB887'];
      return sorted.map((item, idx) => ({
        ...item,
        color: colors[idx % colors.length]
      }));
    } catch (err) {
      console.error("getTopProducts exception:", err);
      return [];
    }
  }

  async getRecentTransactions() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return [];

    try {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('tenant_id', user.tenant_id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) {
        console.error("Error fetching recent transactions:", error);
        return [];
      }
      return data || [];
    } catch (err) {
      console.error("getRecentTransactions exception:", err);
      return [];
    }
  }
}

export default new AnalyticsService();
