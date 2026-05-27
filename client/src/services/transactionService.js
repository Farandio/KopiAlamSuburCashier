import { supabase } from './supabaseClient';
import authService from './authService';
import indexedDBService from './indexedDBService';

class TransactionService {
  async getTransactions() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return [];

    const { data, error } = await supabase
      .from('transactions')
      .select(`
        *,
        transaction_items (*, products(name))
      `)
      .eq('tenant_id', user.tenant_id)
      .order('created_at', { ascending: false });

    if (error) {
        console.error("Error fetching transactions:", error);
        throw error;
    }

    // Map transaction_items to items for compatibility with client-side UI
    return (data || []).map(tx => ({
      ...tx,
      items: tx.transaction_items?.map(item => ({
        id: item.product_id,
        name: item.products?.name || 'Unknown Product',
        quantity: item.quantity,
        price: item.price_at_time,
        price_at_time: item.price_at_time
      })) || []
    }));
  }

  async createTransaction(transactionData) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) throw new Error("Not authorized");

    // Check online status
    if (!navigator.onLine) {
      console.warn("Device is offline. Saving transaction to IndexedDB.");
      const cached = await indexedDBService.saveTransaction(transactionData);
      
      const mockTrx = {
        id: cached.temp_id,
        tenant_id: user.tenant_id,
        user_id: user.id,
        total_amount: transactionData.total_amount,
        payment_method: transactionData.payment_method,
        status: 'preparing',
        customer_id: transactionData.customer_id || null,
        customer_name: transactionData.customer_name || null,
        customer_phone: transactionData.customer_phone || null,
        discount_name: transactionData.discount_name || null,
        discount_amount: transactionData.discount_amount || 0,
        created_at: cached.created_at,
        items: transactionData.items, // attach items for printing
        is_offline: true
      };
      
      return { transaction: mockTrx };
    }

    try {
      return await this.uploadTransactionDirect(transactionData);
    } catch (err) {
      console.error("Supabase request failed, falling back to IndexedDB:", err);
      const cached = await indexedDBService.saveTransaction(transactionData);
      
      const mockTrx = {
        id: cached.temp_id,
        tenant_id: user.tenant_id,
        user_id: user.id,
        total_amount: transactionData.total_amount,
        payment_method: transactionData.payment_method,
        status: 'preparing',
        customer_id: transactionData.customer_id || null,
        customer_name: transactionData.customer_name || null,
        customer_phone: transactionData.customer_phone || null,
        discount_name: transactionData.discount_name || null,
        discount_amount: transactionData.discount_amount || 0,
        created_at: cached.created_at,
        items: transactionData.items,
        is_offline: true
      };
      
      return { transaction: mockTrx };
    }
  }

  async uploadTransactionDirect(transactionData) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) throw new Error("Not authorized");

    // 1. Insert Transaction
    const { data: trxData, error: trxError } = await supabase
      .from('transactions')
      .insert([{
        tenant_id: user.tenant_id,
        user_id: user.id,
        total_amount: transactionData.total_amount,
        payment_method: transactionData.payment_method,
        status: transactionData.status || 'completed',
        customer_id: transactionData.customer_id || null,
        customer_name: transactionData.customer_name || null,
        customer_phone: transactionData.customer_phone || null,
        discount_name: transactionData.discount_name || null,
        discount_amount: transactionData.discount_amount || 0
      }])
      .select()
      .single();

    if (trxError) throw trxError;

    // 2. Insert Transaction Items
    const items = transactionData.items.map(item => ({
      transaction_id: trxData.id,
      product_id: item.id,
      quantity: item.quantity || item.qty,
      price_at_time: item.price
    }));

    const { error: itemsError } = await supabase
      .from('transaction_items')
      .insert(items);

    if (itemsError) throw itemsError;

    // 3. Kurangi stok produk
    for (const item of items) {
        // Fetch current stock
        const { data: pData } = await supabase.from('products').select('stock').eq('id', item.product_id).single();
        if (pData) {
            await supabase.from('products').update({ stock: pData.stock - item.quantity }).eq('id', item.product_id);
        }
    }

    return { 
      transaction: {
        ...trxData,
        items: transactionData.items // attach items to prevent receipt print crash
      } 
    };
  }

  async syncOfflineTransactions() {
    const offlineTxs = await indexedDBService.getAllTransactions();
    if (offlineTxs.length === 0) return;

    console.log(`Found ${offlineTxs.length} offline transactions. Syncing to Supabase...`);
    for (const record of offlineTxs) {
      try {
        await this.uploadTransactionDirect(record.data);
        await indexedDBService.deleteTransaction(record.temp_id);
      } catch (err) {
        console.error('Failed to sync offline transaction', record.temp_id, err);
        break;
      }
    }
  }

  async updateTransactionStatus(id, status) {
    const { data, error } = await supabase
      .from('transactions')
      .update({ status })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error("Error updating transaction status:", error);
      throw error;
    }
    return data;
  }
}

export default new TransactionService();
