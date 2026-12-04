import {
  IOrderPlugin,
  FormFieldDefinition,
  ExecutionContext,
  ExecutionResult,
  PluginRuntimeConfig,
} from './IOrderPlugin.js';
import { OrderStatus } from '../models/Order.js';
import { IPluginFeatureFlags, IProductItem } from '../models/PluginConfig.js';
import { logger } from '../utils/logger.js';
import { config } from '../config/env.js';
import { maskSensitiveObject } from '../utils/masking.js';
import {
  isValidLuhn,
  isValidABARouting,
  detectCardBrand,
  normalizeState,
  normalizeCountry,
  normalizePhone,
  normalizeCardExp,
  scrubPaymentDigits,
} from '../utils/validationHelpers.js';

export class Type_ImportSalePlugin implements IOrderPlugin {
  public typeId = 'TYPE_IMPORT_SALE';
  public name = 'ImportSale — Credit Card';
  public category = 'Sales & Payment Gateway';
  public description =
    'Credit Card ImportSale execution workflow (Visa, Mastercard, Discover, Amex) with Luhn validation, NeverBounce verification, and Admin-toggleable payment options.';
  public icon = 'CreditCard';
  public requiresApproval = false;
  public paymentChannel: 'CARD' | 'ACH' = 'CARD';
  public gatewayHost = 'api.boilfrog.com';
  public supportsEnvironmentSwitch = false;
  public usesPromoId = true;

  public defaultEnabled = true;
  public defaultFeatureFlags: Required<IPluginFeatureFlags> = {
    environment: 'live',
    emailVerificationGate: true,
    productCatalogSelector: true,
    duplicatePolicyGuard: true,
    strictChecksumValidation: true,
    blockAmbiguousRetry: true,
    autoTruncateTextFields: false,
  };
  public defaultDisabledFields: string[] = ['ACCTNUM', 'ROUTENUM'];
  public defaultDisabledOptions: Record<string, string[]> = {
    PAYMETHOD: ['CH'],
  };
  public defaultFixedFields: Record<string, string> = {
    SOURCEID: 'GGS',
    COMPANYID: '233',
  };
  public defaultProducts: IProductItem[] = [
    { id: 'prod-1', name: 'Doc Wellness', prodId: 'HLTH', promoId: 'HLTH790', enabled: true },
    { id: 'prod-2', name: 'NoIdTheft', prodId: 'PROT', promoId: 'PROT995', enabled: true },
  ];

  // All fields preserved — ACH fields/option remain available and toggleable via Admin PluginConfig
  public formSchema: FormFieldDefinition[] = [
    { name: 'FIRSTNAME', label: 'First Name', type: 'text', required: true, placeholder: 'John', section: 'customer' },
    { name: 'LASTNAME', label: 'Last Name', type: 'text', required: true, placeholder: 'Doe', section: 'customer' },
    { name: 'BILLINGNAME', label: 'Full Billing Name', type: 'text', required: false, placeholder: 'John Doe', section: 'customer' },
    { name: 'EMAIL', label: 'Email Address', type: 'text', required: true, placeholder: 'john.doe@example.com', section: 'customer' },
    { name: 'HOMEAREA', label: 'Phone Area Code (3 Digits)', type: 'text', required: true, placeholder: '555', section: 'customer' },
    { name: 'HOMEPHONE', label: 'Phone Number (7 Digits)', type: 'text', required: true, placeholder: '5551234', section: 'customer' },
    { name: 'BILLADDR1', label: 'Billing Address Line 1', type: 'text', required: true, placeholder: '123 Main Street', section: 'billing' },
    { name: 'BILLADDR2', label: 'Billing Address Line 2', type: 'text', required: false, placeholder: 'Suite 400', section: 'billing' },
    { name: 'BILLCITY', label: 'Billing City', type: 'text', required: true, placeholder: 'Anytown', section: 'billing' },
    { name: 'BILLSTATE', label: 'Billing State (2-Letter Code or State Name)', type: 'text', required: true, placeholder: 'AZ or Arizona', section: 'billing' },
    { name: 'BILLZIP', label: 'Billing ZIP / Postal Code', type: 'text', required: true, placeholder: '10001', section: 'billing' },
    { name: 'BILLCOUNTRY', label: 'Billing Country Code (2-Letter ISO or Full Name)', type: 'text', required: true, placeholder: 'US or United States', section: 'billing' },
    {
      name: 'PAYMETHOD',
      label: 'Payment Method',
      type: 'select',
      required: true,
      section: 'payment',
      options: [
        { label: 'Visa (VS)', value: 'VS' },
        { label: 'Mastercard (MC)', value: 'MC' },
        { label: 'Discover (DS)', value: 'DS' },
        { label: 'American Express (AX)', value: 'AX' },
        { label: 'ACH / Checking Account (CH)', value: 'CH' },
      ],
    },
    // Card fields
    { name: 'CREDNUM', label: 'Credit Card Number', type: 'password', required: false, masked: true, section: 'payment', helpText: 'Required for Card Payment Methods' },
    { name: 'CREDEXP', label: 'Card Expiration (MMYY)', type: 'text', required: false, placeholder: '1228', section: 'payment', helpText: 'Expiration in MMYY format' },
    { name: 'CVV2', label: 'CVV Security Code (3-4 Digits)', type: 'password', required: false, masked: true, section: 'payment', helpText: 'Required for Card Payment Methods' },
    // Conditional ACH fields (preserved & toggleable via Admin Config)
    { name: 'ACCTNUM', label: 'Bank Account Number (ACH)', type: 'password', required: false, masked: true, section: 'payment', helpText: 'Required when Payment Method is CH' },
    { name: 'ROUTENUM', label: 'Bank Routing Number (9 Digits)', type: 'text', required: false, section: 'payment', helpText: 'Required when Payment Method is CH' },

    // Order Identifiers
    { name: 'PRODID', label: 'Product Identifier (PRODID)', type: 'text', required: true, placeholder: 'HLTH', section: 'tracking' },
    { name: 'PROMOID', label: 'Promotion Identifier (PROMOID)', type: 'text', required: true, placeholder: 'HLTH790', section: 'tracking' },
    { name: 'COMPANYID', label: 'Company Identifier (COMPANYID)', type: 'text', required: true, placeholder: '233', section: 'tracking' },
    { name: 'SOURCEID', label: 'Traffic Source Identifier (SOURCEID)', type: 'text', required: true, placeholder: 'GGS', section: 'tracking' },
    { name: 'TRACKINGID', label: 'Tracking Correlation UUID (Autogenerated)', type: 'text', required: false, placeholder: 'Autogenerated UUID', section: 'tracking' },
    { name: 'RETNUM', label: 'Reference Number / Upsell (Optional)', type: 'text', required: false, section: 'tracking' },
    { name: 'SALESID', label: 'Sales Context Identifier (Optional)', type: 'text', required: false, section: 'tracking' },
    {
      name: 'ORDERSOURCE',
      label: 'Order Origin Channel (Optional)',
      type: 'select',
      required: false,
      section: 'tracking',
      options: [
        { label: 'API Gateway', value: 'API' },
        { label: 'Web Portal', value: 'WEB' },
        { label: 'IVR Phone System', value: 'IVR' },
      ],
    },
  ];

  public validate(
    payload: Record<string, any>,
    runtimeConfig?: PluginRuntimeConfig
  ): { valid: boolean; errors?: Record<string, string> } {
    const errors: Record<string, string> = {};
    const strictChecksum = runtimeConfig?.featureFlags?.strictChecksumValidation ?? true;
    const disabledPayMethods = runtimeConfig?.disabledOptions?.PAYMETHOD || [];

    // 1. Basic Required Fields
    if (!payload.FIRSTNAME || !String(payload.FIRSTNAME).trim()) errors.FIRSTNAME = 'First name is required.';
    if (!payload.LASTNAME || !String(payload.LASTNAME).trim()) errors.LASTNAME = 'Last name is required.';

    // 2. Email Format Validation
    if (!payload.EMAIL || !String(payload.EMAIL).trim()) {
      errors.EMAIL = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(payload.EMAIL).trim())) {
      errors.EMAIL = 'Invalid email address format (e.g. user@example.com).';
    }

    // 3. Billing Address Validation (with State & Country Normalization)
    if (!payload.BILLADDR1 || !String(payload.BILLADDR1).trim()) errors.BILLADDR1 = 'Billing address line 1 is required.';
    if (!payload.BILLCITY || !String(payload.BILLCITY).trim()) errors.BILLCITY = 'Billing city is required.';

    const normState = normalizeState(payload.BILLSTATE);
    if (!normState) {
      errors.BILLSTATE = 'Billing state is required (e.g. AZ or Arizona).';
    } else if (!/^[A-Za-z]{2}$/.test(normState)) {
      errors.BILLSTATE = 'Billing state could not be resolved to a 2-letter state code.';
    }

    if (!payload.BILLZIP || !String(payload.BILLZIP).trim()) {
      errors.BILLZIP = 'Billing ZIP / Postal code is required.';
    } else if (!/^\d{5}(-\d{4})?$/.test(String(payload.BILLZIP).trim())) {
      errors.BILLZIP = 'Billing ZIP must be 5 digits (e.g., 85032) or 5+4 format.';
    }

    const normCountry = normalizeCountry(payload.BILLCOUNTRY);
    if (!normCountry) {
      errors.BILLCOUNTRY = 'Billing country code is required (e.g. US or United States).';
    } else if (!/^[A-Za-z]{2}$/.test(normCountry)) {
      errors.BILLCOUNTRY = 'Billing country could not be resolved to a 2-letter country code.';
    }

    // 4. Phone Validation (with auto-splitting 10-digit phone numbers)
    const phone = normalizePhone(payload.HOMEAREA, payload.HOMEPHONE);
    if (!phone.homeArea) {
      errors.HOMEAREA = 'Phone area code is required.';
    } else if (!/^\d{3}$/.test(phone.homeArea)) {
      errors.HOMEAREA = 'Area code must be exactly 3 numeric digits.';
    }

    if (!phone.homePhone) {
      errors.HOMEPHONE = 'Phone number is required.';
    } else if (!/^\d{7}$/.test(phone.homePhone)) {
      errors.HOMEPHONE = 'Phone number must be exactly 7 numeric digits.';
    }

    // 5. Payment Method & Details Validation
    const validPayMethods = ['CH', 'VS', 'MC', 'DS', 'AX'];
    if (!payload.PAYMETHOD || !String(payload.PAYMETHOD).trim()) {
      errors.PAYMETHOD = 'Payment method code is required.';
    } else {
      const paymethod = String(payload.PAYMETHOD).toUpperCase().trim();
      if (!validPayMethods.includes(paymethod)) {
        errors.PAYMETHOD = `Invalid Payment Method. Must be one of: ${validPayMethods.join(', ')}.`;
      } else if (disabledPayMethods.includes(paymethod)) {
        errors.PAYMETHOD = `Payment Method "${paymethod}" is currently disabled for this workflow by Administrator settings.`;
      } else if (paymethod === 'CH') {
        if (!payload.ACCTNUM || !String(payload.ACCTNUM).trim()) {
          errors.ACCTNUM = 'Bank account number is required for ACH payments.';
        } else if (!/^\d{4,17}$/.test(String(payload.ACCTNUM).trim())) {
          errors.ACCTNUM = 'Bank account number must be between 4 and 17 numeric digits.';
        }

        if (!payload.ROUTENUM || !String(payload.ROUTENUM).trim()) {
          errors.ROUTENUM = '9-digit bank routing number is required for ACH.';
        } else if (strictChecksum && !isValidABARouting(String(payload.ROUTENUM).trim())) {
          errors.ROUTENUM = 'Invalid bank routing number. Must pass Federal Reserve checksum.';
        } else if (!/^\d{9}$/.test(String(payload.ROUTENUM).trim())) {
          errors.ROUTENUM = 'Bank routing number must be exactly 9 numeric digits.';
        }
      } else if (['VS', 'MC', 'DS', 'AX'].includes(paymethod)) {
        if (!payload.CREDNUM || !String(payload.CREDNUM).trim()) {
          errors.CREDNUM = 'Credit card number is required.';
        } else {
          const cardDigits = String(payload.CREDNUM).replace(/\D/g, '');
          if (strictChecksum && !isValidLuhn(cardDigits)) {
            errors.CREDNUM = 'Invalid card number. Failed Luhn checksum algorithm validation.';
          } else if (strictChecksum) {
            const detected = detectCardBrand(cardDigits);
            if (detected !== 'UNKNOWN' && detected !== paymethod) {
              errors.CREDNUM = `Card number prefix matches ${detected}, but selected Payment Method is ${paymethod}. Please align card brand with Payment Method.`;
            }
          }
        }

        // Expiration Date (MMYY format and MM range check 01-12)
        if (!payload.CREDEXP || !String(payload.CREDEXP).trim()) {
          errors.CREDEXP = 'Expiration date (MMYY) is required.';
        } else {
          const normExp = normalizeCardExp(payload.CREDEXP);
          if (!/^(0[1-9]|1[0-2])\d{2}$/.test(normExp)) {
            errors.CREDEXP = 'Expiration date must be 4 digits (MMYY) with a valid month (01-12).';
          }
        }

        // CVV Validation
        if (!payload.CVV2 || !String(payload.CVV2).trim()) {
          errors.CVV2 = 'CVV security code is required.';
        } else {
          const cvvStr = String(payload.CVV2).trim();
          if (!/^\d{3,4}$/.test(cvvStr)) {
            errors.CVV2 = 'CVV security code must be 3 or 4 numeric digits.';
          }
        }
      }
    }

    // 6. Campaign & Product Identifiers
    if (!payload.PRODID || !String(payload.PRODID).trim()) errors.PRODID = 'Product ID is required.';
    if (!payload.PROMOID || !String(payload.PROMOID).trim()) errors.PROMOID = 'Promotion ID is required.';
    if (!payload.COMPANYID || !String(payload.COMPANYID).trim()) errors.COMPANYID = 'Company ID is required.';
    if (!payload.SOURCEID || !String(payload.SOURCEID).trim()) errors.SOURCEID = 'Traffic source ID is required.';

    return {
      valid: Object.keys(errors).length === 0,
      errors: Object.keys(errors).length > 0 ? errors : undefined,
    };
  }

  public transform(payload: Record<string, any>): Record<string, any> {
    const firstName = String(payload.FIRSTNAME || '').trim();
    const lastName = String(payload.LASTNAME || '').trim();
    const rawBillingName = String(payload.BILLINGNAME || '').trim();
    const billingName = rawBillingName || `${firstName} ${lastName}`.trim();
    const phone = normalizePhone(payload.HOMEAREA, payload.HOMEPHONE);
    const paymethod = String(payload.PAYMETHOD || '').toUpperCase().trim();
    const isAch = paymethod === 'CH';

    return {
      FIRSTNAME: firstName,
      LASTNAME: lastName,
      BILLINGNAME: billingName,
      EMAIL: String(payload.EMAIL || '').toLowerCase().trim(),
      HOMEAREA: phone.homeArea,
      HOMEPHONE: phone.homePhone,
      BILLADDR1: String(payload.BILLADDR1 || '').trim(),
      BILLADDR2: String(payload.BILLADDR2 || '').trim(),
      BILLCITY: String(payload.BILLCITY || '').trim(),
      BILLSTATE: normalizeState(payload.BILLSTATE),
      BILLZIP: String(payload.BILLZIP || '').trim(),
      BILLCOUNTRY: normalizeCountry(payload.BILLCOUNTRY),
      PAYMETHOD: paymethod,
      ACCTNUM: isAch && payload.ACCTNUM ? String(payload.ACCTNUM).trim() : undefined,
      ROUTENUM: isAch && payload.ROUTENUM ? String(payload.ROUTENUM).trim() : undefined,
      CREDNUM: !isAch && payload.CREDNUM ? String(payload.CREDNUM).replace(/\D/g, '') : undefined,
      CREDEXP: !isAch && payload.CREDEXP ? normalizeCardExp(payload.CREDEXP) : undefined,
      CVV2: !isAch && payload.CVV2 ? String(payload.CVV2).trim() : undefined,
      PRODID: String(payload.PRODID || '').trim(),
      PROMOID: String(payload.PROMOID || '').trim(),
      COMPANYID: String(payload.COMPANYID || '').trim(),
      SOURCEID: String(payload.SOURCEID || '').trim(),
      TRACKINGID: payload.TRACKINGID || crypto.randomUUID(),
      RETNUM: payload.RETNUM || undefined,
      SALESID: payload.SALESID || undefined,
      ORDERSOURCE: payload.ORDERSOURCE || 'API',
    };
  }

  public async execute(context: ExecutionContext): Promise<ExecutionResult> {
    const startTime = Date.now();
    const formattedPayload = this.transform(context.payload);
    const maskedForLogs = maskSensitiveObject(formattedPayload);

    console.log('\n==================================================');
    console.log('🚀 [IMPORT_SALE CREDIT CARD REQUEST DISPATCH]');
    console.log('Order ID:', context.orderId);
    console.log('Tracking ID:', formattedPayload.TRACKINGID);
    console.log('Endpoint: https://api.boilfrog.com/oms/xml-proxy/importSale');
    console.log('Masked Payload:', JSON.stringify(maskedForLogs, null, 2));
    console.log('==================================================\n');

    try {
      logger.info(`Sending Credit Card importSale API request for Order: ${context.orderId} [TrackingID: ${formattedPayload.TRACKINGID}]`);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const response = await fetch('https://api.boilfrog.com/oms/xml-proxy/importSale', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.importSaleApiToken}`,
        },
        body: JSON.stringify(formattedPayload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const durationMs = Date.now() - startTime;
      const rawText = await response.text();
      let rawData: any = {};

      try {
        rawData = JSON.parse(rawText);
      } catch {
        rawData = { rawText };
      }

      const responseRequestId = rawData?.meta?.requestId || `req-${Math.random().toString(36).substring(2, 15)}`;
      const parsed = this.parseResponse(rawData, response.status);

      console.log('\n==================================================');
      console.log('📥 [IMPORT_SALE CREDIT CARD GATEWAY RESPONSE RECEIVED]');
      console.log('HTTP Status:', response.status);
      console.log('Request ID:', responseRequestId);
      console.log('Parsed Order Status:', parsed.status);
      if (parsed.error) console.log('Error Details:', scrubPaymentDigits(parsed.error));
      console.log('==================================================\n');

      logger.info(`Received Credit Card importSale API response [HTTP ${response.status}] RequestId: ${responseRequestId}`);

      if (!response.ok) {
        return {
          success: false,
          status: parsed.status === 'VIOLATED' ? 'VIOLATED' : 'FAILED',
          externalReference: parsed.externalRef,
          rawResponse: rawData,
          errorDetails: scrubPaymentDigits(parsed.error || `HTTP ${response.status}: Payment Gateway returned an error`),
          durationMs,
          httpStatus: response.status,
          outcome: parsed.outcome || 'refused',
          doNotResend: parsed.doNotResend || false,
          gatewayEnvironment: 'live',
        };
      }

      return {
        success: parsed.status === 'SUCCESS',
        status: parsed.status,
        externalReference: parsed.externalRef,
        rawResponse: rawData,
        errorDetails: parsed.error ? scrubPaymentDigits(parsed.error) : undefined,
        durationMs,
        httpStatus: response.status,
        outcome: parsed.status === 'SUCCESS' ? 'created' : 'refused',
        doNotResend: false,
        gatewayEnvironment: 'live',
      };
    } catch (error: any) {
      const durationMs = Date.now() - startTime;
      const errorMessage = error.name === 'AbortError' ? 'ImportSale gateway connection timed out (15s).' : error.message;

      console.error('\n==================================================');
      console.error('💥 [IMPORT_SALE CREDIT CARD GATEWAY ERROR]');
      console.error('Error Message:', scrubPaymentDigits(errorMessage));
      console.error('==================================================\n');

      logger.error(`ImportSale Credit Card Execution Failed for Order ${context.orderId}: ${scrubPaymentDigits(errorMessage)}`);

      return {
        success: false,
        status: 'FAILED',
        rawResponse: { error: scrubPaymentDigits(errorMessage), timestamp: new Date().toISOString() },
        errorDetails: `Upstream gateway error: ${scrubPaymentDigits(errorMessage)}`,
        durationMs,
        httpStatus: 504,
        outcome: 'unknown',
        doNotResend: error.name === 'AbortError',
        gatewayEnvironment: 'live',
      };
    }
  }

  public parseResponse(
    rawResponse: Record<string, any>,
    httpStatus?: number
  ): {
    status: OrderStatus;
    externalRef?: string;
    error?: string;
    outcome?: 'created' | 'duplicate' | 'refused' | 'unknown';
    doNotResend?: boolean;
  } {
    if (!rawResponse || typeof rawResponse !== 'object') {
      return { status: 'FAILED', error: 'Empty or invalid response received from gateway.', outcome: 'unknown' };
    }

    const attr = rawResponse?.data?.attributes || rawResponse?.data || rawResponse?.attributes || rawResponse || {};
    const rawResult = (attr?.result || attr?.status || rawResponse?.result || rawResponse?.status || '').toString().toUpperCase();
    const resultCode = attr?.resultcode ?? rawResponse?.resultcode;
    const message = attr?.message || rawResponse?.message || '';
    const gatewayDataId = rawResponse?.data?.id;
    const orderId =
      gatewayDataId !== undefined && gatewayDataId !== null
        ? gatewayDataId
        : attr?.orderid || attr?.reference || rawResponse?.orderid || rawResponse?.reference || '';

    if (
      rawResult === 'APPROVE' ||
      rawResult === 'APPROVED' ||
      rawResult === 'OK' ||
      rawResult === 'SUCCESS' ||
      resultCode === 100 ||
      rawResponse?.success === true
    ) {
      return {
        status: 'SUCCESS',
        externalRef: String(orderId || ''),
        outcome: 'created',
        doNotResend: false,
      };
    }

    if (httpStatus === 409) {
      return {
        status: 'VIOLATED',
        error: message || rawResponse?.errors?.[0]?.detail || 'Duplicate order rejected by gateway.',
        outcome: 'duplicate',
        doNotResend: true,
      };
    }

    if (
      rawResult === 'RECYCLE' ||
      rawResult === 'RESEND' ||
      rawResult === 'DEAD' ||
      rawResult === 'DECLINE' ||
      rawResult === 'DECLINED'
    ) {
      return {
        status: 'DECLINED',
        externalRef: String(orderId || ''),
        error: message ? `Transaction declined (${rawResult}): ${message}` : `Transaction declined with result code: ${rawResult}`,
        outcome: 'refused',
        doNotResend: false,
      };
    }

    if (Array.isArray(rawResponse?.errors) && rawResponse.errors.length > 0) {
      const errItem = rawResponse.errors[0];
      const errDetail = errItem?.detail || errItem?.title || 'Upstream gateway error';
      return {
        status: 'FAILED',
        error: `Gateway Error [${errItem?.code || errItem?.status || 'ERROR'}]: ${errDetail}`,
        outcome: 'refused',
        doNotResend: false,
      };
    }

    if (message) {
      return {
        status: rawResult === 'ERROR' ? 'FAILED' : 'DECLINED',
        externalRef: String(orderId || ''),
        error: message,
        outcome: 'refused',
        doNotResend: false,
      };
    }

    if (rawResponse?.rawText) {
      return {
        status: 'FAILED',
        error: `Gateway Response Text: ${rawResponse.rawText}`,
        outcome: 'unknown',
      };
    }

    return {
      status: 'FAILED',
      error: `Gateway returned status: ${rawResult || 'UNKNOWN'}`,
      outcome: 'unknown',
    };
  }
}
