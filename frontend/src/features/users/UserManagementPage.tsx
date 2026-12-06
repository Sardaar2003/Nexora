import React, { useEffect, useState } from 'react';
import { UserPlus, UserCheck, UserX, CheckCircle, Trash2, Search, AlertTriangle, Clock, ShieldCheck } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { User, UserRole, UserStatus } from '../../types';
import { formatDate } from '../../utils/formatters';
import { api } from '../../utils/api';
import { NeverBounceEmailTester } from '../../components/ui/NeverBounceEmailTester';
import { NeverBounceCreditsWidget } from '../../components/ui/NeverBounceCreditsWidget';
import { useLoading } from '../../context/LoadingContext';

export const UserManagementPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const { showLoading, hideLoading } = useLoading();

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUser, setNewUser] = useState({ firstName: '', lastName: '', email: '', password: '', role: 'USER' as UserRole });

  // Custom Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    subtitle: string;
    actionText: string;
    variant: 'danger' | 'warning' | 'primary';
    onConfirm: () => Promise<void> | void;
  }>({
    isOpen: false,
    title: '',
    subtitle: '',
    actionText: 'Confirm',
    variant: 'primary',
    onConfirm: () => {},
  });

  useEffect(() => {
    fetchUsers();
  }, [search]);

  const fetchUsers = async (isManual = false) => {
    setLoading(true);
    showLoading(isManual ? 'Refreshing user directory & pending approvals...' : 'Loading user directory & access control...');
    try {
      const res: any = await api.get(`/users?search=${encodeURIComponent(search)}&limit=100`);
      setUsers(res.data?.users || []);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
      hideLoading();
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    showLoading(`Creating new user account for ${newUser.firstName} ${newUser.lastName}...`);
    try {
      await api.post('/users', newUser);
      setShowCreateModal(false);
      setNewUser({ firstName: '', lastName: '', email: '', password: '', role: 'USER' });
      fetchUsers();
    } catch (err: any) {
      setActionError(err.message || 'Failed to create user');
    } finally {
      hideLoading();
    }
  };

  const handleApproveUser = async (user: User) => {
    setConfirmModal({
      isOpen: true,
      title: 'Approve Member Registration',
      subtitle: `Are you sure you want to approve ${user.firstName} ${user.lastName} (${user.email})? They will be granted immediate sign-in access.`,
      actionText: 'Approve Account',
      variant: 'primary',
      onConfirm: async () => {
        try {
          await api.patch(`/users/${user.id || user._id}/status`, { status: 'ACTIVE' });
          setConfirmModal((p) => ({ ...p, isOpen: false }));
          fetchUsers();
        } catch (err: any) {
          setActionError(err.message);
        }
      },
    });
  };

  const handleDeclineUser = async (user: User) => {
    setConfirmModal({
      isOpen: true,
      title: 'Decline Registration Request',
      subtitle: `Are you sure you want to decline the account registration request for ${user.firstName} ${user.lastName} (${user.email})?`,
      actionText: 'Decline Request',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await api.patch(`/users/${user.id || user._id}/status`, { status: 'DISABLED' });
          setConfirmModal((p) => ({ ...p, isOpen: false }));
          fetchUsers();
        } catch (err: any) {
          setActionError(err.message);
        }
      },
    });
  };

  const handleToggleStatus = async (user: User) => {
    const nextStatus: UserStatus = user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    const isDisabling = nextStatus === 'DISABLED';

    setConfirmModal({
      isOpen: true,
      title: isDisabling ? 'Disable User Account' : 'Re-enable User Account',
      subtitle: isDisabling
        ? `Are you sure you want to change ${user.firstName} ${user.lastName}'s status to DISABLED? The user will be immediately logged out and blocked from signing in.`
        : `Are you sure you want to re-enable ${user.firstName} ${user.lastName}'s account? The user will be able to log in again.`,
      actionText: isDisabling ? 'Disable Account' : 'Re-enable Account',
      variant: isDisabling ? 'warning' : 'primary',
      onConfirm: async () => {
        try {
          await api.patch(`/users/${user.id || user._id}/status`, { status: nextStatus });
          setConfirmModal((p) => ({ ...p, isOpen: false }));
          fetchUsers();
        } catch (err: any) {
          setActionError(err.message);
        }
      },
    });
  };

  const handleChangeRole = async (user: User, newRole: UserRole) => {
    try {
      await api.patch(`/users/${user.id || user._id}/role`, { role: newRole });
      fetchUsers();
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleDeleteUser = async (user: User) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete User Account Permanently',
      subtitle: `Are you sure you want to permanently delete ${user.firstName} ${user.lastName} (${user.email}) from the database? This action will remove the record from MongoDB immediately.`,
      actionText: 'Delete User Account Permanently',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await api.delete(`/users/${user.id || user._id}`);
          setConfirmModal((p) => ({ ...p, isOpen: false }));
          fetchUsers();
        } catch (err: any) {
          setActionError(err.message);
        }
      },
    });
  };

  const pendingUsers = users.filter((u) => u.status === 'PENDING_APPROVAL');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">User Management & Approvals</h1>
          <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
            Review pending registration requests, assign system roles, and manage user statuses.
          </p>
        </div>
        <Button icon={UserPlus} onClick={() => setShowCreateModal(true)}>
          Create New User
        </Button>
      </div>

      {/* Admin NeverBounce API Credits Info Card */}
      <NeverBounceCreditsWidget />

      {actionError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center justify-between">
          <span>{actionError}</span>
          <button onClick={() => setActionError(null)} className="font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Pending Approval Requests Section */}
      {pendingUsers.length > 0 && (
        <Card className="border-2 border-amber-500/40 bg-amber-500/5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <Clock className="w-5 h-5 text-amber-500 animate-pulse" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Pending Registration Approvals ({pendingUsers.length})
              </h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400">
              Requires Higher Member Approval
            </span>
          </div>

          <div className="space-y-3">
            {pendingUsers.map((u) => (
              <div
                key={u.id || u._id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm gap-4"
              >
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {u.firstName} {u.lastName}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400">
                      Requested Role: {u.role}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center space-x-3">
                    <span>Email: <strong className="text-slate-700 dark:text-slate-200">{u.email}</strong></span>
                    {u.phone && <span>Phone: {u.phone}</span>}
                    <span>Requested: {formatDate(u.createdAt)}</span>
                  </div>
                </div>

                <div className="flex items-center space-x-2 self-end sm:self-center">
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                    icon={ShieldCheck}
                    onClick={() => handleApproveUser(u)}
                  >
                    Approve Account
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                    icon={UserX}
                    onClick={() => handleDeclineUser(u)}
                  >
                    Decline Request
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Main Users Table */}
      <Card>
        <div className="mb-4">
          <Input
            icon={Search}
            placeholder="Search users by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider">
              <tr>
                <th className="p-3.5">User Name</th>
                <th className="p-3.5">Email</th>
                <th className="p-3.5">System Role</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Last Login</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-500 animate-pulse">Loading users...</td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-500">No users found.</td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id || u._id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                    <td className="p-3.5 font-bold text-slate-900 dark:text-white">{u.firstName} {u.lastName}</td>
                    <td className="p-3.5 font-mono text-slate-500">{u.email}</td>
                    <td className="p-3.5">
                      <CustomSelect
                        size="sm"
                        value={u.role}
                        onChange={(val) => handleChangeRole(u, val as UserRole)}
                        options={[
                          { label: 'ADMIN', value: 'ADMIN' },
                          { label: 'MANAGER', value: 'MANAGER' },
                          { label: 'USER', value: 'USER' },
                        ]}
                        className="font-bold text-brand-600 dark:text-brand-400"
                      />
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        u.status === 'ACTIVE'
                          ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20'
                          : u.status === 'PENDING_APPROVAL'
                          ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/20'
                          : 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/20'
                      }`}>
                        {u.status === 'PENDING_APPROVAL' ? '⏳ PENDING APPROVAL' : u.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-slate-400 text-[11px]">{formatDate(u.lastLoginAt)}</td>
                    <td className="p-3.5 text-right space-x-1">
                      {u.status === 'PENDING_APPROVAL' ? (
                        <>
                          <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold" onClick={() => handleApproveUser(u)}>
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" className="text-rose-600 border-rose-300" onClick={() => handleDeclineUser(u)}>
                            Decline
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleToggleStatus(u)}
                            title={u.status === 'ACTIVE' ? 'Disable Account' : 'Enable Account'}
                          >
                            {u.status === 'ACTIVE' ? <UserX className="w-3.5 h-3.5 text-amber-500" /> : <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteUser(u)}
                            title="Soft Delete User"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create User Modal */}
      <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create New System User">
        <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="First Name"
              required
              value={newUser.firstName}
              onChange={(e) => setNewUser(p => ({ ...p, firstName: e.target.value }))}
            />
            <Input
              label="Last Name"
              required
              value={newUser.lastName}
              onChange={(e) => setNewUser(p => ({ ...p, lastName: e.target.value }))}
            />
          </div>

          <NeverBounceEmailTester
            label="Email Address"
            required
            value={newUser.email}
            onChange={(val) => setNewUser((p) => ({ ...p, email: val }))}
          />

          <Input
            label="Initial Password"
            type="password"
            required
            value={newUser.password}
            onChange={(e) => setNewUser(p => ({ ...p, password: e.target.value }))}
          />

          <Select
            label="System Role"
            value={newUser.role}
            onChange={(e) => setNewUser(p => ({ ...p, role: e.target.value as UserRole }))}
          >
            <option value="USER">USER (Personal Scope)</option>
            <option value="MANAGER">MANAGER (Group Scope)</option>
            <option value="ADMIN">ADMIN (Global Access)</option>
          </Select>

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setShowCreateModal(false)}>Cancel</Button>
            <Button type="submit">Create User</Button>
          </div>
        </form>
      </Modal>

      {/* Custom Theme-Aware Verification Confirmation Modal */}
      <Modal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((p) => ({ ...p, isOpen: false }))}
        title={confirmModal.title}
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {confirmModal.subtitle}
          </p>

          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmModal((p) => ({ ...p, isOpen: false }))}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={confirmModal.variant === 'danger' ? 'danger' : 'primary'}
              className={
                confirmModal.variant === 'warning'
                  ? 'bg-amber-600 hover:bg-amber-700 text-white font-bold'
                  : ''
              }
              onClick={async () => {
                await confirmModal.onConfirm();
              }}
            >
              {confirmModal.actionText}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
