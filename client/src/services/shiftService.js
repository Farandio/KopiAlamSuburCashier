import { supabase } from './supabaseClient';
import authService from './authService';

class ShiftService {
  async getActiveShift() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return null;

    const activeOutletId = authService.getSelectedOutlet();

    const { data, error } = await supabase
      .from('shifts')
      .select('*')
      .eq('tenant_id', user.tenant_id)
      .eq('user_id', user.id)
      .eq('status', 'open')
      .order('start_time', { ascending: false });

    if (error) {
      console.error('Failed to get active shift', error);
      return null;
    }

    // Return the latest open shift if exists
    return data && data.length > 0 ? data[0] : null;
  }

  async startShift(startingCash) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) throw new Error("Not authorized");

    const activeOutletId = authService.getSelectedOutlet();

    const { data, error } = await supabase
      .from('shifts')
      .insert([{
        tenant_id: user.tenant_id,
        user_id: user.id,
        outlet_id: activeOutletId,
        starting_cash: parseFloat(startingCash) || 0,
        expected_cash: parseFloat(startingCash) || 0,
        status: 'open'
      }])
      .select()
      .single();

    if (error) {
      console.error('Failed to start shift', error);
      throw error;
    }

    return data;
  }

  async closeShift(shiftId, actualCash) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) throw new Error("Not authorized");

    // Fetch transactions in this shift to get exact cash payments
    // First, let's get the shift data to know when it started
    const { data: shift, error: fetchErr } = await supabase
      .from('shifts')
      .select('*')
      .eq('id', shiftId)
      .single();

    if (fetchErr || !shift) throw new Error("Shift not found");

    // Query cash transactions created after shift start_time
    const { data: txs, error: txsErr } = await supabase
      .from('transactions')
      .select('total_amount, payment_method')
      .eq('tenant_id', user.tenant_id)
      .eq('user_id', user.id)
      .eq('payment_method', 'cash')
      .gte('created_at', shift.start_time);

    if (txsErr) throw txsErr;

    const totalCashSales = txs.reduce((sum, tx) => sum + tx.total_amount, 0);
    const expectedCash = shift.starting_cash + totalCashSales;
    const actual = parseFloat(actualCash) || 0;
    const difference = actual - expectedCash;

    const { data: closedShift, error: closeErr } = await supabase
      .from('shifts')
      .update({
        end_time: new Date().toISOString(),
        expected_cash: expectedCash,
        actual_cash: actual,
        difference: difference,
        status: 'closed'
      })
      .eq('id', shiftId)
      .select()
      .single();

    if (closeErr) throw closeErr;
    return closedShift;
  }

  async getExpectedCash(shiftId) {
    const { data: shift, error: fetchErr } = await supabase
      .from('shifts')
      .select('*')
      .eq('id', shiftId)
      .single();

    if (fetchErr || !shift) return 0;

    const { data: txs, error: txsErr } = await supabase
      .from('transactions')
      .select('total_amount')
      .eq('tenant_id', shift.tenant_id)
      .eq('user_id', shift.user_id)
      .eq('payment_method', 'cash')
      .gte('created_at', shift.start_time);

    if (txsErr) return shift.starting_cash;

    const totalCashSales = txs.reduce((sum, tx) => sum + tx.total_amount, 0);
    return shift.starting_cash + totalCashSales;
  }

  // Update expected cash on new transactions (if needed, or calculated dynamically)
  async updateExpectedCash(shiftId, cashAmount) {
    const { data: shift } = await supabase.from('shifts').select('expected_cash').eq('id', shiftId).single();
    if (shift) {
      await supabase
        .from('shifts')
        .update({ expected_cash: shift.expected_cash + cashAmount })
        .eq('id', shiftId);
    }
  }
}

export default new ShiftService();
