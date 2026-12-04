import { Response, NextFunction } from 'express';
import { orderRegistry } from '../orderTypes/orderPluginRegistry.js';
import { IOrderPlugin, PluginRuntimeConfig } from '../orderTypes/IOrderPlugin.js';
import { PluginConfig, IPluginConfig } from '../models/PluginConfig.js';
import { AuthRequest } from '../middleware/auth.js';
import { logAuditEvent } from '../middleware/auditLogger.js';
import { resolveOrder360Config } from '../config/env.js';

export function resolvePluginRuntimeConfig(
  plugin: IOrderPlugin,
  savedConfig?: IPluginConfig | null
): PluginRuntimeConfig {
  const hasSaved = Boolean(savedConfig);
  const enabled = savedConfig?.enabled !== undefined ? savedConfig.enabled : plugin.defaultEnabled;
  const featureFlags = {
    ...plugin.defaultFeatureFlags,
    ...(savedConfig?.featureFlags || {}),
  };

  const disabledFields = hasSaved
    ? savedConfig?.disabledFields || []
    : plugin.defaultDisabledFields;

  const fixedFields = hasSaved
    ? savedConfig?.fixedFields || {}
    : plugin.defaultFixedFields;

  const hasSavedDisabledOpts =
    hasSaved &&
    savedConfig?.disabledOptions &&
    typeof savedConfig.disabledOptions === 'object' &&
    Object.keys(savedConfig.disabledOptions).length > 0;

  const disabledOptions = hasSavedDisabledOpts
    ? savedConfig!.disabledOptions
    : plugin.defaultDisabledOptions;

  const products = hasSaved
    ? savedConfig?.products || []
    : plugin.defaultProducts;

  return {
    enabled,
    featureFlags,
    disabledFields,
    fixedFields,
    disabledOptions,
    products,
  };
}

export class OrderTypeController {
  static async listOrderTypes(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const plugins = orderRegistry.listPlugins();
      const configs = await PluginConfig.find({});
      const configMap = new Map(configs.map((c) => [c.typeId, c]));
      const isAdmin = req.user?.role === 'ADMIN';

      const data = plugins
        .map((p) => {
          const pluginInstance = orderRegistry.getPlugin(p.typeId)!;
          const savedConfig = configMap.get(p.typeId);
          const runtime = resolvePluginRuntimeConfig(pluginInstance, savedConfig);

          const mergedSchema = p.formSchema.map((field) => ({
            ...field,
            disabled: runtime.disabledFields.includes(field.name),
            disabledOptions: runtime.disabledOptions[field.name] || [],
          }));

          const resolvedHost = p.supportsEnvironmentSwitch
            ? resolveOrder360Config(runtime.featureFlags.environment).host
            : p.gatewayHost;

          return {
            typeId: p.typeId,
            name: p.name,
            category: p.category,
            description: p.description,
            icon: p.icon,
            requiresApproval: p.requiresApproval,
            paymentChannel: p.paymentChannel,
            gatewayHost: resolvedHost,
            supportsEnvironmentSwitch: p.supportsEnvironmentSwitch,
            usesPromoId: p.usesPromoId,
            enabled: runtime.enabled,
            featureFlags: runtime.featureFlags,
            formSchema: mergedSchema,
            disabledFields: runtime.disabledFields,
            fixedFields: runtime.fixedFields,
            disabledOptions: runtime.disabledOptions,
            products: runtime.products,
          };
        })
        // Non-admin operators only receive enabled workflows unless includeDisabled=true
        .filter((item) => isAdmin || item.enabled || req.query.includeAll === 'true');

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
      const plugin = orderRegistry.getPlugin(typeId);
      if (!plugin) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: `Order plugin [${typeId}] not found.` },
        });
      }

      const {
        enabled,
        featureFlags,
        fieldName,
        disabled,
        disabledFields,
        fixedFields,
        disabledOptions,
        products,
      } = req.body;

      let config = await PluginConfig.findOne({ typeId });
      if (!config) {
        config = new PluginConfig({
          typeId,
          enabled: plugin.defaultEnabled,
          featureFlags: { ...plugin.defaultFeatureFlags },
          disabledFields: [...plugin.defaultDisabledFields],
          fixedFields: { ...plugin.defaultFixedFields },
          disabledOptions: { ...plugin.defaultDisabledOptions },
          products: [...plugin.defaultProducts],
        });
      }

      if (typeof enabled === 'boolean') {
        config.enabled = enabled;
      }

      if (featureFlags && typeof featureFlags === 'object') {
        config.featureFlags = {
          ...plugin.defaultFeatureFlags,
          ...(config.featureFlags || {}),
          ...featureFlags,
        };
        config.markModified('featureFlags');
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
        config.markModified('fixedFields');
      }

      if (disabledOptions && typeof disabledOptions === 'object') {
        config.disabledOptions = disabledOptions;
        config.markModified('disabledOptions');
      }

      if (Array.isArray(products)) {
        config.products = products;
      }

      config.updatedBy = req.user?._id;
      await config.save();

      console.log(`\n🔧 [ADMIN PLUGIN CONFIGURATION UPDATED] Plugin: ${typeId}`);
      console.log(`Workflow Enabled: ${config.enabled}`);
      console.log(`Feature Flags:`, config.featureFlags);
      console.log(`Disabled Fields (${config.disabledFields.length}):`, config.disabledFields);
      console.log(`Fixed Fields (${Object.keys(config.fixedFields || {}).length}):`, config.fixedFields);
      console.log(`Products in Catalog (${config.products?.length || 0})`);

      await logAuditEvent(req, 'PLUGIN_FIELD_CONFIG_UPDATED', 'PluginConfig', typeId, 'SUCCESS', {
        enabled: config.enabled,
        featureFlags: config.featureFlags,
        disabledFields: config.disabledFields,
        fixedFields: config.fixedFields,
        disabledOptions: config.disabledOptions,
        productsCount: config.products?.length || 0,
      });

      const resolved = resolvePluginRuntimeConfig(plugin, config);

      return res.status(200).json({
        success: true,
        message: 'Order workflow configuration updated successfully.',
        data: {
          typeId,
          enabled: resolved.enabled,
          featureFlags: resolved.featureFlags,
          disabledFields: resolved.disabledFields,
          fixedFields: resolved.fixedFields,
          disabledOptions: resolved.disabledOptions,
          products: resolved.products,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}
