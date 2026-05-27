import { supabase } from './supabaseClient';
import authService from './authService';

class TenantService {
  async getSettings() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return null;

    const { data, error } = await supabase
      .from('tenants')
      .select('*')
      .eq('id', user.tenant_id)
      .single();

    if (error) {
        console.error("Error fetching tenant settings:", error);
        throw error;
    }
    return data;
  }

  async updateSettings(settingsData) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return null;

    const { data, error } = await supabase
      .from('tenants')
      .update(settingsData)
      .eq('id', user.tenant_id)
      .select()
      .single();

    if (error) {
        console.error("Error updating tenant settings:", error);
        throw error;
    }
    return data;
  }
}

export default new TenantService();
