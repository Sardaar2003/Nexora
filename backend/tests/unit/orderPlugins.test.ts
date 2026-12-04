import { describe, it, expect } from 'vitest';
import { Type_ImportSalePlugin } from '../../src/orderTypes/Type_ImportSale.js';
import { Type_ImportSaleACHPlugin } from '../../src/orderTypes/Type_ImportSaleACH.js';
import { resolvePluginRuntimeConfig } from '../../src/controllers/orderTypeController.js';

describe('NEXORA Order Plugin Architecture — Credit Card & ACH (Order360 v2.2)', () => {
  const cardPlugin = new Type_ImportSalePlugin();
  const achPlugin = new Type_ImportSaleACHPlugin();

  describe('TYPE_IMPORT_SALE (ImportSale — Credit Card)', () => {
    it('validates a Credit Card order cleanly with default runtimeConfig', () => {
      const runtime = resolvePluginRuntimeConfig(cardPlugin, null);
      const validCardPayload = {
        FIRSTNAME: 'John',
        LASTNAME: 'Doe',
        EMAIL: 'john.doe@example.com',
        HOMEAREA: '555',
        HOMEPHONE: '5551234',
        BILLADDR1: '123 Main Street',
        BILLCITY: 'Anytown',
        BILLSTATE: 'AZ',
        BILLZIP: '85032',
        BILLCOUNTRY: 'US',
        PAYMETHOD: 'VS',
        CREDNUM: '4111111111111111',
        CREDEXP: '1228',
        CVV2: '123',
        PRODID: 'HLTH',
        PROMOID: 'HLTH790',
        COMPANYID: '233',
        SOURCEID: 'GGS',
      };
      const res = cardPlugin.validate(validCardPayload, runtime);
      expect(res.valid).toBe(true);
    });

    it('blocks CH by default via disabledOptions, but allows CH if Admin re-enables it', () => {
      const defaultRuntime = resolvePluginRuntimeConfig(cardPlugin, null);
      const achPayload = {
        FIRSTNAME: 'John',
        LASTNAME: 'Doe',
        EMAIL: 'john.doe@example.com',
        HOMEAREA: '555',
        HOMEPHONE: '5551234',
        BILLADDR1: '123 Main Street',
        BILLCITY: 'Anytown',
        BILLSTATE: 'AZ',
        BILLZIP: '85032',
        BILLCOUNTRY: 'US',
        PAYMETHOD: 'CH',
        ACCTNUM: '123456789',
        ROUTENUM: '021000021',
        PRODID: 'HLTH',
        PROMOID: 'HLTH790',
        COMPANYID: '233',
        SOURCEID: 'GGS',
      };

      const blocked = cardPlugin.validate(achPayload, defaultRuntime);
      expect(blocked.valid).toBe(false);
      expect(blocked.errors?.PAYMETHOD).toContain('disabled');

      const reEnabledRuntime = { ...defaultRuntime, disabledOptions: { PAYMETHOD: [] } };
      const allowed = cardPlugin.validate(achPayload, reEnabledRuntime);
      expect(allowed.valid).toBe(true);
    });
  });

  describe('TYPE_IMPORT_SALE_ACH (ImportSale — ACH / Checking Account — Order360 v2.2)', () => {
    const validAchPayload = {
      COMPANYID: '233',
      PRODID: 'PROT1990',
      FIRSTNAME: 'Sample',
      LASTNAME: 'Customer',
      BILLINGNAME: 'Sample Customer',
      EMAIL: 'jane@company.com',
      HOMEPHONE: '5125550100',
      BILLADDR1: '123 Main Street',
      BILLCITY: 'Austin',
      BILLSTATE: 'Texas',
      BILLZIP: '78701',
      BILLCOUNTRY: 'United States',
      PAYMETHOD: 'CH',
      ROUTENUM: '021000021',
      ACCTNUM: '00123456789',
      SOURCEID: 'GGS',
      SALESID: 'Jane Smith',
      ORDERSOURCE: 'A1042',
      VERIFYID: 'QA-07',
      RETNUM: 'rec-88213.mp3',
      PROMOID: 'SHOULD_BE_STRIPPED',
      UNKNOWN_EXTRA: 'MUST_NOT_PASS',
    };

    it('validates a valid Order360 v2.2 ACH payload and matches Account Sheet defaults', () => {
      const runtime = resolvePluginRuntimeConfig(achPlugin, null);
      expect(runtime.fixedFields).toMatchObject({
        SOURCEID: 'GGS',
        COMPANYID: '233',
        PAYMETHOD: 'CH',
        ORDERSOURCE: 'API',
      });
      expect(runtime.products.map((p) => p.prodId)).toEqual(['PROT1990', 'HLTH2490']);
      const res = achPlugin.validate(validAchPayload, runtime);
      expect(res.valid).toBe(true);
    });

    it('rejects bad ABA routing checksum when strictChecksumValidation is ON, and allows when OFF', () => {
      const strictRuntime = resolvePluginRuntimeConfig(achPlugin, null);
      const badRoute = { ...validAchPayload, ROUTENUM: '123456789' };

      const strictRes = achPlugin.validate(badRoute, strictRuntime);
      expect(strictRes.valid).toBe(false);
      expect(strictRes.errors?.ROUTENUM).toContain('ABA');

      const relaxedRuntime = {
        ...strictRuntime,
        featureFlags: { ...strictRuntime.featureFlags, strictChecksumValidation: false },
      };
      const relaxedRes = achPlugin.validate(badRoute, relaxedRuntime);
      expect(relaxedRes.valid).toBe(true);
    });

    it('never shortens over-length ACCTNUM and rejects >8 char PRODID', () => {
      const runtime = resolvePluginRuntimeConfig(achPlugin, null);
      const res = achPlugin.validate(
        { ...validAchPayload, ACCTNUM: '1234567890123456789', PRODID: 'TOOLONGPROMO' },
        runtime
      );
      expect(res.valid).toBe(false);
      expect(res.errors?.ACCTNUM).toBeDefined();
      expect(res.errors?.PRODID).toBeDefined();
    });

    it('transform() strips PROMOID & unknown fields, preserves leading zeros, and truncates long text fields', () => {
      const runtime = resolvePluginRuntimeConfig(achPlugin, null);
      const out = achPlugin.transform(
        {
          ...validAchPayload,
          FIRSTNAME: 'AVeryLongCustomerFirstNameExceedingTwentyFiveChars',
          BILLADDR2: '',
        },
        runtime
      );

      expect(out.PROMOID).toBeUndefined();
      expect(out.UNKNOWN_EXTRA).toBeUndefined();
      expect(out.BILLADDR2).toBeUndefined();
      expect(out.ROUTENUM).toBe('021000021');
      expect(out.ACCTNUM).toBe('00123456789');
      expect(out.BILLSTATE).toBe('TX');
      expect(out.BILLCOUNTRY).toBe('US');
      expect(out.HOMEPHONE).toBe('5125550100');
      expect(out.FIRSTNAME.length).toBeLessThanOrEqual(25);
    });

    it('parseResponse() handles all Order360 v2.2 status codes & Do-Not-Resend semantics', () => {
      // 201 Created
      const created = achPlugin.parseResponse(
        {
          success: true,
          data: { id: 954543, attributes: { nextbill: '2026-12-06', result: 'Approved' } },
        },
        201
      );
      expect(created.outcome).toBe('created');
      expect(created.status).toBe('SUCCESS');
      expect(created.externalRef).toBe('954543');
      expect(created.nextBillDate).toBe('2026-12-06');
      expect(created.doNotResend).toBe(false);

      // 409 Duplicate
      const dup = achPlugin.parseResponse(
        {
          success: false,
          errors: [{ status: '409', code: 'DUPLICATE_ORDER', detail: 'Order 954700 already exists (2026-11-18)' }],
          meta: { duplicate: { orderId: '954700', date: '2026-11-18' } },
        },
        409
      );
      expect(dup.outcome).toBe('duplicate');
      expect(dup.status).toBe('VIOLATED');
      expect(dup.duplicateOrderId).toBe('954700');
      expect(dup.doNotResend).toBe(true);

      // 400 Refused (bank validation decline)
      const declined = achPlugin.parseResponse(
        {
          success: false,
          errors: [{ status: '400', code: 'API_ERROR', detail: 'payment validation failed: Account owner check: No Data' }],
        },
        400
      );
      expect(declined.outcome).toBe('refused');
      expect(declined.status).toBe('DECLINED');
      expect(declined.doNotResend).toBe(false);

      // 403 Wrong environment key
      const wrongEnv = achPlugin.parseResponse(
        { error_code: 'KEY_WRONG_ENVIRONMENT', message: 'Test key used on live address' },
        403
      );
      expect(wrongEnv.outcome).toBe('refused');
      expect(wrongEnv.doNotResend).toBe(false);

      // 503 AUTH_UNAVAILABLE (safe to retry)
      const authUnavail = achPlugin.parseResponse(
        { error_code: 'AUTH_UNAVAILABLE', message: 'Auth service temporarily unavailable' },
        503
      );
      expect(authUnavail.outcome).toBe('refused');
      expect(authUnavail.doNotResend).toBe(false);

      // 400 [Q1IS / could not import -> AMBIGUOUS (DO NOT RESEND!)
      const q1is = achPlugin.parseResponse(
        {
          success: false,
          errors: [{ status: '400', code: 'API_ERROR', detail: '[Q1IS] could not import after charge attempt' }],
          meta: { requestId: 'req-q1is-1' },
        },
        400
      );
      expect(q1is.outcome).toBe('unknown');
      expect(q1is.doNotResend).toBe(true);

      // 502 Proxy Timeout -> AMBIGUOUS (DO NOT RESEND!)
      const proxy502 = achPlugin.parseResponse(
        { message: 'Proxy error', error: 'timeout of 15000ms exceeded' },
        502
      );
      expect(proxy502.outcome).toBe('unknown');
      expect(proxy502.doNotResend).toBe(true);

      // Scrubs raw digit sequences from errors
      const scrubbed = achPlugin.parseResponse(
        { success: false, errors: [{ code: 'API_ERROR', detail: 'Rejected account 123456789012' }] },
        400
      );
      expect(scrubbed.error).not.toContain('123456789012');
      expect(scrubbed.error).toContain('***');
    });
  });
});
