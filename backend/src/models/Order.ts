import mongoose, { Schema, Document } from 'mongoose';

export type OrderStatus = 'DRAFT' | 'SUBMITTED' | 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'DECLINED' | 'VIOLATED';

export type OrderExecutionOutcome = 'created' | 'duplicate' | 'refused' | 'unknown';

export type FailureCategory =
  | 'POLICY_DUPLICATE_VIOLATION'
  | 'GATEWAY_DECLINED'
  | 'GATEWAY_EXECUTION_FAILURE'
  | 'SCHEMA_VALIDATION_ERROR'
  | 'SYSTEM_TIMEOUT_ERROR'
  | 'AUTH_PERMISSION_DENIED';

export interface IOrderExecutionDetails {
  startTime?: Date;
  endTime?: Date;
  durationMs?: number;
  attemptCount: number;
  lastError?: string;
  failureCategory?: FailureCategory;
  externalReference?: string;
  idempotencyKey?: string;
  requestId?: string;
  httpStatus?: number;
  outcome?: OrderExecutionOutcome;
  doNotResend?: boolean;
  duplicateOrderId?: string;
  nextBillDate?: string;
  gatewayEnvironment?: 'test' | 'live';
  gatewayAttributes?: Record<string, any>;
  rawResponse?: Record<string, any>;
}

export interface IOrder extends Document {
  orderId: string; // e.g. ORD-865014
  orderType: string; // e.g. TYPE_IMPORT_SALE, TYPE_IMPORT_SALE_ACH
  userId: mongoose.Types.ObjectId;
  groupId?: mongoose.Types.ObjectId;
  customerReference: string;
  amount: number;
  currency: string;
  status: OrderStatus;
  payload: Record<string, any>;
  maskedPayload: Record<string, any>;
  executionDetails: IOrderExecutionDetails;
  statusHistory: Array<{
    status: OrderStatus;
    timestamp: Date;
    note?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const OrderSchema: Schema = new Schema(
  {
    orderId: { type: String, required: true, unique: true, index: true },
    orderType: { type: String, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', index: true },
    customerReference: { type: String, required: true, index: true },
    amount: { type: Number, required: true, default: 0 },
    currency: { type: String, default: 'USD' },
    status: {
      type: String,
      enum: ['DRAFT', 'SUBMITTED', 'PROCESSING', 'SUCCESS', 'FAILED', 'DECLINED', 'VIOLATED'],
      default: 'SUBMITTED',
      index: true,
    },
    payload: { type: Schema.Types.Mixed, required: true },
    maskedPayload: { type: Schema.Types.Mixed, required: true },
    executionDetails: {
      startTime: Date,
      endTime: Date,
      durationMs: Number,
      attemptCount: { type: Number, default: 1 },
      lastError: String,
      failureCategory: { type: String, index: true },
      externalReference: String,
      idempotencyKey: { type: String, index: true },
      requestId: String,
      httpStatus: Number,
      outcome: { type: String, enum: ['created', 'duplicate', 'refused', 'unknown'] },
      doNotResend: { type: Boolean, default: false },
      duplicateOrderId: String,
      nextBillDate: String,
      gatewayEnvironment: { type: String, enum: ['test', 'live'] },
      gatewayAttributes: { type: Schema.Types.Mixed, default: {} },
      rawResponse: { type: Schema.Types.Mixed, default: {} },
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        note: String,
      },
    ],
  },
  { timestamps: true }
);

OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ orderType: 1, status: 1 });
OrderSchema.index({ groupId: 1, createdAt: -1 });
OrderSchema.index({ userId: 1, createdAt: -1 });
OrderSchema.index({ 'executionDetails.failureCategory': 1, createdAt: -1 });

export const Order = mongoose.model<IOrder>('Order', OrderSchema);
