import { IOrderPlugin } from './IOrderPlugin.js';
import { Type_ImportSalePlugin } from './Type_ImportSale.js';
import { logger } from '../utils/logger.js';

class OrderPluginRegistry {
  private plugins: Map<string, IOrderPlugin> = new Map();

  constructor() {
    this.registerDefaults();
  }

  private registerDefaults() {
    this.register(new Type_ImportSalePlugin());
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
    formSchema: any[];
  }> {
    return Array.from(this.plugins.values()).map(p => ({
      typeId: p.typeId,
      name: p.name,
      category: p.category,
      description: p.description,
      icon: p.icon,
      requiresApproval: p.requiresApproval,
      formSchema: p.formSchema,
    }));
  }
}

export const orderRegistry = new OrderPluginRegistry();
