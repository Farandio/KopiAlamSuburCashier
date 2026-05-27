import React, { useState } from 'react';
import authService from '../services/authService';
import { Coffee, Lock, Mail, Loader2 } from 'lucide-react';
import logoImg from '../assets/ALAM SUBUR.jpeg';

const LoginPage = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const data = await authService.login(email, password);
      onLoginSuccess(data.user);
    } catch (err) {
      setError('Email atau password salah. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark p-4 overflow-hidden relative">
      {/* Background glow effects */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-primary/20 blur-[120px] rounded-full opacity-50"></div>
        <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-accent/10 blur-[120px] rounded-full opacity-30"></div>
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="glass-card p-10 relative overflow-hidden border-theme-border-strong">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 rounded-2xl overflow-hidden mb-4 shadow-lg shadow-primary/20 border border-theme-border-strong bg-theme-surface-soft flex items-center justify-center">
              <img src={logoImg} alt="Kopi Alam Subur Logo" className="w-full h-full object-cover" />
            </div>
            <h1 className="text-2xl font-bold text-white">Kopi Alam Subur</h1>
            <p className="text-theme-muted text-sm">SaaS POS Multi-Tenant</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-theme-secondary" size={18} />
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-primary transition-all"
                  placeholder="owner@cafe.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-theme-secondary" size={18} />
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-theme-surface-soft border border-theme-border-strong rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-primary transition-all"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {error && <p className="text-red-400 text-sm bg-red-400/10 p-3 rounded-lg border border-red-400/20">{error}</p>}

            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="animate-spin" /> : 'Login to Dashboard'}
            </button>
          </form>

          <p className="mt-8 text-center text-theme-secondary text-xs">
            © 2026 LID.DEVELOPER. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
