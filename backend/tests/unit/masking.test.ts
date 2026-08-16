import { describe, it, expect } from 'vitest';
import { maskPhone, maskEmail, maskAccount, maskTaxId, maskSensitiveObject } from '../../src/utils/masking.js';

describe('NEXORA Masking Utilities', () => {
  it('should mask phone numbers correctly retaining last 4 digits', () => {
    expect(maskPhone('5618566443')).toBe('******6443');
    expect(maskPhone('+1 (555) 019-2834')).toBe('*******2834');
  });

  it('should mask email addresses correctly retaining first char', () => {
    expect(maskEmail('madame21belle@yahoo.com')).toBe('m******@yahoo.com');
    expect(maskEmail('admin@nexora.com')).toBe('a******@nexora.com');
  });

  it('should mask account numbers correctly retaining last 4 digits', () => {
    expect(maskAccount('1234567890')).toBe('******7890');
    expect(maskAccount('9876543210')).toBe('******3210');
  });

  it('should mask SSN / Tax ID correctly', () => {
    expect(maskTaxId('123-45-6789')).toBe('***-**-6789');
  });

  it('should recursively mask sensitive keys in payloads', () => {
    const payload = {
      accountHolderName: 'John Miller',
      phoneNumber: '5618566443',
      accountNumber: '9876543210',
      routingNumber: '122000218',
      email: 'john@nexora.com',
      depositAmount: 5000,
    };

    const masked = maskSensitiveObject(payload);
    expect(masked.phoneNumber).toBe('******6443');
    expect(masked.accountNumber).toBe('******3210');
    expect(masked.routingNumber).toBe('*****0218');
    expect(masked.email).toBe('j******@nexora.com');
    expect(masked.depositAmount).toBe(5000);
  });
});
