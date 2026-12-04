import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Sparkles, ArrowRight, Lock, Mail, AlertCircle, Info, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { Nexora3DScene } from './Nexora3DScene';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpiredMsg, setSessionExpiredMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const expiredMsg = sessionStorage.getItem('nexora_session_expired');
    if (expiredMsg) {
      setSessionExpiredMsg(expiredMsg);
      sessionStorage.removeItem('nexora_session_expired');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSessionExpiredMsg(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#040712] text-slate-100 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Real Three.js WebGL 3D Order Network Globe */}
      <Nexora3DScene />

      {/* Subtle Vignette for Crisp Readability */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[1] pointer-events-none bg-[radial-gradient(circle_at_center,rgba(4,7,18,0.12)_0%,rgba(4,7,18,0.68)_100%)]"
      />

      {/* Centered Static Minimal Login Card (Zero 3D Tilt — Crisp Typing) */}
      <div className="w-full max-w-[390px] relative z-10 pointer-events-auto">
        <div className="bg-slate-950/75 border border-slate-800/90 rounded-2xl p-8 shadow-[0_24px_70px_-12px_rgba(0,0,0,0.85)] backdrop-blur-xl">
          <div className="text-center mb-7">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 via-indigo-500 to-cyan-400 p-[1.5px] shadow-lg shadow-brand-500/25 mb-3.5">
              <div className="w-full h-full bg-slate-950 rounded-[14.5px] flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-brand-400" />
              </div>
            </div>
            <h1 className="text-2xl font-black tracking-wider text-white">
              NEXORA <span className="text-brand-400 font-light">PORTAL</span>
            </h1>
          </div>

          {sessionExpiredMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs flex items-start space-x-2.5">
              <Info className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
              <span>{sessionExpiredMsg}</span>
            </div>
          )}

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start space-x-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="nexora-login-email"
                className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="nexora-login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@nexora.com"
                  autoComplete="email"
                  required
                  className="w-full bg-slate-900/90 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="nexora-login-password"
                className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="nexora-login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="current-password"
                  required
                  className="w-full bg-slate-900/90 border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 p-1 rounded transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-1">
              <Button type="submit" loading={loading} className="w-full py-2.5" icon={ArrowRight}>
                Sign In
              </Button>
            </div>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-800/80 text-center text-xs">
            <span className="text-slate-400">Don&apos;t have an account? </span>
            <Link to="/register" className="text-brand-400 hover:text-cyan-300 font-semibold transition-colors">
              Register
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
