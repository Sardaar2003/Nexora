import { IOrderPlugin } from './IOrderPlugin.js';
import { Type_ImportSalePlugin } from './Type_ImportSale.js';
import { Type_ImportSaleACHPlugin } from './Type_ImportSaleACH.js';
import { logger } from '../utils/logger.js';

class OrderPluginRegistry {
  private plugins: Map<string, IOrderPlugin> = new Map();

  constructor() {
    this.registerDefaults();
  }

  private registerDefaults() {
    this.register(new Type_ImportSalePlugin());
    this.register(new Type_ImportSaleACHPlugin());
  }

  public register(plugin: IOrderPlugin): void {
    if (this.plugins.has(plugin.typeId)) {
      logger.warn(`Overwriting order plugin registration for type: ${plugin.typeId}`);
    }
    this.plugins.set(plugin.typeId, plugin);
    logger.info(`Registered Order Plugin: [${plugin.typeId}] ${plugin.name}`);
  }

  public getPlugin(typeId: string): IOrderPlugin | undefined {
    return this.plugins.get(typeId);
  }

  public listPlugins(): Array<{
    typeId: string;
    name: string;
    category: string;
    description: string;
    icon: string;
    requiresApproval: boolean;
    paymentChannel: 'CARD' | 'ACH';
    gatewayHost: string;
    supportsEnvironmentSwitch: boolean;
    usesPromoId: boolean;
    defaultEnabled: boolean;
    defaultFeatureFlags: IOrderPlugin['defaultFeatureFlags'];
    defaultDisabledFields: string[];
    defaultDisabledOptions: Record<string, string[]>;
    defaultFixedFields: Record<string, string>;
    defaultProducts: IOrderPlugin['defaultProducts'];
    formSchema: any[];
  }> {
    return Array.from(this.plugins.values()).map((p) => ({
      typeId: p.typeId,
      name: p.name,
      category: p.category,
      description: p.description,
      icon: p.icon,
      requiresApproval: p.requiresApproval,
      paymentChannel: p.paymentChannel,
      gatewayHost: p.gatewayHost,
      supportsEnvironmentSwitch: p.supportsEnvironmentSwitch,
      usesPromoId: p.usesPromoId,
      defaultEnabled: p.defaultEnabled,
      defaultFeatureFlags: p.defaultFeatureFlags,
      defaultDisabledFields: p.defaultDisabledFields,
      defaultDisabledOptions: p.defaultDisabledOptions,
      defaultFixedFields: p.defaultFixedFields,
      defaultProducts: p.defaultProducts,
      formSchema: p.formSchema,
    }));
  }
}

export const orderRegistry = new OrderPluginRegistry();
