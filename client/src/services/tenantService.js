import { supabase } from './supabaseClient';
import authService from './authService';

class TenantService {
  async _ensureSession() {
    // Refresh session to ensure auth token is valid
    const { data } = await supabase.auth.getSession();
    return data?.session;
  }

  async getSettings() {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return null;

    await this._ensureSession();

    const { data, error } = await supabase
      .from('tenants')
      .select('*')
      .eq('id', user.tenant_id)
      .maybeSingle();

    if (error) {
        console.error("Error fetching tenant settings:", error);
        return null;
    }
    return data;
  }

  async updateSettings(settingsData) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) return null;

    await this._ensureSession();

    const { data, error } = await supabase
      .from('tenants')
      .update(settingsData)
      .eq('id', user.tenant_id)
      .select()
      .maybeSingle();

    if (error) {
        console.error("Error updating tenant settings:", error);
        throw error;
    }
    return data;
  }

  async uploadQrisImage(file) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) throw new Error('Not authenticated');

    const fileExt = file.name.split('.').pop();
    const filePath = `${user.tenant_id}/qris_${Date.now()}.${fileExt}`;

    // Upload file to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('qris-images')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      throw uploadError;
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('qris-images')
      .getPublicUrl(filePath);

    const publicUrl = urlData.publicUrl;

    // Save URL to tenant settings
    await this.updateSettings({ qris_image_url: publicUrl });

    return publicUrl;
  }

  async deleteQrisImage(currentUrl) {
    const user = authService.getCurrentUser();
    if (!user || !user.tenant_id) throw new Error('Not authenticated');

    if (currentUrl) {
      // Extract file path from URL
      const urlParts = currentUrl.split('/qris-images/');
      if (urlParts.length > 1) {
        const filePath = decodeURIComponent(urlParts[1]);
        await supabase.storage
          .from('qris-images')
          .remove([filePath]);
      }
    }

    // Clear URL from tenant settings
    await this.updateSettings({ qris_image_url: null });
  }

  async uploadLogo(file) {
    // Convert image to compressed base64 data URL (no Storage needed)
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          // Resize to max 200px height for receipt logo
          const img = new window.Image();
          img.onload = async () => {
            const canvas = document.createElement('canvas');
            const maxH = 200;
            const scale = Math.min(1, maxH / img.height);
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/png', 0.8);
            await this.updateSettings({ logo_url: dataUrl });
            resolve(dataUrl);
          };
          img.onerror = () => reject(new Error('Gagal memuat gambar'));
          img.src = e.target.result;
        } catch (err) { reject(err); }
      };
      reader.onerror = () => reject(new Error('Gagal membaca file'));
      reader.readAsDataURL(file);
    });
  }

  async deleteLogo() {
    await this.updateSettings({ logo_url: null });
  }
}

export default new TenantService();
