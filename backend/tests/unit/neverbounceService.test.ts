import { describe, it, expect } from 'vitest';
import { verifyEmail, getAccountCredits } from '../../src/services/neverbounceService.js';

describe('NeverBounce Service', () => {
  it('should validate valid email address correctly', async () => {
    const res = await verifyEmail('support@neverbounce.com');
    expect(res.success).toBe(true);
    expect(res.isValid).toBe(true);
  });

  it('should detect invalid email format', async () => {
    const res = await verifyEmail('invalid-email-without-at-sign');
    expect(res.success).toBe(true);
    expect(res.result).toBe('invalid');
    expect(res.isValid).toBe(false);
  });

  it('should identify disposable email domain', async () => {
    const res = await verifyEmail('disposable@example.com');
    expect(res.success).toBe(true);
    expect(res.isValid).toBe(false);
  });

  it('should handle domain typo or verification correctly', async () => {
    const res = await verifyEmail('john@gmai.com');
    expect(res.success).toBe(true);
    expect(res.result).toBeDefined();
  });

  it('should fetch account credit information correctly', async () => {
    const credits = await getAccountCredits();
    expect(credits.success).toBe(true);
    expect(typeof credits.totalCreditsRemaining).toBe('number');
    expect(credits.totalCreditsRemaining).toBeGreaterThanOrEqual(0);
  });
});
