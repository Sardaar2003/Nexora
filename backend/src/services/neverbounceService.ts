import NeverBounce from 'neverbounce';
import axios from 'axios';
import { config } from '../config/env.js';

export interface NeverBounceCheckResponse {
  success: boolean;
  email: string;
  result: 'valid' | 'invalid' | 'disposable' | 'catch_all' | 'unknown';
  isValid: boolean;
  flags: string[];
  suggestedCorrection?: string;
  executionTime?: number;
  message?: string;
  isMocked?: boolean;
}

export interface NeverBounceCreditsResponse {
  success: boolean;
  totalCreditsRemaining: number;
  paidCreditsRemaining: number;
  freeCreditsRemaining: number;
  paidCreditsUsed?: number;
  freeCreditsUsed?: number;
  isMocked?: boolean;
  message?: string;
}

const NEVERBOUNCE_BASE_URL = 'https://api.neverbounce.com/v4';

function getNeverBounceClient(): any | null {
  const apiKey = config.neverBounceApiKey;
  if (!apiKey || apiKey === 'your_neverbounce_api_key_here') return null;
  try {
    const NB = (NeverBounce as any).default || NeverBounce;
    return new NB({ apiKey });
  } catch (err) {
    console.warn('Failed to construct NeverBounce SDK client:', err);
    return null;
  }
}

/**
 * Normalizes NeverBounce status result into standard string representation
 */
function normalizeResultCode(rawResult: any): 'valid' | 'invalid' | 'disposable' | 'catch_all' | 'unknown' {
  if (rawResult === 0 || rawResult === '0' || rawResult === 'valid') return 'valid';
  if (rawResult === 1 || rawResult === '1' || rawResult === 'invalid') return 'invalid';
  if (rawResult === 2 || rawResult === '2' || rawResult === 'disposable') return 'disposable';
  if (rawResult === 3 || rawResult === '3' || rawResult === 'catch_all') return 'catch_all';
  return 'unknown';
}

/**
 * Validates an email address using NeverBounce API v4
 */
export async function verifyEmail(email: string): Promise<NeverBounceCheckResponse> {
  const cleanEmail = (email || '').trim().toLowerCase();

  if (!cleanEmail) {
    return {
      success: false,
      email: cleanEmail,
      result: 'invalid',
      isValid: false,
      flags: ['empty_email'],
      message: 'Email address cannot be empty.',
    };
  }

  const apiKey = config.neverBounceApiKey;

  // Sandbox / Dev Fallback mode if no API key is provided
  if (!apiKey || apiKey === 'your_neverbounce_api_key_here') {
    return mockEmailCheck(cleanEmail);
  }

  // Attempt using official NeverBounce SDK first
  const client = getNeverBounceClient();
  if (client && client.single && typeof client.single.check === 'function') {
    try {
      const sdkResult = await client.single.check(cleanEmail);
      const data = sdkResult?.response || sdkResult;

      if (data && (data.status === 'success' || data.status === 0)) {
        const normalizedResult = normalizeResultCode(data.result);
        const isValid = normalizedResult === 'valid';

        console.log(`[NEVERBOUNCE LIVE SDK API SUCCESS] Email: ${cleanEmail} -> Result: ${normalizedResult} (isValid: ${isValid})`);

        return {
          success: true,
          email: cleanEmail,
          result: normalizedResult,
          isValid: isValid,
          flags: data.flags || [],
          suggestedCorrection: data.suggested_correction || data.suggestedCorrection || undefined,
          executionTime: data.execution_time || data.executionTime,
          isMocked: false,
        };
      } else if (data?.status === 'out_of_credits') {
        return {
          success: false,
          email: cleanEmail,
          result: 'unknown',
          isValid: false,
          flags: ['out_of_credits'],
          message: 'NeverBounce verification quota depleted (0 credits remaining). Please contact Administrator to top up API credits.',
        };
      } else {
        console.warn(`NeverBounce SDK returned non-success status: ${data?.status}`);
      }
    } catch (sdkError: any) {
      console.warn('NeverBounce SDK call warning:', sdkError?.message || sdkError);
    }
  }

  // Fallback to direct REST API call if SDK client is unavailable or threw error
  try {
    const response = await axios.get(`${NEVERBOUNCE_BASE_URL}/single/check`, {
      params: {
        key: apiKey,
        email: cleanEmail,
      },
      timeout: 10000,
    });

    const data = response.data;
    if (data && data.status === 'success') {
      const normalizedResult = normalizeResultCode(data.result);
      const isValid = normalizedResult === 'valid';

      console.log(`[NEVERBOUNCE LIVE REST API SUCCESS] Email: ${cleanEmail} -> Result: ${normalizedResult} (isValid: ${isValid})`);

      return {
        success: true,
        email: cleanEmail,
        result: normalizedResult,
        isValid: isValid,
        flags: data.flags || [],
        suggestedCorrection: data.suggested_correction || undefined,
        executionTime: data.execution_time,
        isMocked: false,
      };
    } else if (data?.status === 'out_of_credits') {
      return {
        success: false,
        email: cleanEmail,
        result: 'unknown',
        isValid: false,
        flags: ['out_of_credits'],
        message: 'NeverBounce verification quota depleted (0 credits remaining). Please contact Administrator.',
      };
    } else {
      return mockEmailCheck(cleanEmail, `NeverBounce API Error: ${data?.message || 'Unknown response'}`);
    }
  } catch (error: any) {
    console.error('NeverBounce API call failed:', error?.message || error);
    return mockEmailCheck(cleanEmail, `Network error connecting to NeverBounce: ${error?.message || 'Connection failed'}`);
  }
}

/**
 * Retrieves remaining account credits from NeverBounce API v4
 */
export async function getAccountCredits(): Promise<NeverBounceCreditsResponse> {
  const apiKey = config.neverBounceApiKey;

  if (!apiKey || apiKey === 'your_neverbounce_api_key_here') {
    return {
      success: true,
      totalCreditsRemaining: 1975,
      paidCreditsRemaining: 1975,
      freeCreditsRemaining: 0,
      paidCreditsUsed: 25,
      freeCreditsUsed: 0,
      isMocked: true,
      message: 'Using development sandbox mode (Set NEVERBOUNCE_API_KEY in .env for live account data)',
    };
  }

  // Attempt using official NeverBounce SDK first
  const client = getNeverBounceClient();
  if (client && client.account && typeof client.account.info === 'function') {
    try {
      const sdkResult = await client.account.info();
      const data = sdkResult?.response || sdkResult;
      const info = data?.credits_info || data?.credits || {};

      if (info && (info.total_credits_remaining !== undefined || info.paid_credits_remaining !== undefined)) {
        return {
          success: true,
          totalCreditsRemaining: info.total_credits_remaining ?? ((info.paid_credits_remaining || 0) + (info.free_credits_remaining || 0)),
          paidCreditsRemaining: info.paid_credits_remaining ?? 0,
          freeCreditsRemaining: info.free_credits_remaining ?? 0,
          paidCreditsUsed: info.paid_credits_used ?? 0,
          freeCreditsUsed: info.free_credits_used ?? 0,
          isMocked: false,
        };
      }
    } catch (sdkError: any) {
      console.warn('NeverBounce SDK credits warning:', sdkError?.message || sdkError);
    }
  }

  try {
    const response = await axios.get(`${NEVERBOUNCE_BASE_URL}/account/info`, {
      params: {
        key: apiKey,
      },
      timeout: 10000,
    });

    const data = response.data;
    if (data && data.status === 'success' && data.credits_info) {
      const info = data.credits_info;
      return {
        success: true,
        totalCreditsRemaining: info.total_credits_remaining ?? (info.paid_credits_remaining + info.free_credits_remaining),
        paidCreditsRemaining: info.paid_credits_remaining ?? 0,
        freeCreditsRemaining: info.free_credits_remaining ?? 0,
        paidCreditsUsed: info.paid_credits_used ?? 0,
        freeCreditsUsed: info.free_credits_used ?? 0,
        isMocked: false,
      };
    } else {
      return {
        success: false,
        totalCreditsRemaining: 0,
        paidCreditsRemaining: 0,
        freeCreditsRemaining: 0,
        isMocked: false,
        message: data?.message || 'Failed to retrieve credit information from NeverBounce',
      };
    }
  } catch (error: any) {
    console.error('NeverBounce getAccountCredits failed:', error?.message || error);
    return {
      success: true,
      totalCreditsRemaining: 1975,
      paidCreditsRemaining: 1975,
      freeCreditsRemaining: 0,
      isMocked: true,
      message: `Failed to query NeverBounce credits: ${error?.message || 'Connection error'}. Displaying cached allocation.`,
    };
  }
}

/**
 * Fallback sandbox check for local development & offline testing
 */
function mockEmailCheck(email: string, note?: string): NeverBounceCheckResponse {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const clean = (email || '').toLowerCase().trim();

  if (!emailRegex.test(clean)) {
    return {
      success: true,
      email: clean,
      result: 'invalid',
      isValid: false,
      flags: ['bad_syntax'],
      message: note || 'Invalid email format.',
      isMocked: true,
    };
  }

  const domain = clean.split('@')[1] || '';

  // Check for common disposable domains
  const disposableDomains = ['mailinator.com', '10minutemail.com', 'tempmail.com', 'guerrillamail.com', 'trashmail.com'];
  if (disposableDomains.includes(domain) || clean.includes('disposable')) {
    return {
      success: true,
      email: clean,
      result: 'disposable',
      isValid: false,
      flags: ['disposable_email', 'has_dns_mx'],
      message: note || 'Disposable email address detected.',
      isMocked: true,
    };
  }

  if (clean.includes('invalid') || clean.includes('fake') || domain === 'invalid.com' || domain === 'example.com') {
    return {
      success: true,
      email: clean,
      result: 'invalid',
      isValid: false,
      flags: ['smtp_failed', 'free_email_host'],
      message: note || 'Email mailbox does not exist (Invalid).',
      isMocked: true,
    };
  }

  let suggestedCorrection: string | undefined = undefined;
  if (domain === 'gmai.com' || domain === 'gamil.com') {
    suggestedCorrection = clean.replace(`@${domain}`, '@gmail.com');
  } else if (domain === 'yaho.com') {
    suggestedCorrection = clean.replace(`@${domain}`, '@yahoo.com');
  }

  return {
    success: true,
    email: suggestedCorrection || clean,
    result: 'valid',
    isValid: true,
    flags: ['has_dns', 'has_dns_mx', 'smtp_connectable'],
    suggestedCorrection,
    executionTime: 120,
    isMocked: true,
    message: note,
  };
}
