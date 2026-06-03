import React, { useState } from 'react';
import { ArrowLeft, User, Mail, Phone, Lock, Eye, EyeOff, LogOut, CheckCircle } from 'lucide-react';
import authService from '../services/authService';
import userService from '../services/userService';

const AccountPage = ({ setView }) => {
  const user = authService.getCurrentUser() || {};
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: user.name || '',
    email: user.email || '',
    whatsapp: user.whatsapp || '',
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (formData.newPassword) {
        if (formData.newPassword !== formData.confirmPassword) {
          throw new Error('Konfirmasi password baru tidak cocok.');
        }
        if (!formData.oldPassword) {
          throw new Error('Masukkan password lama untuk mengubah password.');
        }
        await userService.updatePassword(formData.newPassword);
      }

      // Update Profile Details
      const updatedProfile = {
        name: formData.name,
        whatsapp: formData.whatsapp
      };
      
      await userService.updateProfile(user.id, updatedProfile);

      // We should also update local storage user
      const updatedUser = { ...user, name: formData.name, whatsapp: formData.whatsapp };
      localStorage.setItem('user', JSON.stringify(updatedUser));

      setSuccess('Profil berhasil diperbarui!');
      
      // Clear password fields
      setFormData(prev => ({
        ...prev,
        oldPassword: '',
        newPassword: '',
        confirmPassword: ''
      }));

    } catch (err) {
      setError(err.message || 'Terjadi kesalahan saat menyimpan profil.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    authService.logout();
    window.location.reload();
  };

  return (
    <div className="max-w-2xl mx-auto pb-20">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <button 
          onClick={() => setView('cashier')}
          className="w-10 h-10 bg-theme-surface-soft border border-theme-border-strong rounded-xl flex items-center justify-center hover:bg-theme-surface-strong transition-all"
        >
          <ArrowLeft size={20} className="text-theme-secondary" />
        </button>
        <h1 className="text-2xl font-bold text-theme-text">Profil Akun</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* Informasi Pribadi Card */}
        <div className="bg-theme-surface-soft border border-theme-border-strong rounded-3xl p-6">
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-theme-text">
            <User size={18} className="text-primary" />
            Informasi Pribadi
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-2 text-theme-secondary">Nama</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <User size={18} className="text-theme-muted" />
                </div>
                <input 
                  type="text" 
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full bg-theme-surface-strong border border-theme-border-strong rounded-2xl py-3 pl-11 pr-4 focus:outline-none focus:border-primary transition-all text-theme-text"
                  placeholder="Nama Lengkap"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2 text-theme-secondary">Email</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail size={18} className="text-theme-muted" />
                </div>
                <input 
                  type="email" 
                  name="email"
                  value={formData.email}
                  disabled
                  className="w-full bg-theme-surface-strong border border-theme-border-strong rounded-2xl py-3 pl-11 pr-4 focus:outline-none opacity-60 cursor-not-allowed text-theme-text"
                  placeholder="Email Anda"
                />
              </div>
              <p className="text-xs text-theme-muted mt-1">Email tidak dapat diubah.</p>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2 text-theme-secondary">WhatsApp</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Phone size={18} className="text-theme-muted" />
                </div>
                <input 
                  type="tel" 
                  name="whatsapp"
                  value={formData.whatsapp}
                  onChange={handleChange}
                  className="w-full bg-theme-surface-strong border border-theme-border-strong rounded-2xl py-3 pl-11 pr-4 focus:outline-none focus:border-primary transition-all text-theme-text"
                  placeholder="Contoh: 081234567890"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Keamanan Card */}
        <div className="bg-theme-surface-soft border border-theme-border-strong rounded-3xl p-6">
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-theme-text">
            <Lock size={18} className="text-red-400" />
            Keamanan
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-2 text-theme-secondary">Password Lama</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock size={18} className="text-theme-muted" />
                </div>
                <input 
                  type={showOldPassword ? "text" : "password"}
                  name="oldPassword"
                  value={formData.oldPassword}
                  onChange={handleChange}
                  className="w-full bg-theme-surface-strong border border-theme-border-strong rounded-2xl py-3 pl-11 pr-12 focus:outline-none focus:border-primary transition-all text-theme-text"
                  placeholder="Masukkan password lama"
                />
                <button 
                  type="button"
                  onClick={() => setShowOldPassword(!showOldPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-theme-muted hover:text-white"
                >
                  {showOldPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2 text-theme-secondary">Password Baru</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock size={18} className="text-theme-muted" />
                </div>
                <input 
                  type={showNewPassword ? "text" : "password"}
                  name="newPassword"
                  value={formData.newPassword}
                  onChange={handleChange}
                  className="w-full bg-theme-surface-strong border border-theme-border-strong rounded-2xl py-3 pl-11 pr-12 focus:outline-none focus:border-primary transition-all text-theme-text"
                  placeholder="Masukkan password baru"
                />
                <button 
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-theme-muted hover:text-white"
                >
                  {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2 text-theme-secondary">Konfirmasi Password Baru</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock size={18} className="text-theme-muted" />
                </div>
                <input 
                  type={showConfirmPassword ? "text" : "password"}
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="w-full bg-theme-surface-strong border border-theme-border-strong rounded-2xl py-3 pl-11 pr-12 focus:outline-none focus:border-primary transition-all text-theme-text"
                  placeholder="Ulangi password baru"
                />
                <button 
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-theme-muted hover:text-white"
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <p className="text-xs text-theme-muted mt-2">
                Kosongkan semua field password jika tidak ingin mengubah password.
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-sm text-center">
            {error}
          </div>
        )}

        {success && (
          <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-2xl text-green-400 text-sm text-center flex items-center justify-center gap-2">
            <CheckCircle size={18} />
            {success}
          </div>
        )}

        <button 
          type="submit"
          disabled={loading}
          className="w-full bg-primary hover:bg-primary-hover text-white py-4 rounded-2xl font-bold transition-all disabled:opacity-50"
          style={{ backgroundColor: 'var(--primary)' }}
        >
          {loading ? 'Menyimpan...' : 'Simpan'}
        </button>

        <button 
          type="button"
          onClick={handleLogout}
          className="w-full bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 py-4 rounded-2xl font-bold transition-all flex items-center justify-center gap-2"
        >
          <LogOut size={20} />
          Keluar dari Akun
        </button>

      </form>
    </div>
  );
};

export default AccountPage;
