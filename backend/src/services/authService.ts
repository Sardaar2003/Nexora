import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, IUser } from '../models/User.js';
import { Group } from '../models/Group.js';
import { config } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export class AuthService {
  static async login(email: string, pass: string) {
    const cleanEmail = email.toLowerCase().trim();
    console.log(`\n🚀 [AUTH LOGIN ATTEMPT] Attempting authentication for email: ${cleanEmail}`);

    const user = await User.findOne({ email: cleanEmail, deletedAt: null }).populate('groupIds');

    if (!user) {
      console.warn(`💥 [AUTH LOGIN FAILED] User record not found in MongoDB database for email: ${cleanEmail}`);
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    if (user.status === 'PENDING_APPROVAL') {
      console.warn(`💥 [AUTH LOGIN BLOCKED] Account status is PENDING_APPROVAL for user ${user.email} (ID: ${user._id})`);
      throw new AppError(
        'Your account registration is currently pending higher management (Admin/Manager) approval. You will be able to log in once approved.',
        403,
        'PENDING_APPROVAL'
      );
    }

    if (user.status === 'DISABLED') {
      console.warn(`💥 [AUTH LOGIN BLOCKED] Account status is DISABLED for user ${user.email} (ID: ${user._id})`);
      throw new AppError('Your account has been disabled. Please contact administrator.', 403, 'ACCOUNT_DISABLED');
    }

    const isMatch = await bcrypt.compare(pass, user.passwordHash);
    if (!isMatch) {
      console.warn(`💥 [AUTH LOGIN FAILED] Password mismatch for user ${user.email} (ID: ${user._id})`);
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    // Increment token version to invalidate any previous active sessions
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.lastLoginAt = new Date();
    await user.save();

    console.log(`🔑 [AUTH LOGIN SUCCESSFUL] Authenticated User: ${user.firstName} ${user.lastName} (${user.email}) | Role: ${user.role} | TokenVersion: ${user.tokenVersion}`);

    const token = jwt.sign(
      { userId: user._id, role: user.role, email: user.email, tokenVersion: user.tokenVersion },
      config.jwtSecret,
      { expiresIn: '24h' }
    );

    return {
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        groupIds: user.groupIds,
        lastLoginAt: user.lastLoginAt,
      },
    };
  }

  static async register(data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    phone?: string;
    role?: 'USER' | 'MANAGER';
    groupId?: string;
  }) {
    const cleanEmail = data.email.toLowerCase().trim();
    console.log(`\n🚀 [USER REGISTRATION INITIATED] Email: ${cleanEmail} | Name: ${data.firstName} ${data.lastName} | Role: ${data.role || 'USER'}`);

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      console.warn(`💥 [REGISTRATION FAILED] Duplicate email detected in MongoDB: ${cleanEmail}`);
      throw new AppError('An account with this email address already exists.', 400, 'EMAIL_EXISTS');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(data.password, salt);

    const groupIds = data.groupId ? [data.groupId] : [];

    const user = await User.create({
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      email: cleanEmail,
      phone: data.phone?.trim(),
      passwordHash,
      role: data.role || 'USER',
      status: 'PENDING_APPROVAL',
      groupIds,
      tokenVersion: 0,
    });

    if (data.groupId) {
      await Group.findByIdAndUpdate(data.groupId, { $addToSet: { memberIds: user._id } });
    }

    console.log(`📌 [USER REGISTRATION SAVED TO DB] User ID: ${user._id} | Status: PENDING_APPROVAL (Awaiting Admin/Manager Approval)`);

    return {
      success: true,
      pendingApproval: true,
      message: 'Registration submitted successfully! Your account request has been sent to higher management for approval.',
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        status: user.status,
      },
    };
  }
}
