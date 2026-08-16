import mongoose from 'mongoose';
import { Group, IGroup } from '../models/Group.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';

export class GroupService {
  static async listGroups() {
    return Group.find()
      .populate('managerId', 'firstName lastName email role')
      .populate('memberIds', 'firstName lastName email role status')
      .sort({ createdAt: -1 });
  }

  static async createGroup(data: { name: string; code: string; description?: string; managerId?: string }) {
    const existing = await Group.findOne({ $or: [{ name: data.name }, { code: data.code.toUpperCase() }] });
    if (existing) {
      throw new AppError('Group name or code already exists.', 400, 'GROUP_EXISTS');
    }

    let managerObjId: mongoose.Types.ObjectId | undefined;
    if (data.managerId) {
      const mgr = await User.findById(data.managerId);
      if (!mgr) throw new AppError('Assigned manager user does not exist.', 404, 'MANAGER_NOT_FOUND');
      managerObjId = mgr._id as mongoose.Types.ObjectId;
    }

    const group = await Group.create({
      name: data.name.trim(),
      code: data.code.trim().toUpperCase(),
      description: data.description,
      managerId: managerObjId,
      memberIds: managerObjId ? [managerObjId] : [],
      status: 'ACTIVE',
    });

    if (managerObjId) {
      await User.findByIdAndUpdate(managerObjId, { $addToSet: { groupIds: group._id } });
    }

    console.log(`🏢 [GROUP CREATED] Group Name: ${group.name} | Code: ${group.code} | ID: ${group._id}`);

    return group;
  }

  static async assignManager(groupId: string, managerId: string) {
    const [group, manager] = await Promise.all([
      Group.findById(groupId),
      User.findById(managerId),
    ]);

    if (!group) throw new AppError('Group not found.', 404, 'NOT_FOUND');
    if (!manager) throw new AppError('Manager user not found.', 404, 'NOT_FOUND');

    group.managerId = manager._id as mongoose.Types.ObjectId;
    if (!group.memberIds.some(id => id.equals(manager._id as any))) {
      group.memberIds.push(manager._id as mongoose.Types.ObjectId);
    }

    await group.save();
    await User.findByIdAndUpdate(manager._id, { $addToSet: { groupIds: group._id } });

    console.log(`👔 [GROUP MANAGER ASSIGNED] Group: ${group.name} (${group.code}) | Manager: ${manager.firstName} ${manager.lastName} (${manager.email})`);

    return group;
  }

  static async addMember(groupId: string, userId: string) {
    const [group, user] = await Promise.all([
      Group.findById(groupId),
      User.findById(userId),
    ]);

    if (!group) throw new AppError('Group not found.', 404, 'NOT_FOUND');
    if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');

    if (!group.memberIds.some(id => id.equals(user._id as any))) {
      group.memberIds.push(user._id as mongoose.Types.ObjectId);
      await group.save();
    }

    await User.findByIdAndUpdate(user._id, { $addToSet: { groupIds: group._id } });

    console.log(`➕ [GROUP MEMBER ADDED] Group: ${group.name} (${group.code}) | Added Member: ${user.firstName} ${user.lastName} (${user.email})`);

    return group;
  }

  static async removeMember(groupId: string, userId: string) {
    const group = await Group.findById(groupId);
    if (!group) throw new AppError('Group not found.', 404, 'NOT_FOUND');

    group.memberIds = group.memberIds.filter(id => !id.equals(userId as any));
    if (group.managerId && group.managerId.equals(userId as any)) {
      group.managerId = undefined;
    }

    await group.save();
    await User.findByIdAndUpdate(userId, { $pull: { groupIds: group._id } });

    console.log(`➖ [GROUP MEMBER REMOVED] Group: ${group.name} (${group.code}) | Removed User ID: ${userId}`);

    return group;
  }

  static async deleteGroup(groupId: string, cascadeUsers: boolean = false) {
    const group = await Group.findById(groupId);
    if (!group) throw new AppError('Group not found.', 404, 'NOT_FOUND');

    console.warn('\n==================================================');
    console.warn('💥 [GROUP DELETED FROM DATABASE]');
    console.warn('Deleted Group ID:', String(group._id));
    console.warn('Group Name:', group.name);
    console.warn('Group Code:', group.code);
    console.warn('Cascade Member Deletion:', cascadeUsers);
    console.warn('Action: Record permanently deleted from MongoDB database.');
    console.warn('==================================================\n');

    const allUserIds = [...group.memberIds];
    if (group.managerId && !allUserIds.some(id => id.equals(group.managerId!))) {
      allUserIds.push(group.managerId);
    }

    if (cascadeUsers) {
      // Hard delete all member accounts associated with this group
      await User.deleteMany({ _id: { $in: allUserIds } });
    } else {
      // Keep user accounts, just unassign group ID reference
      await User.updateMany(
        { _id: { $in: allUserIds } },
        { $pull: { groupIds: group._id } }
      );
    }

    // Hard delete group record from MongoDB
    await Group.findByIdAndDelete(groupId);

    return { groupId, cascadeUsers, affectedUsers: allUserIds.length };
  }
}
