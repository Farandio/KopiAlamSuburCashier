import { supabase } from './supabaseClient';
import authService from './authService';

class OutletService {
  async getOutlets() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return [];

    const { data, error } = await supabase
      .from('outlets')
      .select('*')
      .eq('tenant_id', user.tenant_id)
      .order('is_main', { ascending: false });

    if (error) {
        console.warn("Outlets table might not exist in Supabase yet. Assuming no outlets.", error);
        return [];
    }
    return data;
  }

  async addOutlet(outletData) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) throw new Error("Not authorized");

    const { data, error } = await supabase
      .from('outlets')
      .insert([{ ...outletData, tenant_id: user.tenant_id, is_main: 0 }])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateOutlet(id, outletData) {
    const { data, error } = await supabase
      .from('outlets')
      .update(outletData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteOutlet(id) {
    const { error } = await supabase
      .from('outlets')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  }
}

export default new OutletService();
