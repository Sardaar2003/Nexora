import mongoose, { Schema, Document } from 'mongoose';

export interface IOrderType extends Document {
  typeId: string; // e.g. TYPE_A_SAVINGS
  name: string;
  category: string;
  description: string;
  icon: string;
  enabled: boolean;
  requiresApproval: boolean;
  formSchema: Record<string, any>[];
  createdAt: Date;
  updatedAt: Date;
}

const OrderTypeSchema: Schema = new Schema(
  {
    typeId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    category: { type: String, required: true },
    description: { type: String },
    icon: { type: String, default: 'FileText' },
    enabled: { type: Boolean, default: true },
    requiresApproval: { type: Boolean, default: false },
    formSchema: { type: Array, default: [] },
  },
  { timestamps: true }
);

export const OrderType = mongoose.model<IOrderType>('OrderType', OrderTypeSchema);
