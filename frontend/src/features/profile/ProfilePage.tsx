import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/ui/Card';
import { User, Shield, Mail, Phone, Calendar } from 'lucide-react';
import { formatDate } from '../../utils/formatters';

export const ProfilePage: React.FC = () => {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">User Profile</h1>
        <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
          Account credentials, role permissions, and active group memberships.
        </p>
      </div>

      <Card>
        <div className="flex items-center space-x-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-600 to-cyan-500 flex items-center justify-center text-white text-2xl font-black shadow-lg">
            {user.firstName[0]}
            {user.lastName[0]}
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {user.firstName} {user.lastName}
            </h2>
            <div className="flex items-center space-x-2 mt-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-500/10 text-brand-400 border border-brand-500/20 uppercase">
                Role: {user.role}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                {user.status}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-6 space-y-4 text-xs">
          <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500 flex items-center"><Mail className="w-4 h-4 mr-2" /> Email Address</span>
            <span className="font-semibold font-mono text-slate-900 dark:text-white">{user.email}</span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500 flex items-center"><Phone className="w-4 h-4 mr-2" /> Phone Number</span>
            <span className="font-semibold font-mono text-slate-900 dark:text-white">{user.phone || 'N/A'}</span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500 flex items-center"><Calendar className="w-4 h-4 mr-2" /> Last Authenticated</span>
            <span className="font-semibold text-slate-900 dark:text-white">{formatDate(user.lastLoginAt)}</span>
          </div>
        </div>
      </Card>
    </div>
  );
};
