import { createClient } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';
import authService from './authService';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder';

// Create a secondary Supabase client for signing up users without affecting the owner's active session
const signUpClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false
  }
});

class UserService {
  async getUsers() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return [];

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('tenant_id', user.tenant_id);

    if (error) {
      console.error("Error fetching users:", error);
      throw error;
    }
    return data;
  }

  async addUser(userData) {
    const currentUser = authService.getCurrentUser();
    if (!currentUser || !currentUser.tenant_id) {
      throw new Error("Anda harus login sebagai owner untuk menambahkan karyawan.");
    }

    const { name, email, password, role } = userData;
    const cleanEmail = email ? email.trim().toLowerCase() : '';

    // 1. Sign up the user in Supabase Auth using the signUpClient
    const { data: authData, error: authError } = await signUpClient.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          name,
          role: role || 'cashier',
          tenant_id: currentUser.tenant_id
        }
      }
    });

    if (authError) {
      console.error("Auth signUp error:", authError);
      throw new Error(authError.message);
    }

    if (!authData.user) {
      throw new Error("Gagal membuat akun authentication. Pastikan email belum terdaftar.");
    }

    // 2. Check if the profile was automatically created by a DB trigger
    const { data: existingProfile, error: checkError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .maybeSingle();

    if (checkError) {
      console.warn("Error checking profile, proceeding to insert manually:", checkError);
    }

    if (!existingProfile) {
      // 3. Manually insert the profile if no trigger created it
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .insert([
          {
            id: authData.user.id,
            tenant_id: currentUser.tenant_id,
            name: name,
            role: role || 'cashier',
          }
        ])
        .select();

      if (profileError) {
        console.error("Profile insert error:", profileError);
        throw new Error("Akun auth berhasil dibuat, tetapi gagal membuat profil database: " + profileError.message);
      }
      return profileData[0];
    }

    return existingProfile;
  }

  async deleteUser(id) {
    const currentUser = authService.getCurrentUser();
    if (!currentUser || !currentUser.tenant_id) {
      throw new Error("Anda harus login sebagai owner untuk menghapus karyawan.");
    }

    // Delete the employee profile. (Supabase Schema ON DELETE CASCADE will handle auth clean up if set up, or it removes their profile dashboard access)
    const { error } = await supabase
      .from('profiles')
      .delete()
      .eq('id', id);

    if (error) {
      console.error("Error deleting profile:", error);
      throw new Error(error.message);
    }
    return { success: true };
  }

  async updateProfile(id, data) {
    const { error } = await supabase
      .from('profiles')
      .update(data)
      .eq('id', id);

    if (error) {
      console.error("Error updating profile:", error);
      throw new Error(error.message);
    }
    return { success: true };
  }

  async updatePassword(newPassword) {
    const { error } = await supabase.auth.updateUser({
      password: newPassword
    });

    if (error) {
      console.error("Error updating password:", error);
      throw new Error(error.message);
    }
    return { success: true };
  }
}

export default new UserService();
