import React, { useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';
import transactionService from '../services/transactionService';
import audioService from '../services/audioService';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Coffee, CheckCircle, Clock, Loader2 } from 'lucide-react';

const KitchenDisplay = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchActiveOrders();

    // Subscribe to Supabase Realtime for transaction inserts & updates
    const channel = supabase
      .channel('kds_orders')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        async (payload) => {
          // If a new order is added or status changes, refetch all active orders
          fetchActiveOrders();
          
          if (payload.eventType === 'INSERT') {
            audioService.playPop();
            try { await Haptics.impact({ style: ImpactStyle.Heavy }); } catch (e) {}
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchActiveOrders = async () => {
    try {
      // Query transactions that are still preparing
      const { data, error } = await supabase
        .from('transactions')
        .select(`
          *,
          transaction_items (*, products(name))
        `)
        .eq('status', 'preparing')
        .order('created_at', { ascending: true }); // oldest first (FIFO)

      if (error) throw error;
      setOrders(data || []);
    } catch (err) {
      console.error('Failed to fetch KDS orders', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteOrder = async (orderId) => {
    try {
      await transactionService.updateTransactionStatus(orderId, 'completed');
      audioService.playSuccess();
      try { await Haptics.impact({ style: ImpactStyle.Light }); } catch (e) {}
      // Optimistic update
      setOrders(prev => prev.filter(o => o.id !== orderId));
    } catch (err) {
      alert('Gagal menyelesaikan pesanan');
    }
  };

  const getTimeElapsed = (createdAt) => {
    const elapsed = Date.now() - new Date(createdAt).getTime();
    const minutes = Math.floor(elapsed / 60000);
    if (minutes === 0) return 'Baru saja';
    return `${minutes} menit lalu`;
  };

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white flex items-center gap-3">
            <Coffee className="text-primary animate-bounce" />
            Kitchen & Barista Display
          </h1>
          <p className="text-theme-secondary text-sm mt-1">Antrean pesanan aktif yang sedang disiapkan.</p>
        </div>
        <div className="flex items-center gap-3 bg-theme-surface-soft border border-theme-border-strong rounded-2xl px-5 py-3">
          <Clock size={16} className="text-primary" />
          <span className="font-bold text-sm text-theme-muted">Total Antrean:</span>
          <span className="bg-primary text-white text-xs font-black px-2.5 py-1 rounded-full">{orders.length}</span>
        </div>
      </div>

      {/* Main Grid */}
      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center text-theme-secondary">
          <Loader2 className="animate-spin text-primary mb-4" size={40} />
          <p className="font-bold">Membuka antrean dapur...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center opacity-30">
          <CheckCircle size={80} className="text-green-500 mb-6 animate-pulse" />
          <h3 className="text-2xl font-black text-white mb-2">Dapur Bersih!</h3>
          <p className="text-theme-muted max-w-xs">Tidak ada antrean pesanan aktif saat ini.</p>
        </div>
      ) : (
        <div className="flex-1 overflow-x-auto pb-6 flex gap-6 items-start scrollbar-hide">
          {orders.map((order, idx) => {
            const isLate = (Date.now() - new Date(order.created_at).getTime()) > 600000; // 10 minutes late
            return (
              <div 
                key={order.id} 
                className={`
                  w-80 shrink-0 glass-card p-6 flex flex-col max-h-full border-t-4 transition-all duration-300
                  ${isLate ? 'border-t-red-500 shadow-lg shadow-red-500/5' : 'border-t-primary'}
                `}
              >
                {/* Header Card */}
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span className="text-[10px] text-theme-secondary uppercase font-black tracking-widest">Antrean #{idx + 1}</span>
                    <h4 className="font-black text-lg text-white mt-0.5 truncate max-w-[150px]">
                      Order #{order.id.slice(0, 5)}
                    </h4>
                  </div>
                  <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black ${
                    isLate ? 'bg-red-500/10 text-red-400' : 'bg-theme-surface-soft text-theme-muted'
                  }`}>
                    <Clock size={10} />
                    <span>{getTimeElapsed(order.created_at)}</span>
                  </div>
                </div>

                {/* Divider */}
                <div className="border-t border-theme-border-soft my-3"></div>

                {/* Items List */}
                <div className="flex-1 overflow-y-auto space-y-3.5 my-4 pr-1">
                  {order.transaction_items?.map((item) => (
                    <div key={item.id} className="flex justify-between items-start">
                      <div className="flex gap-3">
                        <span className="font-black text-primary text-base shrink-0 bg-primary/10 w-7 h-7 rounded-lg flex items-center justify-center">
                          {item.quantity}x
                        </span>
                        <span className="font-bold text-sm text-gray-300 leading-tight">
                          {item.products?.name || 'Item'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Action */}
                <button 
                  onClick={() => handleCompleteOrder(order.id)}
                  className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-4 rounded-xl shadow-lg shadow-primary/10 transition-all active:scale-95 flex items-center justify-center gap-2 mt-4"
                >
                  <CheckCircle size={18} />
                  Selesai
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default KitchenDisplay;
