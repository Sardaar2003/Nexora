import { FailureCategory, OrderStatus } from '../models/Order.js';

export function categorizeOrderFailure(
  status: OrderStatus,
  errorMsg?: string,
  httpStatus?: number,
  gatewayCode?: string
): FailureCategory | undefined {
  if (status === 'SUCCESS' || status === 'DRAFT' || status === 'SUBMITTED' || status === 'PROCESSING') {
    return undefined;
  }

  const normalizedError = (errorMsg || '').toLowerCase();
  const normalizedGatewayCode = (gatewayCode || '').toLowerCase();

  // 1. Policy Duplicate Package Violation
  if (
    status === 'VIOLATED' ||
    normalizedError.includes('duplicate') ||
    normalizedError.includes('single_execution') ||
    normalizedError.includes('package violation')
  ) {
    return 'POLICY_DUPLICATE_VIOLATION';
  }

  // 2. Gateway Card / Account Declined
  if (
    status === 'DECLINED' ||
    normalizedGatewayCode.includes('decline') ||
    normalizedError.includes('declined') ||
    normalizedError.includes('insufficient funds') ||
    normalizedError.includes('stolen card') ||
    normalizedError.includes('card_declined')
  ) {
    return 'GATEWAY_DECLINED';
  }

  // 3. Schema Validation Error (Luhn, ABA, required fields)
  if (
    normalizedError.includes('luhn') ||
    normalizedError.includes('aba') ||
    normalizedError.includes('routing') ||
    normalizedError.includes('validation') ||
    normalizedError.includes('invalid field') ||
    normalizedError.includes('checksum')
  ) {
    return 'SCHEMA_VALIDATION_ERROR';
  }

  // 4. System Timeout Error
  if (
    normalizedError.includes('timeout') ||
    normalizedError.includes('etimedout') ||
    normalizedError.includes('504') ||
    normalizedError.includes('gateway timeout')
  ) {
    return 'SYSTEM_TIMEOUT_ERROR';
  }

  // 5. Auth / Permission Denied
  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    normalizedError.includes('unauthorized') ||
    normalizedError.includes('forbidden') ||
    normalizedError.includes('disabled') ||
    normalizedError.includes('session')
  ) {
    return 'AUTH_PERMISSION_DENIED';
  }

  // 6. General Gateway Execution Failure
  return 'GATEWAY_EXECUTION_FAILURE';
}
