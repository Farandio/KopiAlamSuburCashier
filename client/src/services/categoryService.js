import { supabase } from './supabaseClient';
import authService from './authService';

class CategoryService {
  async getCategories() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return [];

    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('tenant_id', user.tenant_id);

    if (error) {
        console.error("Error fetching categories:", error);
        throw error;
    }
    return data;
  }

  async addCategory(nameOrObj) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) throw new Error("Not authorized");

    // Support both addCategory('Kopi') and addCategory({ name: 'Kopi' })
    const name = typeof nameOrObj === 'object' ? nameOrObj.name : nameOrObj;

    const { data, error } = await supabase
      .from('categories')
      .insert([{ name, tenant_id: user.tenant_id }])
      .select()
      .single();

    if (error) {
        console.error("Error adding category:", error);
        throw error;
    }
    return data;
  }

  async deleteCategory(id) {
    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', id);

    if (error) {
        console.error("Error deleting category:", error);
        throw error;
    }
    return { success: true };
  }
}

export default new CategoryService();
