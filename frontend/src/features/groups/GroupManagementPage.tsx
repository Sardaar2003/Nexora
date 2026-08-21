import React, { useEffect, useState } from 'react';
import { FolderPlus, Users, UserCheck, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Group, User } from '../../types';
import { api } from '../../utils/api';

import { useLoading } from '../../context/LoadingContext';

export const GroupManagementPage: React.FC = () => {
  const { showLoading, hideLoading } = useLoading();
  const [groups, setGroups] = useState<Group[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newGroup, setNewGroup] = useState({ name: '', code: '', description: '' });

  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [showAssignManagerModal, setShowAssignManagerModal] = useState(false);
  const [selectedManagerId, setSelectedManagerId] = useState('');

  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState('');

  // Delete Group Modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [cascadeUsers, setCascadeUsers] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // General Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    subtitle: string;
    actionText: string;
    onConfirm: () => Promise<void> | void;
  }>({
    isOpen: false,
    title: '',
    subtitle: '',
    actionText: 'Confirm',
    onConfirm: () => {},
  });

  useEffect(() => {
    fetchData(false);
  }, []);

  const fetchData = async (isManual = false) => {
    setLoading(true);
    showLoading(isManual ? 'Refreshing organizational groups & member rosters...' : 'Loading organizational groups...');
    try {
      const [groupRes, userRes]: any = await Promise.all([
        api.get('/groups'),
        api.get('/users?limit=100'),
      ]);
      setGroups(groupRes.data || []);
      setUsers(userRes.data?.users || []);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
      hideLoading();
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    try {
      await api.post('/groups', newGroup);
      setShowCreateModal(false);
      setNewGroup({ name: '', code: '', description: '' });
      fetchData();
    } catch (err: any) {
      setActionError(err.message || 'Failed to create group');
    }
  };

  const handleAssignManager = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup) return;
    setActionError(null);
    try {
      await api.patch(`/groups/${selectedGroup._id}/manager`, { managerId: selectedManagerId });
      setShowAssignManagerModal(false);
      fetchData();
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup) return;
    setActionError(null);
    try {
      await api.post(`/groups/${selectedGroup._id}/members`, { userId: selectedMemberId });
      setShowAddMemberModal(false);
      fetchData();
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleRemoveMember = async (group: Group, userId: string, memberName: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Remove Member from Group',
      subtitle: `Are you sure you want to remove ${memberName} from ${group.name}? The user will remain active as an unassigned member.`,
      actionText: 'Remove Member',
      onConfirm: async () => {
        try {
          await api.delete(`/groups/${group._id}/members`, { data: { userId } });
          setConfirmModal((p) => ({ ...p, isOpen: false }));
          fetchData();
        } catch (err: any) {
          setActionError(err.message);
        }
      },
    });
  };

  const handleDeleteGroupFinal = async () => {
    if (!selectedGroup) return;
    setDeleteLoading(true);
    setActionError(null);
    try {
      await api.delete(`/groups/${selectedGroup._id}`, { data: { cascadeUsers } });
      setShowDeleteModal(false);
      setSelectedGroup(null);
      fetchData();
    } catch (err: any) {
      setActionError(err.message || 'Failed to delete group.');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">Group Management</h1>
          <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
            Organize operational units, assign group managers, and manage member scopes.
          </p>
        </div>
        <Button icon={FolderPlus} onClick={() => setShowCreateModal(true)}>
          Create New Group
        </Button>
      </div>

      {actionError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center justify-between">
          <span>{actionError}</span>
          <button onClick={() => setActionError(null)} className="font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {loading ? (
          <div className="h-48 bg-slate-300 dark:bg-slate-800 rounded-xl animate-pulse col-span-2" />
        ) : (
          groups.map((group) => (
            <Card key={group._id} className="space-y-4 relative">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{group.name}</h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
                      {group.code}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">{group.description}</p>
                </div>

                <div className="flex items-center space-x-2">
                  <Button
                    size="sm"
                    variant="outline"
                    icon={UserCheck}
                    onClick={() => {
                      setSelectedGroup(group);
                      setSelectedManagerId(group.managerId?._id || '');
                      setShowAssignManagerModal(true);
                    }}
                  >
                    {group.managerId ? 'Change Manager' : 'Assign Manager'}
                  </Button>

                  <button
                    onClick={() => {
                      setSelectedGroup(group);
                      setCascadeUsers(false);
                      setShowDeleteModal(true);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
                    title="Delete Group"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Manager Box */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Assigned Manager:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {group.managerId ? `${group.managerId.firstName} ${group.managerId.lastName} (${group.managerId.email})` : 'Unassigned'}
                </span>
              </div>

              {/* Members Section */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Group Members ({group.memberIds?.length || 0})
                  </h4>
                  <button
                    onClick={() => {
                      setSelectedGroup(group);
                      setShowAddMemberModal(true);
                    }}
                    className="text-xs text-brand-600 dark:text-brand-400 font-bold hover:underline flex items-center"
                  >
                    <Plus className="w-3.5 h-3.5 mr-0.5" /> Add Member
                  </button>
                </div>

                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {group.memberIds?.map((m: any) => (
                    <div key={m._id} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900/40 text-xs border border-slate-200/60 dark:border-slate-800/60">
                      <span className="font-medium">{m.firstName} {m.lastName} <span className="text-[10px] text-slate-500">({m.email})</span></span>
                      <button
                        onClick={() => handleRemoveMember(group, m._id, `${m.firstName} ${m.lastName}`)}
                        className="text-slate-400 hover:text-rose-500 p-1"
                        title="Remove Member"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Create Group Modal */}
      <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create New Group">
        <form onSubmit={handleCreateGroup} className="space-y-4 text-xs">
          <Input
            label="Group Name"
            required
            value={newGroup.name}
            onChange={(e) => setNewGroup(p => ({ ...p, name: e.target.value }))}
            placeholder="e.g. Alpha Wealth Group"
          />

          <Input
            label="Group Code (Uppercase)"
            required
            value={newGroup.code}
            onChange={(e) => setNewGroup(p => ({ ...p, code: e.target.value.toUpperCase() }))}
            placeholder="e.g. ALPHA_WEALTH"
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Description
            </label>
            <textarea
              rows={2}
              value={newGroup.description}
              onChange={(e) => setNewGroup(p => ({ ...p, description: e.target.value }))}
              placeholder="Operational scope of this group..."
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setShowCreateModal(false)}>Cancel</Button>
            <Button type="submit">Create Group</Button>
          </div>
        </form>
      </Modal>

      {/* Assign Manager Modal */}
      <Modal isOpen={showAssignManagerModal} onClose={() => setShowAssignManagerModal(false)} title={`Assign Manager for ${selectedGroup?.name}`}>
        <form onSubmit={handleAssignManager} className="space-y-4 text-xs">
          <Select
            label="Select Manager User"
            value={selectedManagerId}
            onChange={(e) => setSelectedManagerId(e.target.value)}
            required
          >
            <option value="">Select User...</option>
            {users.map(u => (
              <option key={u.id || u._id} value={u.id || u._id}>
                {u.firstName} {u.lastName} ({u.email}) — Role: {u.role}
              </option>
            ))}
          </Select>

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setShowAssignManagerModal(false)}>Cancel</Button>
            <Button type="submit">Assign Manager</Button>
          </div>
        </form>
      </Modal>

      {/* Add Member Modal */}
      <Modal isOpen={showAddMemberModal} onClose={() => setShowAddMemberModal(false)} title={`Add Member to ${selectedGroup?.name}`}>
        <form onSubmit={handleAddMember} className="space-y-4 text-xs">
          <Select
            label="Select User to Add"
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
            required
          >
            <option value="">Select User...</option>
            {users.map(u => (
              <option key={u.id || u._id} value={u.id || u._id}>
                {u.firstName} {u.lastName} ({u.email})
              </option>
            ))}
          </Select>

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setShowAddMemberModal(false)}>Cancel</Button>
            <Button type="submit">Add to Group</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Group Modal with Theme-Aware Option Cards */}
      <Modal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} title={`Delete Group: ${selectedGroup?.name}`}>
        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-amber-800 dark:text-amber-400 flex items-start space-x-2.5">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Group Deletion Scope</p>
              <p className="text-[11px] mt-0.5">Choose whether to delete only the group container or also deactivate member/manager user accounts associated with this group.</p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {/* Option A: Group Only */}
            <div
              onClick={() => setCascadeUsers(false)}
              className={`p-4 rounded-xl border cursor-pointer transition-all ${
                !cascadeUsers
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10 text-slate-900 dark:text-white font-semibold shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center space-x-2">
                <input
                  type="radio"
                  name="deleteMode"
                  checked={!cascadeUsers}
                  onChange={() => setCascadeUsers(false)}
                  className="text-brand-600 focus:ring-brand-500 cursor-pointer"
                />
                <span className="font-bold text-sm">Delete Group Only</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 pl-6 leading-relaxed">
                Deactivates the group container. Group members and assigned manager accounts remain ACTIVE as unassigned standalone users.
              </p>
            </div>

            {/* Option B: Group + Members */}
            <div
              onClick={() => setCascadeUsers(true)}
              className={`p-4 rounded-xl border cursor-pointer transition-all ${
                cascadeUsers
                  ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/10 text-slate-900 dark:text-white font-semibold shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center space-x-2">
                <input
                  type="radio"
                  name="deleteMode"
                  checked={cascadeUsers}
                  onChange={() => setCascadeUsers(true)}
                  className="text-rose-600 focus:ring-rose-500 cursor-pointer"
                />
                <span className="font-bold text-sm text-rose-600 dark:text-rose-400">Delete Group + Members & Managers</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 pl-6 leading-relaxed">
                Deactivates the group container AND soft-deletes/disables all member and manager user accounts linked to this group.
              </p>
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setShowDeleteModal(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={deleteLoading}
              onClick={handleDeleteGroupFinal}
              icon={Trash2}
            >
              Confirm Deletion
            </Button>
          </div>
        </div>
      </Modal>

      {/* Remove Member Confirmation Modal */}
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
              variant="danger"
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
