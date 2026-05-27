import { supabase } from './supabaseClient';
import authService from './authService';

class ProductService {
  async getProducts() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return [];

    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('tenant_id', user.tenant_id);

    if (error) {
        console.error("Error fetching products:", error);
        throw error;
    }
    return data;
  }

  async addProduct(productData) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) throw new Error("Not authorized");

    const { data, error } = await supabase
      .from('products')
      .insert([{ ...productData, tenant_id: user.tenant_id }])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateProduct(id, productData) {
    const { data, error } = await supabase
      .from('products')
      .update(productData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteProduct(id) {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  }
}

export default new ProductService();
