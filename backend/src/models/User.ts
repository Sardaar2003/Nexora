import mongoose, { Schema, Document } from 'mongoose';

export type UserRole = 'ADMIN' | 'MANAGER' | 'USER';
export type UserStatus = 'ACTIVE' | 'DISABLED' | 'PENDING_APPROVAL';

export interface IUser extends Document {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  groupIds: mongoose.Types.ObjectId[];
  tokenVersion: number;
  lastLoginAt?: Date;
  deletedAt?: Date;
  deletedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema: Schema = new Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['ADMIN', 'MANAGER', 'USER'], default: 'USER', index: true },
    status: { type: String, enum: ['ACTIVE', 'DISABLED', 'PENDING_APPROVAL'], default: 'PENDING_APPROVAL', index: true },
    groupIds: [{ type: Schema.Types.ObjectId, ref: 'Group', index: true }],
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

UserSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  return obj;
};

export const User = mongoose.model<IUser>('User', UserSchema);
