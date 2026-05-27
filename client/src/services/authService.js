import { supabase } from './supabaseClient';

class AuthService {
  async login(email, password) {
    const cleanEmail = email ? email.trim().toLowerCase() : '';
    // 1. Authenticate with Supabase
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (authError) {
      throw new Error(authError.message);
    }

    // 2. Fetch Profile to get role and tenant_id
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('*, tenants(*)')
      .eq('id', authData.user.id)
      .single();

    if (profileError) {
        console.error("Profile fetch error", profileError);
    }

    const userData = {
        ...authData.user,
        ...profileData, // Menggabungkan data profil (role, tenant_id) ke object user
        token: authData.session.access_token
    };

    localStorage.setItem('token', authData.session.access_token);
    localStorage.setItem('user', JSON.stringify(userData));
    
    // Set default outlet on login if applicable
    if (userData.outlet_id) {
      localStorage.setItem('activeOutletId', userData.outlet_id);
    }

    return { token: authData.session.access_token, user: userData };
  }

  async logout() {
    await supabase.auth.signOut();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('activeOutletId');
  }

  getCurrentUser() {
    return JSON.parse(localStorage.getItem('user'));
  }

  getToken() {
    return localStorage.getItem('token');
  }

  setSelectedOutlet(id) {
    localStorage.setItem('activeOutletId', id);
  }

  getSelectedOutlet() {
    return localStorage.getItem('activeOutletId');
  }

  // Helper function untuk mengambil header (jika masih ada API yang butuh)
  getAuthHeader() {
    const token = this.getToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const outletId = this.getSelectedOutlet();
    if (outletId) {
      headers['X-Outlet-Id'] = outletId;
    }
    return headers;
  }
}

export default new AuthService();
