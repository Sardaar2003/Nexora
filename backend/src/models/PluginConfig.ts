import mongoose, { Schema, Document } from 'mongoose';

export interface IProductItem {
  id: string;
  name: string;
  prodId: string;
  promoId: string;
  enabled: boolean;
}

export interface IPluginConfig extends Document {
  typeId: string;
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
    promoId: { type: String, required: true },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const PluginConfigSchema: Schema = new Schema(
  {
    typeId: { type: String, required: true, unique: true, index: true },
    disabledFields: [{ type: String }],
    fixedFields: { type: Schema.Types.Mixed, default: { SOURCEID: 'GGS', COMPANYID: '233' } },
    disabledOptions: { type: Schema.Types.Mixed, default: {} },
    products: {
      type: [ProductItemSchema],
      default: [
        { id: 'prod-1', name: 'Doc Wellness', prodId: 'HLTH', promoId: 'HLTH790', enabled: true },
        { id: 'prod-2', name: 'NoIdTheft', prodId: 'PROT', promoId: 'PROT995', enabled: true },
      ],
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const PluginConfig = mongoose.model<IPluginConfig>('PluginConfig', PluginConfigSchema);
