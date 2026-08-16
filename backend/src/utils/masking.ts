/**
 * NEXORA Enterprise Masking Utility
 * Implements role-aware, field-level sanitization & redaction.
 */
import { maskCardNumber, maskAccountNumber } from './validationHelpers.js';

export function maskPhone(phone?: string): string {
  if (!phone) return '';
  const clean = phone.replace(/\D/g, '');
  if (clean.length < 4) return '****';
  const lastFour = clean.slice(-4);
  return '*'.repeat(Math.max(6, clean.length - 4)) + lastFour;
}

export function maskEmail(email?: string): string {
  if (!email || !email.includes('@')) return 'm******@domain.com';
  const [name, domain] = email.split('@');
  if (name.length <= 1) return `${name}******@${domain}`;
  const firstChar = name[0];
  return `${firstChar}******@${domain}`;
}

export function maskAccount(account?: string): string {
  if (!account) return '*****';
  const str = String(account);
  if (str.length <= 4) return '****' + str;
  return maskAccountNumber(str);
}

export function maskTaxId(taxId?: string): string {
  if (!taxId) return '***-**-****';
  const str = String(taxId).replace(/\D/g, '');
  if (str.length < 4) return '***-**-****';
  const lastFour = str.slice(-4);
  return '***-**-' + lastFour;
}

/**
 * Recursively masks sensitive keys inside an arbitrary object or payload.
 */
export function maskSensitiveObject(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    return obj.map(item => maskSensitiveObject(item));
  }

  const masked: Record<string, any> = {};

  for (const [key, value] of Object.entries(obj)) {
    const lowerKey = key.toLowerCase();

    if (typeof value === 'object' && value !== null) {
      masked[key] = maskSensitiveObject(value);
    } else if (typeof value === 'string' || typeof value === 'number') {
      const valStr = String(value);

      if (
        lowerKey.includes('password') ||
        lowerKey.includes('secret') ||
        lowerKey.includes('token') ||
        lowerKey === 'cvv2' ||
        lowerKey.includes('cvv')
      ) {
        masked[key] = '***';
      } else if (lowerKey === 'crednum' || lowerKey.includes('card')) {
        masked[key] = maskCardNumber(valStr);
      } else if (lowerKey === 'acctnum' || lowerKey.includes('account') || lowerKey === 'routenum' || lowerKey.includes('routing')) {
        masked[key] = maskAccountNumber(valStr);
      } else if (lowerKey.includes('phone') || lowerKey === 'homephone') {
        masked[key] = maskPhone(valStr);
      } else if (lowerKey.includes('email')) {
        masked[key] = maskEmail(valStr);
      } else if (lowerKey.includes('ssn') || lowerKey.includes('tax')) {
        masked[key] = maskTaxId(valStr);
      } else {
        masked[key] = value;
      }
    } else {
      masked[key] = value;
    }
  }

  return masked;
}
