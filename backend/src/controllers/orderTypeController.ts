import { Request, Response, NextFunction } from 'express';
import { orderRegistry } from '../orderTypes/orderPluginRegistry.js';
import { PluginConfig } from '../models/PluginConfig.js';
import { AuthRequest } from '../middleware/auth.js';
import { logAuditEvent } from '../middleware/auditLogger.js';

const DEFAULT_FIXED_FIELDS: Record<string, string> = {
  SOURCEID: 'GGS',
  COMPANYID: '233',
};

const DEFAULT_PRODUCTS = [
  { id: 'prod-1', name: 'Doc Wellness', prodId: 'HLTH', promoId: 'HLTH790', enabled: true },
  { id: 'prod-2', name: 'NoIdTheft', prodId: 'PROT', promoId: 'PROT995', enabled: true },
];

export class OrderTypeController {
  static async listOrderTypes(req: Request, res: Response, next: NextFunction) {
    try {
      const plugins = orderRegistry.listPlugins();
      const configs = await PluginConfig.find({});
      const configMap = new Map(configs.map((c) => [c.typeId, c]));

      const data = plugins.map((p) => {
        const config = configMap.get(p.typeId);
        const disabledList = config?.disabledFields || [];
        const fixedFields = config?.fixedFields || (p.typeId === 'TYPE_IMPORT_SALE' ? DEFAULT_FIXED_FIELDS : {});
        const disabledOptions = config?.disabledOptions || {};
        const products = config?.products || (p.typeId === 'TYPE_IMPORT_SALE' ? DEFAULT_PRODUCTS : []);

        const mergedSchema = p.formSchema.map((field) => ({
          ...field,
          disabled: disabledList.includes(field.name),
          disabledOptions: disabledOptions[field.name] || [],
        }));

        return {
          ...p,
          formSchema: mergedSchema,
          disabledFields: disabledList,
          fixedFields,
          disabledOptions,
          products,
        };
      });

      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateFieldStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { typeId } = req.params;
      const { fieldName, disabled, disabledFields, fixedFields, disabledOptions, products } = req.body;

      let config = await PluginConfig.findOne({ typeId });
      if (!config) {
        config = new PluginConfig({
          typeId,
          disabledFields: [],
          fixedFields: typeId === 'TYPE_IMPORT_SALE' ? DEFAULT_FIXED_FIELDS : {},
          disabledOptions: {},
          products: typeId === 'TYPE_IMPORT_SALE' ? DEFAULT_PRODUCTS : [],
        });
      }

      if (Array.isArray(disabledFields)) {
        config.disabledFields = disabledFields;
      } else if (fieldName && typeof disabled === 'boolean') {
        const set = new Set(config.disabledFields || []);
        if (disabled) set.add(fieldName);
        else set.delete(fieldName);
        config.disabledFields = Array.from(set);
      }

      if (fixedFields && typeof fixedFields === 'object') {
        config.fixedFields = fixedFields;
      }

      if (disabledOptions && typeof disabledOptions === 'object') {
        config.disabledOptions = disabledOptions;
      }

      if (Array.isArray(products)) {
        config.products = products;
      }

      config.updatedBy = req.user?._id;
      await config.save();

      console.log(`\n🔧 [ADMIN FORM CONFIGURATION UPDATED] Plugin: ${typeId}`);
      console.log(`Disabled Fields (${config.disabledFields.length}):`, config.disabledFields);
      console.log(`Fixed Fields (${Object.keys(config.fixedFields || {}).length}):`, config.fixedFields);
      console.log(`Products in Catalog (${config.products?.length || 0}):`, config.products?.map((p: any) => `${p.name} (${p.prodId})`));

      await logAuditEvent(req, 'PLUGIN_FIELD_CONFIG_UPDATED', 'PluginConfig', typeId, 'SUCCESS', {
        disabledFields: config.disabledFields,
        fixedFields: config.fixedFields,
        disabledOptions: config.disabledOptions,
        productsCount: config.products?.length || 0,
      });

      return res.status(200).json({
        success: true,
        message: 'Order form configuration updated successfully.',
        data: {
          typeId,
          disabledFields: config.disabledFields,
          fixedFields: config.fixedFields,
          disabledOptions: config.disabledOptions,
          products: config.products,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}
