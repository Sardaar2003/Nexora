import {
  IOrderPlugin,
  FormFieldDefinition,
  ExecutionContext,
  ExecutionResult,
  PluginRuntimeConfig,
} from './IOrderPlugin.js';
import { OrderExecutionOutcome, OrderStatus } from '../models/Order.js';
import { IPluginFeatureFlags, IProductItem } from '../models/PluginConfig.js';
import { logger } from '../utils/logger.js';
import { resolveOrder360Config } from '../config/env.js';
import { maskSensitiveObject } from '../utils/masking.js';
import {
  isValidABARouting,
  isValidLuhn,
  detectCardBrand,
  normalizeState,
  normalizeCountry,
  normalizePhone10Digit,
  normalizeCardExp,
  truncateField,
  scrubPaymentDigits,
} from '../utils/validationHelpers.js';

/**
 * Exact Order360 importSale API Guide v2.2 (22 November 2026) allowed field set
 * and non-payment text max lengths. Any unlisted field triggers 400 UNKNOWN_FIELD.
 */
const ORDER360_TEXT_MAX_LENGTHS: Record<string, number> = {
  PRODID: 8,
  FIRSTNAME: 25,
  LASTNAME: 25,
  MI: 1,
  BILLINGNAME: 66,
  EMAIL: 200,
  HOMEAREA: 3,
  HOMEPHONE: 10,
  CELLAREA: 3,
  CELLPHONE: 10,
  WORKAREA: 3,
  WORKPHONE: 10,
  BILLADDR1: 35,
  BILLADDR2: 35,
  BILLCITY: 35,
  BILLSTATE: 2,
  BILLZIP: 10,
  BILLCOUNTRY: 2,
  SHIPFNAME: 25,
  SHIPLNAME: 25,
  SHIPADDR1: 35,
  SHIPADDR2: 35,
  SHIPCITY: 35,
  SHIPSTATE: 2,
  SHIPZIP: 10,
  SHIPCOUNTRY: 2,
  SOURCEID: 25,
  SALESID: 30,
  ORDERSOURCE: 16,
  TRACKINGID: 60,
  VERIFYID: 30,
  RETNUM: 25,
  IPADDR: 45,
  SESSIONID: 100,
};

const ORDER360_ALLOWED_FIELDS = new Set<string>([
  'COMPANYID',
  'PRODID',
  'FIRSTNAME',
  'LASTNAME',
  'MI',
  'BILLINGNAME',
  'EMAIL',
  'HOMEPHONE',
  'HOMEAREA',
  'CELLAREA',
  'CELLPHONE',
  'WORKAREA',
  'WORKPHONE',
  'BILLADDR1',
  'BILLADDR2',
  'BILLCITY',
  'BILLSTATE',
  'BILLZIP',
  'BILLCOUNTRY',
  'SHIPFNAME',
  'SHIPLNAME',
  'SHIPADDR1',
  'SHIPADDR2',
  'SHIPCITY',
  'SHIPSTATE',
  'SHIPZIP',
  'SHIPCOUNTRY',
  'PAYMETHOD',
  'ROUTENUM',
  'ACCTNUM',
  'CREDNUM',
  'CREDEXP',
  'CVV2',
  'SOURCEID',
  'SALESID',
  'ORDERSOURCE',
  'TRACKINGID',
  'VERIFYID',
  'RETNUM',
  'IPADDR',
  'SESSIONID',
]);

export class Type_ImportSaleACHPlugin implements IOrderPlugin {
  public typeId = 'TYPE_IMPORT_SALE_ACH';
  public name = 'ImportSale — ACH / Checking Account';
  public category = 'Sales & Payment Gateway';
  public description =
    'Order360 v2.2 ACH / Checking Account execution workflow with ABA routing validation, Test/Live environment switching, strict field allowlisting, and 502 Do-Not-Resend protection.';
  public icon = 'Landmark';
  public requiresApproval = false;
  public paymentChannel: 'CARD' | 'ACH' = 'ACH';
  public gatewayHost = resolveOrder360Config().host;
  public supportsEnvironmentSwitch = true;
  public usesPromoId = false;

  public defaultEnabled = true;
  public defaultFeatureFlags: Required<IPluginFeatureFlags> = {
    environment: 'test',
    emailVerificationGate: true,
    productCatalogSelector: true,
    duplicatePolicyGuard: true,
    strictChecksumValidation: true,
    blockAmbiguousRetry: true,
    autoTruncateTextFields: true,
  };

  // Core ACH fields active by default; extended v2.2 & optional card fields preserved & toggleable in Admin Control Panel
  public defaultDisabledFields: string[] = [
    'MI',
    'HOMEAREA',
    'CELLAREA',
    'CELLPHONE',
    'WORKAREA',
    'WORKPHONE',
    'SHIPFNAME',
    'SHIPLNAME',
    'SHIPADDR1',
    'SHIPADDR2',
    'SHIPCITY',
    'SHIPSTATE',
    'SHIPZIP',
    'SHIPCOUNTRY',
    'IPADDR',
    'SESSIONID',
    'CREDNUM',
    'CREDEXP',
    'CVV2',
  ];

  public defaultDisabledOptions: Record<string, string[]> = {
    PAYMETHOD: ['VS', 'MC', 'DS', 'AX'],
  };

  public defaultFixedFields: Record<string, string> = {
    PAYMETHOD: 'CH',
    COMPANYID: '233',
    SOURCEID: 'GGS',
    ORDERSOURCE: 'API',
  };

  public defaultProducts: IProductItem[] = [
    { id: 'ach-prod-1', name: 'Protection ($19.90 · 4-Day Delay)', prodId: 'PROT1990', companyId: '233', promoId: '', enabled: true },
    { id: 'ach-prod-2', name: 'Health ($24.90 · Trial)', prodId: 'HLTH2490', companyId: '233', promoId: '', enabled: true },
  ];

  public formSchema: FormFieldDefinition[] = [
    // Customer & Contact
    { name: 'FIRSTNAME', label: 'First Name', type: 'text', required: true, maxLength: 25, placeholder: 'Sample', section: 'customer' },
    { name: 'LASTNAME', label: 'Last Name', type: 'text', required: true, maxLength: 25, placeholder: 'Customer', section: 'customer' },
    { name: 'MI', label: 'Middle Initial (Optional)', type: 'text', required: false, maxLength: 1, placeholder: 'A', section: 'customer' },
    { name: 'BILLINGNAME', label: 'Name on Bank Account (Recommended)', type: 'text', required: false, maxLength: 66, placeholder: 'Sample Customer', section: 'customer' },
    { name: 'EMAIL', label: 'Email Address (Recommended)', type: 'text', required: false, maxLength: 200, placeholder: 'jane@company.com', section: 'customer', helpText: 'Used for receipt, welcome email, and duplicate check' },
    { name: 'HOMEPHONE', label: 'Phone Number (10 Digits — Recommended)', type: 'text', required: false, maxLength: 10, placeholder: '5125550100', section: 'customer', helpText: 'Send all 10 digits here, or enable HOMEAREA for 3+7 split' },
    { name: 'HOMEAREA', label: 'Phone Area Code (3 Digits — Optional)', type: 'text', required: false, maxLength: 3, placeholder: '512', section: 'customer' },
    { name: 'CELLAREA', label: 'Cell Area Code (Optional)', type: 'text', required: false, maxLength: 3, placeholder: '512', section: 'customer' },
    { name: 'CELLPHONE', label: 'Cell Phone (Optional)', type: 'text', required: false, maxLength: 10, placeholder: '5550101', section: 'customer' },
    { name: 'WORKAREA', label: 'Work Area Code (Optional)', type: 'text', required: false, maxLength: 3, placeholder: '512', section: 'customer' },
    { name: 'WORKPHONE', label: 'Work Phone (Optional)', type: 'text', required: false, maxLength: 10, placeholder: '5550102', section: 'customer' },

    // Billing Address
    { name: 'BILLADDR1', label: 'Billing Street Address (Recommended)', type: 'text', required: false, maxLength: 35, placeholder: '123 Main Street', section: 'billing' },
    { name: 'BILLADDR2', label: 'Billing Address Line 2 (Optional)', type: 'text', required: false, maxLength: 35, placeholder: 'Apt 4', section: 'billing' },
    { name: 'BILLCITY', label: 'Billing City (Recommended)', type: 'text', required: false, maxLength: 35, placeholder: 'Austin', section: 'billing' },
    { name: 'BILLSTATE', label: 'Billing State (2-Letter — Recommended)', type: 'text', required: false, maxLength: 2, placeholder: 'TX', section: 'billing' },
    { name: 'BILLZIP', label: 'Billing ZIP Code (Recommended)', type: 'text', required: false, maxLength: 10, placeholder: '78701', section: 'billing' },
    { name: 'BILLCOUNTRY', label: 'Billing Country (2-Letter — Optional)', type: 'text', required: false, maxLength: 2, placeholder: 'US', section: 'billing' },

    // Optional Shipping Address (Order360 v2.2 extended fields — hidden by default, toggleable)
    { name: 'SHIPFNAME', label: 'Shipping First Name', type: 'text', required: false, maxLength: 25, placeholder: 'Sample', section: 'shipping' },
    { name: 'SHIPLNAME', label: 'Shipping Last Name', type: 'text', required: false, maxLength: 25, placeholder: 'Customer', section: 'shipping' },
    { name: 'SHIPADDR1', label: 'Shipping Street Address', type: 'text', required: false, maxLength: 35, placeholder: '123 Main Street', section: 'shipping' },
    { name: 'SHIPADDR2', label: 'Shipping Address Line 2', type: 'text', required: false, maxLength: 35, placeholder: 'Suite 200', section: 'shipping' },
    { name: 'SHIPCITY', label: 'Shipping City', type: 'text', required: false, maxLength: 35, placeholder: 'Austin', section: 'shipping' },
    { name: 'SHIPSTATE', label: 'Shipping State', type: 'text', required: false, maxLength: 2, placeholder: 'TX', section: 'shipping' },
    { name: 'SHIPZIP', label: 'Shipping ZIP Code', type: 'text', required: false, maxLength: 10, placeholder: '78701', section: 'shipping' },
    { name: 'SHIPCOUNTRY', label: 'Shipping Country', type: 'text', required: false, maxLength: 2, placeholder: 'US', section: 'shipping' },

    // Payment Details (ACH Checking default; Card options toggleable by Admin)
    {
      name: 'PAYMETHOD',
      label: 'Payment Method',
      type: 'select',
      required: true,
      section: 'payment',
      options: [
        { label: 'ACH / Checking Account (CH)', value: 'CH' },
        { label: 'Visa (VS)', value: 'VS' },
        { label: 'Mastercard (MC)', value: 'MC' },
        { label: 'American Express (AX)', value: 'AX' },
        { label: 'Discover (DS)', value: 'DS' },
      ],
    },
    { name: 'ROUTENUM', label: 'Bank Routing Number (9 Digits)', type: 'text', required: false, maxLength: 9, placeholder: '021000021', section: 'payment', helpText: 'Exactly 9 digits (Federal Reserve ABA checksum)' },
    { name: 'ACCTNUM', label: 'Bank Account Number (ACH)', type: 'password', required: false, masked: true, maxLength: 17, placeholder: '1234567890', section: 'payment', helpText: 'Digits only (max 17). Leading zeros preserved.' },
    // Optional Card fields (disabled by default; toggleable in Admin if using Order360 for cards)
    { name: 'CREDNUM', label: 'Credit Card Number', type: 'password', required: false, masked: true, maxLength: 16, section: 'payment' },
    { name: 'CREDEXP', label: 'Card Expiration (MMYY)', type: 'text', required: false, maxLength: 4, placeholder: '0828', section: 'payment' },
    { name: 'CVV2', label: 'CVV Security Code', type: 'password', required: false, masked: true, maxLength: 4, section: 'payment' },

    // Order360 Product, Promotion & Tracking
    { name: 'COMPANYID', label: 'Product Number (COMPANYID)', type: 'text', required: true, placeholder: '233', section: 'tracking', helpText: 'Product number from your Order360 Account Sheet' },
    { name: 'PRODID', label: 'Promotion Code (PRODID)', type: 'text', required: true, maxLength: 8, placeholder: 'PROT1990', section: 'tracking', helpText: 'Promotion code from your Order360 Account Sheet (max 8 chars)' },
    { name: 'SOURCEID', label: 'Centre Code — Level 1 (SOURCEID)', type: 'text', required: true, maxLength: 25, placeholder: 'GGS', section: 'tracking', helpText: 'Required Level 1 centre code from Account Sheet' },
    { name: 'SALESID', label: 'Agent Name / Code — Level 2 (Recommended)', type: 'text', required: false, maxLength: 30, placeholder: 'Jane Smith', section: 'tracking', helpText: 'Auto-populated with logged-in rep name (consistent spelling, max 30 chars)' },
    { name: 'ORDERSOURCE', label: 'Origin Channel — Level 3 (ORDERSOURCE)', type: 'text', required: false, maxLength: 16, placeholder: 'API', section: 'tracking', helpText: 'Fixed to API per Account Sheet (letters, digits, _ and - only, max 16)' },
    { name: 'TRACKINGID', label: 'Tracking Reference UUID (Autogenerated)', type: 'text', required: false, maxLength: 60, placeholder: 'Autogenerated UUID', section: 'tracking' },
    { name: 'VERIFYID', label: 'Verifier / QA Rep ID (Optional)', type: 'text', required: false, maxLength: 30, placeholder: 'QA-07', section: 'tracking' },
    { name: 'RETNUM', label: 'Call Recording Filename (Optional)', type: 'text', required: false, maxLength: 25, placeholder: 'rec-88213.mp3', section: 'tracking' },
    { name: 'IPADDR', label: 'Customer IP Address (Online Sales)', type: 'text', required: false, maxLength: 45, placeholder: '203.0.113.10', section: 'tracking' },
    { name: 'SESSIONID', label: 'Online Session ID (Optional)', type: 'text', required: false, maxLength: 100, placeholder: 'sess_abc123', section: 'tracking' },
  ];

  public validate(
    payload: Record<string, any>,
    runtimeConfig?: PluginRuntimeConfig
  ): { valid: boolean; errors?: Record<string, string> } {
    const errors: Record<string, string> = {};
    const strictChecksum = runtimeConfig?.featureFlags?.strictChecksumValidation ?? true;
    const disabledPayMethods = runtimeConfig?.disabledOptions?.PAYMETHOD || [];

    // 1. Order360 v2.2 Strictly Required Fields
    if (!payload.COMPANYID || !String(payload.COMPANYID).trim()) {
      errors.COMPANYID = 'Product number (COMPANYID) is required.';
    }
    if (!payload.PRODID || !String(payload.PRODID).trim()) {
      errors.PRODID = 'Promotion code (PRODID) is required.';
    } else if (String(payload.PRODID).trim().length > 8) {
      errors.PRODID = 'Promotion code (PRODID) cannot exceed 8 characters.';
    }
    if (!payload.FIRSTNAME || !String(payload.FIRSTNAME).trim()) {
      errors.FIRSTNAME = 'Customer first name is required.';
    }
    if (!payload.LASTNAME || !String(payload.LASTNAME).trim()) {
      errors.LASTNAME = 'Customer last name is required.';
    }
    if (!payload.SOURCEID || !String(payload.SOURCEID).trim()) {
      errors.SOURCEID = 'Level 1 centre code (SOURCEID) is required.';
    }

    // 2. Recommended / Optional Fields (validated when provided)
    if (payload.EMAIL && String(payload.EMAIL).trim()) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(payload.EMAIL).trim())) {
        errors.EMAIL = 'Invalid email address format (e.g. jane@company.com).';
      }
    }

    if (payload.HOMEPHONE && String(payload.HOMEPHONE).trim()) {
      const hasArea = Boolean(payload.HOMEAREA && String(payload.HOMEAREA).trim());
      const phoneDigits = String(payload.HOMEPHONE).replace(/\D/g, '');
      const clean10 = normalizePhone10Digit(payload.HOMEAREA, payload.HOMEPHONE);
      if (hasArea) {
        const areaDigits = String(payload.HOMEAREA).replace(/\D/g, '');
        if (!/^\d{3}$/.test(areaDigits)) {
          errors.HOMEAREA = 'Area code must be exactly 3 numeric digits.';
        }
        if (!/^\d{7}$/.test(phoneDigits) && clean10.length !== 10) {
          errors.HOMEPHONE = 'Phone number must be 7 digits (with 3-digit area code) or 10 digits total.';
        }
      } else if (clean10.length !== 10) {
        errors.HOMEPHONE = 'Phone number must be 10 numeric digits (e.g. 5125550100).';
      }
    }

    if (payload.BILLSTATE && String(payload.BILLSTATE).trim()) {
      const normState = normalizeState(payload.BILLSTATE);
      if (!/^[A-Za-z]{2}$/.test(normState)) {
        errors.BILLSTATE = 'Billing state must be a valid 2-letter US state code.';
      }
    }

    if (payload.BILLZIP && String(payload.BILLZIP).trim()) {
      if (!/^\d{5}(-\d{4})?$/.test(String(payload.BILLZIP).trim())) {
        errors.BILLZIP = 'Billing ZIP must be 5 digits (78701) or 5+4 format (78701-1234).';
      }
    }

    if (payload.BILLCOUNTRY && String(payload.BILLCOUNTRY).trim()) {
      const normCountry = normalizeCountry(payload.BILLCOUNTRY);
      if (!/^[A-Za-z]{2}$/.test(normCountry)) {
        errors.BILLCOUNTRY = 'Billing country must be a valid 2-letter ISO code (e.g. US).';
      }
    }

    if (payload.ORDERSOURCE && String(payload.ORDERSOURCE).trim()) {
      const osVal = String(payload.ORDERSOURCE).trim();
      if (!/^[A-Za-z0-9_-]{1,16}$/.test(osVal)) {
        errors.ORDERSOURCE = 'ORDERSOURCE allows letters, digits, _ and - only (max 16 chars).';
      }
    }

    // 3. Payment Method & Strict Payment Field Validation (NEVER shorten payment digits!)
    const validPayMethods = ['CH', 'VS', 'MC', 'AX', 'DS'];
    const paymethod = String(payload.PAYMETHOD || 'CH').toUpperCase().trim();
    if (!validPayMethods.includes(paymethod)) {
      errors.PAYMETHOD = `Invalid PAYMETHOD. Must be one of: ${validPayMethods.join(', ')}.`;
    } else if (disabledPayMethods.includes(paymethod)) {
      errors.PAYMETHOD = `Payment Method "${paymethod}" is currently disabled for this workflow by Administrator settings.`;
    } else if (paymethod === 'CH') {
      const rawRoute = String(payload.ROUTENUM || '').trim();
      if (!rawRoute) {
        errors.ROUTENUM = 'Bank routing number (9 digits) is required for ACH checking sales.';
      } else if (!/^\d{9}$/.test(rawRoute)) {
        errors.ROUTENUM = 'Bank routing number must be exactly 9 numeric digits (never shorten or pad).';
      } else if (strictChecksum && !isValidABARouting(rawRoute)) {
        errors.ROUTENUM = 'Invalid routing number. Failed Federal Reserve 9-digit ABA checksum.';
      }

      const rawAcct = String(payload.ACCTNUM || '').trim();
      if (!rawAcct) {
        errors.ACCTNUM = 'Bank account number is required for ACH checking sales.';
      } else if (!/^\d+$/.test(rawAcct)) {
        errors.ACCTNUM = 'Bank account number must contain digits only.';
      } else if (rawAcct.length < 4 || rawAcct.length > 17) {
        errors.ACCTNUM = 'Bank account number must be between 4 and 17 numeric digits (never shorten).';
      }
    } else {
      // Card validation if Admin enabled card methods on Order360
      const rawCard = String(payload.CREDNUM || '').replace(/\D/g, '');
      if (!rawCard) {
        errors.CREDNUM = 'Card number is required for card payment methods.';
      } else if (rawCard.length > 16) {
        errors.CREDNUM = 'Card number cannot exceed 16 digits (never shorten).';
      } else if (strictChecksum && !isValidLuhn(rawCard)) {
        errors.CREDNUM = 'Invalid card number. Failed Luhn checksum validation.';
      } else if (strictChecksum) {
        const detected = detectCardBrand(rawCard);
        if (detected !== 'UNKNOWN' && detected !== paymethod) {
          errors.CREDNUM = `Card prefix matches ${detected}, but selected PAYMETHOD is ${paymethod}.`;
        }
      }

      const normExp = normalizeCardExp(payload.CREDEXP);
      if (!normExp) {
        errors.CREDEXP = 'Card expiry (MMYY) is required.';
      } else if (!/^(0[1-9]|1[0-2])\d{2}$/.test(normExp)) {
        errors.CREDEXP = 'Card expiry must be 4 digits in MMYY format.';
      }

      const cvv = String(payload.CVV2 || '').trim();
      if (!cvv) {
        errors.CVV2 = 'CVV2 security code is required.';
      } else if (!/^\d{3,4}$/.test(cvv)) {
        errors.CVV2 = 'CVV2 must be 3 or 4 numeric digits.';
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors: Object.keys(errors).length > 0 ? errors : undefined,
    };
  }

  public transform(
    payload: Record<string, any>,
    runtimeConfig?: PluginRuntimeConfig
  ): Record<string, any> {
    const autoTruncate = runtimeConfig?.featureFlags?.autoTruncateTextFields ?? true;
    const disabledSet = new Set<string>(runtimeConfig?.disabledFields || []);
    const paymethod = String(payload.PAYMETHOD || 'CH').toUpperCase().trim();
    const isAch = paymethod === 'CH';

    const cleanText = (key: string, val: any): string => {
      const str = String(val ?? '').trim();
      if (!str) return '';
      const maxLen = ORDER360_TEXT_MAX_LENGTHS[key];
      return autoTruncate && maxLen ? truncateField(str, maxLen) : str;
    };

    const firstName = cleanText('FIRSTNAME', payload.FIRSTNAME);
    const lastName = cleanText('LASTNAME', payload.LASTNAME);
    const billingNameRaw = cleanText('BILLINGNAME', payload.BILLINGNAME);
    const billingName = billingNameRaw || cleanText('BILLINGNAME', `${firstName} ${lastName}`.trim());

    // Normalize phone: prefer 10-digit HOMEPHONE unless Admin explicitly enabled HOMEAREA + 7-digit split
    let outHomeArea = '';
    let outHomePhone = '';
    const hasExplicitArea = !disabledSet.has('HOMEAREA') && Boolean(String(payload.HOMEAREA || '').trim());
    if (hasExplicitArea) {
      outHomeArea = String(payload.HOMEAREA).replace(/\D/g, '').slice(0, 3);
      const rawPhoneDigits = String(payload.HOMEPHONE || '').replace(/\D/g, '');
      outHomePhone = rawPhoneDigits.length === 10 ? rawPhoneDigits.slice(3, 10) : rawPhoneDigits.slice(0, 7);
    } else if (payload.HOMEPHONE || payload.HOMEAREA) {
      const combined10 = normalizePhone10Digit(payload.HOMEAREA, payload.HOMEPHONE);
      if (combined10) outHomePhone = combined10.slice(0, 10);
    }

    const candidate: Record<string, string | undefined> = {
      COMPANYID: String(payload.COMPANYID || '').trim(),
      PRODID: cleanText('PRODID', payload.PRODID),
      FIRSTNAME: firstName,
      LASTNAME: lastName,
      MI: cleanText('MI', payload.MI),
      BILLINGNAME: billingName,
      EMAIL: cleanText('EMAIL', String(payload.EMAIL || '').toLowerCase()),
      HOMEAREA: outHomeArea || undefined,
      HOMEPHONE: outHomePhone || undefined,
      CELLAREA: payload.CELLAREA ? String(payload.CELLAREA).replace(/\D/g, '').slice(0, 3) : undefined,
      CELLPHONE: payload.CELLPHONE ? String(payload.CELLPHONE).replace(/\D/g, '').slice(0, 10) : undefined,
      WORKAREA: payload.WORKAREA ? String(payload.WORKAREA).replace(/\D/g, '').slice(0, 3) : undefined,
      WORKPHONE: payload.WORKPHONE ? String(payload.WORKPHONE).replace(/\D/g, '').slice(0, 10) : undefined,
      BILLADDR1: cleanText('BILLADDR1', payload.BILLADDR1),
      BILLADDR2: cleanText('BILLADDR2', payload.BILLADDR2),
      BILLCITY: cleanText('BILLCITY', payload.BILLCITY),
      BILLSTATE: payload.BILLSTATE ? normalizeState(payload.BILLSTATE) : undefined,
      BILLZIP: cleanText('BILLZIP', payload.BILLZIP),
      BILLCOUNTRY: payload.BILLCOUNTRY ? normalizeCountry(payload.BILLCOUNTRY) : undefined,
      SHIPFNAME: cleanText('SHIPFNAME', payload.SHIPFNAME),
      SHIPLNAME: cleanText('SHIPLNAME', payload.SHIPLNAME),
      SHIPADDR1: cleanText('SHIPADDR1', payload.SHIPADDR1),
      SHIPADDR2: cleanText('SHIPADDR2', payload.SHIPADDR2),
      SHIPCITY: cleanText('SHIPCITY', payload.SHIPCITY),
      SHIPSTATE: payload.SHIPSTATE ? normalizeState(payload.SHIPSTATE) : undefined,
      SHIPZIP: cleanText('SHIPZIP', payload.SHIPZIP),
      SHIPCOUNTRY: payload.SHIPCOUNTRY ? normalizeCountry(payload.SHIPCOUNTRY) : undefined,
      PAYMETHOD: paymethod,
      // Payment digits are NEVER truncated and always kept as strings (preserving leading zeros)
      ROUTENUM: isAch && payload.ROUTENUM ? String(payload.ROUTENUM).trim() : undefined,
      ACCTNUM: isAch && payload.ACCTNUM ? String(payload.ACCTNUM).trim() : undefined,
      CREDNUM: !isAch && payload.CREDNUM ? String(payload.CREDNUM).replace(/\D/g, '') : undefined,
      CREDEXP: !isAch && payload.CREDEXP ? normalizeCardExp(payload.CREDEXP) : undefined,
      CVV2: !isAch && payload.CVV2 ? String(payload.CVV2).trim() : undefined,
      SOURCEID: cleanText('SOURCEID', payload.SOURCEID),
      SALESID: cleanText('SALESID', payload.SALESID),
      ORDERSOURCE: cleanText('ORDERSOURCE', payload.ORDERSOURCE),
      TRACKINGID: cleanText('TRACKINGID', payload.TRACKINGID || crypto.randomUUID()),
      VERIFYID: cleanText('VERIFYID', payload.VERIFYID),
      RETNUM: cleanText('RETNUM', payload.RETNUM),
      IPADDR: cleanText('IPADDR', payload.IPADDR),
      SESSIONID: cleanText('SESSIONID', payload.SESSIONID),
    };

    // Strict Order360 v2.2 flat string serialization: omit empty/null/undefined and block any unknown field
    const sanitized: Record<string, string> = {};
    for (const [k, v] of Object.entries(candidate)) {
      if (!ORDER360_ALLOWED_FIELDS.has(k)) continue;
      if (v === undefined || v === null || v === '') continue;
      sanitized[k] = String(v);
    }

    return sanitized;
  }

  public async execute(context: ExecutionContext): Promise<ExecutionResult> {
    const startTime = Date.now();
    const formattedPayload = this.transform(context.payload, context.runtimeConfig);
    const maskedForLogs = maskSensitiveObject(formattedPayload);
    const envChoice = context.runtimeConfig?.featureFlags?.environment;
    const o360 = resolveOrder360Config(envChoice);

    if (!o360.apiKey) {
      const missingVar = o360.env === 'live' ? 'ORDER360_LIVE_API_KEY' : 'ORDER360_TEST_API_KEY';
      const errMsg = `Order360 ${o360.env.toUpperCase()} API key is not configured on the server (${missingVar}).`;
      logger.error(`[ORDER360 ACH] ${errMsg}`);
      return {
        success: false,
        status: 'FAILED',
        rawResponse: { error_code: 'UNAUTHORIZED', message: errMsg },
        errorDetails: errMsg,
        durationMs: Date.now() - startTime,
        httpStatus: 401,
        outcome: 'refused',
        doNotResend: false,
        gatewayEnvironment: o360.env,
      };
    }

    console.log('\n==================================================');
    console.log(`🚀 [ORDER360 v2.2 ACH REQUEST DISPATCH] (${o360.env.toUpperCase()})`);
    console.log('Order ID:', context.orderId);
    console.log('Tracking ID:', formattedPayload.TRACKINGID);
    console.log('Endpoint:', o360.url);
    console.log('Masked Payload:', JSON.stringify(maskedForLogs, null, 2));
    console.log('==================================================\n');

    try {
      logger.info(
        `Sending Order360 v2.2 ACH importSale [${o360.env}] for Order: ${context.orderId} [TrackingID: ${formattedPayload.TRACKINGID}]`
      );

      // Order360 v2.2 mandates >= 30s client timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const response = await fetch(o360.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${o360.apiKey}`,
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

      const parsed = this.parseResponse(rawData, response.status);
      const responseRequestId = rawData?.meta?.requestId || 'N/A';

      console.log('\n==================================================');
      console.log(`📥 [ORDER360 v2.2 ACH RESPONSE RECEIVED] (${o360.env.toUpperCase()})`);
      console.log('HTTP Status:', response.status);
      console.log('Outcome:', parsed.outcome);
      console.log('Request ID:', responseRequestId);
      console.log('Do Not Resend:', parsed.doNotResend ? 'YES (AMBIGUOUS)' : 'No');
      if (parsed.externalRef) console.log('Order360 Order ID:', parsed.externalRef);
      if (parsed.error) console.log('Error Details:', parsed.error);
      console.log('==================================================\n');

      logger.info(
        `Received Order360 v2.2 response [HTTP ${response.status}] Outcome: ${parsed.outcome} RequestId: ${responseRequestId}`
      );

      return {
        success: parsed.outcome === 'created',
        status: parsed.status,
        externalReference: parsed.externalRef,
        rawResponse: rawData,
        errorDetails: parsed.error,
        durationMs,
        httpStatus: response.status,
        outcome: parsed.outcome,
        doNotResend: parsed.doNotResend,
        duplicateOrderId: parsed.duplicateOrderId,
        nextBillDate: parsed.nextBillDate,
        gatewayEnvironment: o360.env,
      };
    } catch (error: any) {
      const durationMs = Date.now() - startTime;
      const isTimeout = error?.name === 'AbortError' || error?.name === 'TimeoutError';
      const baseMsg = isTimeout
        ? 'Order360 gateway request timed out after 30s.'
        : scrubPaymentDigits(error?.message || 'Network connection dropped before response.');

      // Order360 v2.2 Page 10 & 12: No answer at all -> order MAY exist -> DO NOT RESEND!
      const warning = `${baseMsg} DO NOT RESEND — order may have been saved. Contact support@order360.io with TRACKINGID [${formattedPayload.TRACKINGID || 'N/A'}] and submission timestamp.`;

      console.error('\n==================================================');
      console.error('💥 [ORDER360 v2.2 AMBIGUOUS NETWORK/TIMEOUT ERROR — DO NOT RESEND]');
      console.error('Tracking ID:', formattedPayload.TRACKINGID);
      console.error('Message:', warning);
      console.error('==================================================\n');

      logger.error(`Order360 ACH Ambiguous Error for Order ${context.orderId}: ${warning}`);

      return {
        success: false,
        status: 'FAILED',
        rawResponse: { error: baseMsg, timestamp: new Date().toISOString() },
        errorDetails: warning,
        durationMs,
        httpStatus: 504,
        outcome: 'unknown',
        doNotResend: true,
        gatewayEnvironment: o360.env,
      };
    }
  }

  public parseResponse(
    rawResponse: Record<string, any>,
    httpStatus = 500
  ): {
    status: OrderStatus;
    externalRef?: string;
    error?: string;
    outcome: OrderExecutionOutcome;
    doNotResend: boolean;
    duplicateOrderId?: string;
    nextBillDate?: string;
  } {
    const data = rawResponse && typeof rawResponse === 'object' ? rawResponse : {};

    // 1. Success strictly requires HTTP 201 AND success === true (Guide Page 7 & 12)
    if (httpStatus === 201 && data.success === true) {
      const orderId = data.data?.id ?? data.data?.attributes?.orderid ?? '';
      const nextBillDate = data.data?.attributes?.nextbill;
      return {
        status: 'SUCCESS',
        externalRef: String(orderId),
        outcome: 'created',
        doNotResend: false,
        nextBillDate: nextBillDate ? String(nextBillDate) : undefined,
      };
    }

    // Extract reason across all 3 Order360 error response shapes (Page 8)
    const errObj = Array.isArray(data.errors) && data.errors.length > 0 ? data.errors[0] : null;
    const errCode = String(errObj?.code || data.error_code || '').trim();
    const rawDetail = String(
      errObj?.detail ??
        (data.message && data.error ? `${data.message}: ${data.error}` : data.message || data.error || data.rawText || '')
    );
    const reason = scrubPaymentDigits(rawDetail);

    // 2. Duplicate Order (HTTP 409) — active order already exists for email + promotion
    if (httpStatus === 409) {
      const dupId = String(data.meta?.duplicate?.orderId || '');
      const dupDate = data.meta?.duplicate?.date ? ` (${data.meta.duplicate.date})` : '';
      return {
        status: 'VIOLATED',
        externalRef: dupId || undefined,
        duplicateOrderId: dupId || undefined,
        error: reason || `Duplicate order: Order ${dupId || 'existing'} already exists${dupDate}. Do not resend.`,
        outcome: 'duplicate',
        doNotResend: true,
      };
    }

    // 3. Refused (nothing created — safe to fix & resend) per Order360 v2.2 Page 12 reference
    const isAmbiguous400 = /\[Q1IS|could not import/i.test(reason);
    const nothingCreated =
      ([400, 401, 403, 405, 429].includes(httpStatus) ||
        (httpStatus === 503 && data.error_code === 'AUTH_UNAVAILABLE')) &&
      !isAmbiguous400;

    if (nothingCreated) {
      const lowerReason = reason.toLowerCase();
      const isDeclined =
        (lowerReason.includes('payment validation failed') && !lowerReason.includes('validator unavailable')) ||
        lowerReason.includes('blocked bin') ||
        lowerReason.includes('do not honor') ||
        lowerReason.includes('insufficient funds') ||
        lowerReason.includes('pick up card');

      const prefix = errCode ? `[${errCode}] ` : `[HTTP ${httpStatus}] `;
      return {
        status: isDeclined ? 'DECLINED' : 'FAILED',
        error: `${prefix}${reason || 'Order refused by Order360 gateway.'}`,
        outcome: 'refused',
        doNotResend: false,
      };
    }

    // 4. Unknown / Ambiguous outcome (502, other 5xx, or 400 with [Q1IS / could not import) -> DO NOT RESEND
    const reqId = data.meta?.requestId ? ` RequestId: ${data.meta.requestId}.` : '';
    const detailPart = reason ? `${reason}. ` : `Gateway returned HTTP ${httpStatus}. `;
    return {
      status: 'FAILED',
      error: `${detailPart}DO NOT RESEND — charge/order may have been created. Contact support@order360.io with TRACKINGID.${reqId}`,
      outcome: 'unknown',
      doNotResend: true,
    };
  }
}
