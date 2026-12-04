export type UserRole = 'ADMIN' | 'MANAGER' | 'USER';
export type UserStatus = 'ACTIVE' | 'DISABLED' | 'PENDING_APPROVAL';

export interface User {
  id: string;
  _id?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  groupIds?: any[];
  lastLoginAt?: string;
  createdAt?: string;
}

export interface Group {
  _id: string;
  name: string;
  code: string;
  description?: string;
  managerId?: User;
  memberIds?: User[];
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
}

export type OrderStatus = 'DRAFT' | 'SUBMITTED' | 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'DECLINED' | 'VIOLATED';

export interface Order {
  _id: string;
  orderId: string;
  orderType: string;
  userId: User;
  groupId?: Group;
  customerReference: string;
  amount: number;
  currency: string;
  status: OrderStatus;
  payload: Record<string, any>;
  maskedPayload?: Record<string, any>;
  executionDetails: {
    startTime?: string;
    endTime?: string;
    durationMs?: number;
    attemptCount: number;
    lastError?: string;
    externalReference?: string;
    idempotencyKey?: string;
    requestId?: string;
    httpStatus?: number;
    outcome?: 'created' | 'duplicate' | 'refused' | 'unknown';
    doNotResend?: boolean;
    duplicateOrderId?: string;
    nextBillDate?: string;
    gatewayEnvironment?: 'test' | 'live';
    gatewayAttributes?: Record<string, any>;
    rawResponse?: Record<string, any>;
  };
  statusHistory: Array<{
    status: OrderStatus;
    timestamp: string;
    note?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ProductCatalogItem {
  id: string;
  name: string;
  prodId: string;
  promoId?: string;
  companyId?: string;
  enabled: boolean;
}

export interface PluginFeatureFlags {
  environment?: 'test' | 'live';
  emailVerificationGate?: boolean;
  productCatalogSelector?: boolean;
  duplicatePolicyGuard?: boolean;
  strictChecksumValidation?: boolean;
  blockAmbiguousRetry?: boolean;
  autoTruncateTextFields?: boolean;
}

export interface OrderTypePluginInfo {
  typeId: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  requiresApproval: boolean;
  paymentChannel?: 'CARD' | 'ACH';
  gatewayHost?: string;
  supportsEnvironmentSwitch?: boolean;
  usesPromoId?: boolean;
  enabled: boolean;
  featureFlags: PluginFeatureFlags;
  fixedFields?: Record<string, string>;
  disabledOptions?: Record<string, string[]>;
  products?: ProductCatalogItem[];
  formSchema: Array<{
    name: string;
    label: string;
    type: 'text' | 'number' | 'select' | 'date' | 'file' | 'textarea' | 'password';
    required: boolean;
    disabled?: boolean;
    disabledOptions?: string[];
    placeholder?: string;
    options?: Array<{ label: string; value: string }>;
    masked?: boolean;
    helpText?: string;
    maxLength?: number;
    section?: 'customer' | 'billing' | 'shipping' | 'payment' | 'tracking';
  }>;
}

export interface ApiLogItem {
  _id: string;
  requestId: string;
  orderId?: string;
  serviceName: string;
  endpoint: string;
  method: string;
  httpStatus: number;
  durationMs: number;
  sanitizedRequest: Record<string, any>;
  sanitizedResponse: Record<string, any>;
  errorDetails?: string;
  createdAt: string;
}

export interface AuditLogItem {
  _id: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  ipAddress?: string;
  result: 'SUCCESS' | 'FAILURE';
  metadata?: Record<string, any>;
  createdAt: string;
}
