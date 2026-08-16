import { OrderStatus } from '../models/Order.js';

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
}

export interface ExecutionContext {
  orderId: string;
  userId: string;
  groupId?: string;
  payload: Record<string, any>;
  idempotencyKey?: string;
  attempt: number;
}

export interface ExecutionResult {
  success: boolean;
  status: OrderStatus;
  externalReference?: string;
  rawResponse: Record<string, any>;
  errorDetails?: string;
  durationMs: number;
}

export interface IOrderPlugin {
  typeId: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  requiresApproval: boolean;
  formSchema: FormFieldDefinition[];

  validate(payload: Record<string, any>): { valid: boolean; errors?: Record<string, string> };
  transform(payload: Record<string, any>): Record<string, any>;
  execute(context: ExecutionContext): Promise<ExecutionResult>;
  parseResponse(rawResponse: Record<string, any>): { status: OrderStatus; externalRef?: string; error?: string };
}
