import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Sparkles, ArrowRight, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { api } from '../../utils/api';
import { Group } from '../../types';

import { NeverBounceEmailTester } from '../../components/ui/NeverBounceEmailTester';

export const RegisterPage: React.FC = () => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'USER' | 'MANAGER'>('USER');
  const [groupId, setGroupId] = useState('');
  const [groups, setGroups] = useState<Group[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    // Fetch public active groups list without requiring authentication
    api.get('/groups/public')
      .then((res: any) => setGroups(res.data || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);

    try {
      const res: any = await api.post('/auth/register', {
        firstName,
        lastName,
        email,
        password,
        phone,
        role,
        groupId: groupId || undefined,
      });

      setSubmittedMessage(res.message || 'Registration request submitted successfully!');
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please check your information.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-brand-600/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-[300px] h-[300px] bg-cyan-600/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-lg w-full relative z-10 my-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-brand-600 via-indigo-500 to-cyan-400 p-0.5 shadow-xl shadow-brand-500/30 mb-4">
            <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
              <Sparkles className="w-7 h-7 text-brand-400" />
            </div>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white">
            NEXORA <span className="text-brand-400 font-light">PORTAL</span>
          </h1>
          <p className="text-sm text-slate-400 mt-2">
            Member Registration & Approval Gateway
          </p>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-8 shadow-2xl backdrop-blur-xl">
          {submittedMessage ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto mb-2 border border-emerald-500/20">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h2 className="text-xl font-extrabold text-white">Registration Request Submitted!</h2>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 leading-relaxed text-left space-y-2">
                <p className="font-semibold text-emerald-400 flex items-center">
                  <ShieldCheck className="w-4 h-4 mr-1.5" /> Sent for Higher Management Approval
                </p>
                <p>
                  Your account request has been successfully queued for approval by <strong>higher members (Admin / Manager)</strong>.
                </p>
                <p className="text-slate-400 text-[11px]">
                  Once approved, you will be able to log in with your credentials.
                </p>
              </div>

              <div className="pt-4">
                <Button className="w-full" onClick={() => navigate('/login')}>
                  Return to Sign In Page
                </Button>
              </div>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-start space-x-3">
                  <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="First Name"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="John"
                  />
                  <Input
                    label="Last Name"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Doe"
                  />
                </div>

                <NeverBounceEmailTester
                  label="Email Address"
                  required
                  value={email}
                  onChange={(val) => setEmail(val)}
                  placeholder="name@company.com"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Phone Number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                  />

                  <Select
                    label="Requested Role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as any)}
                  >
                    <option value="USER">User (Standard Member)</option>
                    <option value="MANAGER">Manager (Group Operations)</option>
                  </Select>
                </div>

                {groups.length > 0 && (
                  <Select
                    label="Assign to Group (Optional)"
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value)}
                  >
                    <option value="">No Group Assignment</option>
                    {groups.map((g) => (
                      <option key={g._id} value={g._id}>
                        {g.name} ({g.code})
                      </option>
                    ))}
                  </Select>
                )}

                <div>
                  <Input
                    label="Password (min. 8 characters)"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                  />
                </div>

                <div className="pt-2">
                  <Button type="submit" loading={loading} className="w-full py-3" icon={ArrowRight}>
                    Submit Approval Request
                  </Button>
                </div>
              </form>

              <div className="mt-6 pt-4 border-t border-slate-800 text-center text-xs">
                <span className="text-slate-400">Already registered? </span>
                <Link to="/login" className="text-brand-400 font-bold hover:underline">
                  Sign In Here
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
