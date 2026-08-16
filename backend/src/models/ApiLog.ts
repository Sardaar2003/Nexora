import mongoose, { Schema, Document } from 'mongoose';

export interface IApiLog extends Document {
  requestId: string;
  orderId?: string;
  userId?: mongoose.Types.ObjectId;
  serviceName: string;
  endpoint: string;
  method: string;
  httpStatus: number;
  durationMs: number;
  sanitizedRequest: Record<string, any>;
  sanitizedResponse: Record<string, any>;
  errorDetails?: string;
  createdAt: Date;
}

const ApiLogSchema: Schema = new Schema(
  {
    requestId: { type: String, required: true, index: true },
    orderId: { type: String, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    serviceName: { type: String, required: true },
    endpoint: { type: String, required: true },
    method: { type: String, required: true },
    httpStatus: { type: Number, required: true },
    durationMs: { type: Number, required: true },
    sanitizedRequest: { type: Schema.Types.Mixed, default: {} },
    sanitizedResponse: { type: Schema.Types.Mixed, default: {} },
    errorDetails: { type: String },
  },
  { timestamps: true }
);

ApiLogSchema.index({ createdAt: -1 });

export const ApiLog = mongoose.model<IApiLog>('ApiLog', ApiLogSchema);
