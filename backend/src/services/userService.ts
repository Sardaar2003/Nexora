import mongoose from 'mongoose';
import { User, IUser, UserRole, UserStatus } from '../models/User.js';
import { Group } from '../models/Group.js';
import { AppError } from '../utils/errors.js';
import bcrypt from 'bcryptjs';

export class UserService {
  static async listUsers(query: { search?: string; role?: string; status?: string; groupId?: string; page?: number; limit?: number }) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 10));
    const skip = (page - 1) * limit;

    const filter: Record<string, any> = {};

    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;
    if (query.groupId) filter.groupIds = query.groupId;

    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter.$or = [{ firstName: regex }, { lastName: regex }, { email: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter).populate('groupIds', 'name code').sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    return {
      users,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  static async createUser(data: { firstName: string; lastName: string; email: string; password: string; role?: UserRole; groupIds?: string[] }) {
    const cleanEmail = data.email.toLowerCase().trim();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      throw new AppError('User with this email already exists.', 400, 'USER_EXISTS');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(data.password, salt);

    const user = await User.create({
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      email: cleanEmail,
      passwordHash,
      role: data.role || 'USER',
      status: 'ACTIVE',
      groupIds: data.groupIds || [],
    });

    if (data.groupIds && data.groupIds.length > 0) {
      await Group.updateMany({ _id: { $in: data.groupIds } }, { $addToSet: { memberIds: user._id } });
    }

    console.log(`👤 [USER CREATED BY ADMIN] Name: ${user.firstName} ${user.lastName} | Email: ${user.email} | Role: ${user.role} | ID: ${user._id}`);

    return user;
  }

  static async updateUserStatus(userId: string, status: UserStatus) {
    const user = await User.findById(userId);
    if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

    const prevStatus = user.status;
    user.status = status;
    await user.save();

    console.log(`🔄 [USER STATUS UPDATED] User ${user.email} (ID: ${user._id}) status changed from [${prevStatus}] -> [${status}]`);
    return user;
  }

  static async updateUserRole(userId: string, role: UserRole) {
    const user = await User.findById(userId);
    if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

    const prevRole = user.role;
    user.role = role;
    await user.save();

    console.log(`🛡️ [USER ROLE UPDATED] User ${user.email} (ID: ${user._id}) role changed from [${prevRole}] -> [${role}]`);
    return user;
  }

  static async deleteUser(userId: string, adminId: string) {
    const user = await User.findById(userId);
    if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

    console.warn('\n==================================================');
    console.warn('💥 [USER DELETED FROM DATABASE]');
    console.warn('Deleted User ID:', String(user._id));
    console.warn('User Name:', `${user.firstName} ${user.lastName}`);
    console.warn('User Email:', user.email);
    console.warn('User Role:', user.role);
    console.warn('Deleted By Admin ID:', adminId);
    console.warn('Action: Record permanently deleted from MongoDB database.');
    console.warn('==================================================\n');

    // Hard delete record from MongoDB
    await User.findByIdAndDelete(userId);

    // Unassign user from group member lists & group manager fields
    await Group.updateMany({ memberIds: user._id }, { $pull: { memberIds: user._id } });
    await Group.updateMany({ managerId: user._id }, { $unset: { managerId: 1 } });

    return { success: true, message: `User ${user.email} permanently deleted from database.` };
  }
}
