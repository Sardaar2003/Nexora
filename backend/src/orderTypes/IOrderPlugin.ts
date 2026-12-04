import { OrderExecutionOutcome, OrderStatus } from '../models/Order.js';
import { IPluginFeatureFlags, IProductItem } from '../models/PluginConfig.js';

export interface FormFieldDefinition {
  name: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'date' | 'file' | 'textarea' | 'password';
  required: boolean;
  disabled?: boolean;
  placeholder?: string;
  options?: Array<{ label: string; value: string }>;
  masked?: boolean;
  helpText?: string;
  maxLength?: number;
  section?: 'customer' | 'billing' | 'shipping' | 'payment' | 'tracking';
}

export interface PluginRuntimeConfig {
  enabled: boolean;
  featureFlags: Required<IPluginFeatureFlags>;
  disabledFields: string[];
  fixedFields: Record<string, string>;
  disabledOptions: Record<string, string[]>;
  products: IProductItem[];
}

export interface ExecutionContext {
  orderId: string;
  userId: string;
  groupId?: string;
  payload: Record<string, any>;
  idempotencyKey?: string;
  attempt: number;
  runtimeConfig?: PluginRuntimeConfig;
}

export interface ExecutionResult {
  success: boolean;
  status: OrderStatus;
  externalReference?: string;
  rawResponse: Record<string, any>;
  errorDetails?: string;
  durationMs: number;
  httpStatus?: number;
  outcome?: OrderExecutionOutcome;
  doNotResend?: boolean;
  duplicateOrderId?: string;
  nextBillDate?: string;
  gatewayEnvironment?: 'test' | 'live';
}

export interface IOrderPlugin {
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
  defaultFeatureFlags: Required<IPluginFeatureFlags>;
  defaultDisabledFields: string[];
  defaultDisabledOptions: Record<string, string[]>;
  defaultFixedFields: Record<string, string>;
  defaultProducts: IProductItem[];
  formSchema: FormFieldDefinition[];

  validate(
    payload: Record<string, any>,
    runtimeConfig?: PluginRuntimeConfig
  ): { valid: boolean; errors?: Record<string, string> };
  transform(payload: Record<string, any>, runtimeConfig?: PluginRuntimeConfig): Record<string, any>;
  execute(context: ExecutionContext): Promise<ExecutionResult>;
  parseResponse(
    rawResponse: Record<string, any>,
    httpStatus?: number
  ): {
    status: OrderStatus;
    externalRef?: string;
    error?: string;
    outcome?: OrderExecutionOutcome;
    doNotResend?: boolean;
    duplicateOrderId?: string;
    nextBillDate?: string;
  };
}
