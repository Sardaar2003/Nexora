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

  // 1. Policy Duplicate Package Violation / Order360 409 DUPLICATE_ORDER
  if (
    status === 'VIOLATED' ||
    httpStatus === 409 ||
    normalizedGatewayCode.includes('duplicate') ||
    normalizedError.includes('duplicate') ||
    normalizedError.includes('already exists') ||
    normalizedError.includes('single_execution') ||
    normalizedError.includes('package violation')
  ) {
    return 'POLICY_DUPLICATE_VIOLATION';
  }

  // 2. Auth / Permission / Key Environment / Firewall / Rate Limit
  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    normalizedGatewayCode.includes('unauthorized') ||
    normalizedGatewayCode.includes('key_wrong_environment') ||
    normalizedGatewayCode.includes('company_not_allowed') ||
    normalizedGatewayCode.includes('insufficient_scope') ||
    normalizedError.includes('key_wrong_environment') ||
    normalizedError.includes('unauthorized') ||
    normalizedError.includes('forbidden') ||
    normalizedError.includes('disabled') ||
    normalizedError.includes('session')
  ) {
    return 'AUTH_PERMISSION_DENIED';
  }

  // 3. System Timeout / 502 / 503 Auth Unavailable / Ambiguous Outcome
  if (
    httpStatus === 502 ||
    httpStatus === 503 ||
    httpStatus === 504 ||
    normalizedError.includes('timeout') ||
    normalizedError.includes('timed out') ||
    normalizedError.includes('etimedout') ||
    normalizedError.includes('proxy error') ||
    normalizedError.includes('auth_unavailable') ||
    normalizedError.includes('502') ||
    normalizedError.includes('504')
  ) {
    return 'SYSTEM_TIMEOUT_ERROR';
  }

  // 4. Schema Validation Error (Luhn, ABA, Order360 Email Check, Unknown Field, Missing Required)
  if (
    normalizedGatewayCode.includes('unknown_field') ||
    normalizedGatewayCode.includes('invalid_field_name') ||
    normalizedGatewayCode.includes('company_required') ||
    normalizedError.includes('unknown_field') ||
    normalizedError.includes('invalid_field_name') ||
    normalizedError.includes('company_required') ||
    normalizedError.includes('email validation failed') ||
    normalizedError.includes('invalid routing number') ||
    normalizedError.includes('is a required field') ||
    normalizedError.includes('luhn') ||
    normalizedError.includes('aba') ||
    normalizedError.includes('routing') ||
    normalizedError.includes('validation') && !normalizedError.includes('payment validation failed') ||
    normalizedError.includes('invalid field') ||
    normalizedError.includes('checksum')
  ) {
    return 'SCHEMA_VALIDATION_ERROR';
  }

  // 5. Gateway Card / Bank Account Declined
  if (
    status === 'DECLINED' ||
    normalizedGatewayCode.includes('decline') ||
    normalizedError.includes('declined') ||
    normalizedError.includes('payment validation failed') ||
    normalizedError.includes('blocked bin') ||
    normalizedError.includes('do not honor') ||
    normalizedError.includes('insufficient funds') ||
    normalizedError.includes('pick up card') ||
    normalizedError.includes('stolen card') ||
    normalizedError.includes('card_declined')
  ) {
    return 'GATEWAY_DECLINED';
  }

  // 6. General Gateway Execution Failure (including [Q1IS / could not import)
  return 'GATEWAY_EXECUTION_FAILURE';
}
