import { supabase } from './supabaseClient';

class SocketService {
  channel;

  connect(tenantId, outletId) {
    // Dengan Supabase, kita gunakan Realtime Channel
    // Kita subscribe ke perubahan pada tabel 'transactions'
    
    // Nama channel bebas, tapi sebaiknya unik per tenant/outlet
    const room = outletId ? `${tenantId}:${outletId}` : tenantId;

    this.channel = supabase.channel(`public:transactions:${room}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'transactions', filter: `tenant_id=eq.${tenantId}` },
        (payload) => {
          console.log('New transaction received!', payload);
          if (this.onTransactionCallback) {
            this.onTransactionCallback(payload.new);
          }
        }
      )
      .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
              console.log('Connected to Supabase Realtime for', room);
          }
      });
  }

  onNewTransaction(callback) {
    this.onTransactionCallback = callback;
  }

  disconnect() {
    if (this.channel) {
      supabase.removeChannel(this.channel);
      console.log('Disconnected from Supabase Realtime');
    }
  }
}

export default new SocketService();
