import { supabase } from './supabaseClient';
import authService from './authService';

class DiscountService {
  async getDiscounts() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return [];

    const { data, error } = await supabase
      .from('discounts')
      .select('*')
      .eq('tenant_id', user.tenant_id)
      .order('created_at', { ascending: false });

    if (error) { console.error("Error fetching discounts:", error); return []; }
    return data || [];
  }

  async getActiveDiscounts() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return [];

    const { data, error } = await supabase
      .from('discounts')
      .select('*')
      .eq('tenant_id', user.tenant_id)
      .eq('is_active', true)
      .order('name');

    if (error) { console.error("Error fetching active discounts:", error); return []; }
    return data || [];
  }

  async addDiscount({ name, type, value, is_active = true }) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) throw new Error("Not authorized");

    const { data, error } = await supabase
      .from('discounts')
      .insert([{ name, type, value, is_active, tenant_id: user.tenant_id }])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateDiscount(id, updates) {
    const { data, error } = await supabase
      .from('discounts')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteDiscount(id) {
    const { error } = await supabase
      .from('discounts')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  }
}

export default new DiscountService();
