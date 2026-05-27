import { supabase } from './supabaseClient';
import authService from './authService';

const expenseService = {
  async getExpenses(startDate = null, endDate = null) {
    try {
      const user = authService.getCurrentUser();
      if (!user || !user.tenant_id) throw new Error("User not authenticated");

      let query = supabase
        .from('expenses')
        .select('*')
        .eq('tenant_id', user.tenant_id)
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (startDate) {
        query = query.gte('expense_date', startDate);
      }
      if (endDate) {
        query = query.lte('expense_date', endDate);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    } catch (err) {
      console.error("Error fetching expenses:", err);
      throw err;
    }
  },

  async addExpense(expenseData) {
    try {
      const user = authService.getCurrentUser();
      if (!user || !user.tenant_id) throw new Error("User not authenticated");

      const { data, error } = await supabase
        .from('expenses')
        .insert([{
            tenant_id: user.tenant_id,
            amount: parseFloat(expenseData.amount),
            category: expenseData.category,
            description: expenseData.description || null,
            expense_date: expenseData.expense_date || new Date().toISOString().split('T')[0]
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error("Error adding expense:", err);
      throw err;
    }
  },

  async deleteExpense(id) {
    try {
      const user = authService.getCurrentUser();
      if (!user || !user.tenant_id) throw new Error("User not authenticated");

      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', id)
        .eq('tenant_id', user.tenant_id);

      if (error) throw error;
      return true;
    } catch (err) {
      console.error("Error deleting expense:", err);
      throw err;
    }
  }
};

export default expenseService;
