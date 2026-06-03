import { supabase } from './supabaseClient';
import authService from './authService';

const customerService = {
  // Get all customers for the current tenant
  getCustomers: async () => {
    try {
      const user = authService.getCurrentUser();
      if (!user) throw new Error('No session');

      const tenantId = user.tenant_id || user.user_metadata?.tenant_id;
      if (!tenantId) throw new Error('No tenant ID');

      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching customers:', error);
      throw error;
    }
  },

  // Get active customers
  getActiveCustomers: async () => {
    try {
      const user = authService.getCurrentUser();
      if (!user) throw new Error('No session');

      const tenantId = user.tenant_id || user.user_metadata?.tenant_id;
      if (!tenantId) throw new Error('No tenant ID');

      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching active customers:', error);
      throw error;
    }
  },

  // Add a new customer
  addCustomer: async (customerData) => {
    try {
      const user = authService.getCurrentUser();
      if (!user) throw new Error('No session');

      const tenantId = user.tenant_id || user.user_metadata?.tenant_id;
      if (!tenantId) throw new Error('No tenant ID');

      const payload = { ...customerData, tenant_id: tenantId };
      if (payload.birth_date === '') payload.birth_date = null;

      const { data, error } = await supabase
        .from('customers')
        .insert([payload])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error adding customer:', error);
      throw error;
    }
  },

  // Update a customer
  updateCustomer: async (id, customerData) => {
    try {
      const payload = { ...customerData };
      if (payload.birth_date === '') payload.birth_date = null;

      const { data, error } = await supabase
        .from('customers')
        .update(payload)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error updating customer:', error);
      throw error;
    }
  },

  // Delete a customer
  deleteCustomer: async (id) => {
    try {
      const { error } = await supabase
        .from('customers')
        .delete()
        .eq('id', id);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error deleting customer:', error);
      throw error;
    }
  }
};

export default customerService;
