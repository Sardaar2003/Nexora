import mongoose, { Schema, Document } from 'mongoose';

export interface IProductItem {
  id: string;
  name: string;
  prodId: string;
  promoId?: string;
  companyId?: string;
  enabled: boolean;
}

export interface IPluginFeatureFlags {
  environment?: 'test' | 'live';
  emailVerificationGate?: boolean;
  productCatalogSelector?: boolean;
  duplicatePolicyGuard?: boolean;
  strictChecksumValidation?: boolean;
  blockAmbiguousRetry?: boolean;
  autoTruncateTextFields?: boolean;
}

export interface IPluginConfig extends Document {
  typeId: string;
  enabled: boolean;
  featureFlags: IPluginFeatureFlags;
  disabledFields: string[];
  fixedFields: Record<string, string>;
  disabledOptions: Record<string, string[]>;
  products: IProductItem[];
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ProductItemSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    prodId: { type: String, required: true },
    promoId: { type: String, required: false, default: '' },
    companyId: { type: String, required: false },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const PluginConfigSchema: Schema = new Schema(
  {
    typeId: { type: String, required: true, unique: true, index: true },
    enabled: { type: Boolean, default: true },
    featureFlags: { type: Schema.Types.Mixed, default: {} },
    disabledFields: [{ type: String }],
    fixedFields: { type: Schema.Types.Mixed, default: {} },
    disabledOptions: { type: Schema.Types.Mixed, default: {} },
    products: {
      type: [ProductItemSchema],
      default: [],
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const PluginConfig = mongoose.model<IPluginConfig>('PluginConfig', PluginConfigSchema);
