import { describe, it, expect } from 'vitest';
import { Type_ImportSalePlugin } from '../../src/orderTypes/Type_ImportSale.js';

describe('NEXORA Order Plugin Architecture', () => {
  const plugin = new Type_ImportSalePlugin();

  it('should validate Import Sale order successfully', () => {
    const validPayload = {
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
      ROUTENUM: '122000218',
      PRODID: '30CH1992',
      PROMOID: '30CH1992',
      COMPANYID: '232',
      SOURCEID: 'affiliate_123',
    };
    const res = plugin.validate(validPayload);
    expect(res.valid).toBe(true);
  });
});
