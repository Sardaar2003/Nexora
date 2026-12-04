/**
 * Luhn Algorithm Check for Credit Card Number Validation
 */
export function isValidLuhn(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, '');
  if (!digits || digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

/**
 * ABA Routing Number Checksum Validation (Federal Reserve 9-Digit Algorithm)
 */
export function isValidABARouting(routing: string): boolean {
  const digits = routing.replace(/\D/g, '');
  if (digits.length !== 9) return false;

  const d = digits.split('').map((n) => parseInt(n, 10));
  const checksum = (3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + 1 * (d[2] + d[5] + d[8])) % 10;
  return checksum === 0;
}

/**
 * Detect Credit Card Brand Prefix (VS, MC, DS, AX)
 */
export function detectCardBrand(cardNumber: string): 'VS' | 'MC' | 'DS' | 'AX' | 'UNKNOWN' {
  const digits = cardNumber.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'VS';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'MC';
  if (/^(6011|65|64[4-9])/.test(digits)) return 'DS';
  if (/^3[47]/.test(digits)) return 'AX';
  return 'UNKNOWN';
}

/**
 * Mask Sensitive Credit Card Number (First 6 and Last 4 retained, middle masked)
 */
export function maskCardNumber(card: string): string {
  const digits = card.replace(/\D/g, '');
  if (digits.length <= 8) return '****';
  const first6 = digits.slice(0, 6);
  const last4 = digits.slice(-4);
  const maskedMiddle = '*'.repeat(digits.length - 10);
  return `${first6}${maskedMiddle}${last4}`;
}

/**
 * Mask Sensitive Bank Account Number (Last 4 retained, remaining masked)
 */
export function maskAccountNumber(acct: string): string {
  const digits = acct.replace(/\D/g, '');
  if (digits.length <= 4) return '****';
  return '*'.repeat(digits.length - 4) + digits.slice(-4);
}

const US_STATE_MAP: Record<string, string> = {
  ALABAMA: 'AL', ALASKA: 'AK', ARIZONA: 'AZ', ARKANSAS: 'AR', CALIFORNIA: 'CA',
  COLORADO: 'CO', CONNECTICUT: 'CT', DELAWARE: 'DE', FLORIDA: 'FL', GEORGIA: 'GA',
  HAWAII: 'HI', IDAHO: 'ID', ILLINOIS: 'IL', INDIANA: 'IN', IOWA: 'IA',
  KANSAS: 'KS', KENTUCKY: 'KY', LOUISIANA: 'LA', MAINE: 'ME', MARYLAND: 'MD',
  MASSACHUSETTS: 'MA', MICHIGAN: 'MI', MINNESOTA: 'MN', MISSISSIPPI: 'MS', MISSOURI: 'MO',
  MONTANA: 'MT', NEBRASKA: 'NE', NEVADA: 'NV', NEWHAMPSHIRE: 'NH', NEWJERSEY: 'NJ',
  NEWMEXICO: 'NM', NEWYORK: 'NY', NORTHCAROLINA: 'NC', NORTHDAKOTA: 'ND', OHIO: 'OH',
  OKLAHOMA: 'OK', OREGON: 'OR', PENNSYLVANIA: 'PA', RHODEISLAND: 'RI', SOUTHCAROLINA: 'SC',
  SOUTHDAKOTA: 'SD', TENNESSEE: 'TN', TEXAS: 'TX', UTAH: 'UT', VERMONT: 'VT',
  VIRGINIA: 'VA', WASHINGTON: 'WA', WESTVIRGINIA: 'WV', WISCONSIN: 'WI', WYOMING: 'WY',
  DISTRICTOFCOLUMBIA: 'DC', PUERTORICO: 'PR',
};

const COUNTRY_MAP: Record<string, string> = {
  UNITEDSTATES: 'US',
  UNITEDSTATESOFAMERICA: 'US',
  USA: 'US',
  US: 'US',
  CANADA: 'CA',
  MEXICO: 'MX',
  UNITEDKINGDOM: 'GB',
  GREATBRITAIN: 'GB',
  UK: 'GB',
  AUSTRALIA: 'AU',
};

/**
 * Normalize state input (e.g., "Arizona" -> "AZ", "AZ" -> "AZ")
 */
export function normalizeState(input?: string): string {
  if (!input) return '';
  const trimmed = String(input).trim();
  if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase();
  const sanitizedKey = trimmed.toUpperCase().replace(/[^A-Z]/g, '');
  return US_STATE_MAP[sanitizedKey] || trimmed.slice(0, 2).toUpperCase();
}

/**
 * Normalize country input (e.g., "United States" -> "US", "USA" -> "US")
 */
export function normalizeCountry(input?: string): string {
  if (!input) return 'US';
  const trimmed = String(input).trim();
  if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase();
  const sanitizedKey = trimmed.toUpperCase().replace(/[^A-Z]/g, '');
  return COUNTRY_MAP[sanitizedKey] || trimmed.slice(0, 2).toUpperCase();
}

/**
 * Normalize and auto-split 10-digit phone numbers into 3-digit HOMEAREA and 7-digit HOMEPHONE
 */
export function normalizePhone(rawArea?: string, rawPhone?: string): { homeArea: string; homePhone: string } {
  let areaDigits = String(rawArea || '').replace(/\D/g, '');
  let phoneDigits = String(rawPhone || '').replace(/\D/g, '');

  if (phoneDigits.length === 11 && phoneDigits.startsWith('1')) {
    phoneDigits = phoneDigits.slice(1);
  }
  if (areaDigits.length === 11 && areaDigits.startsWith('1')) {
    areaDigits = areaDigits.slice(1);
  }

  if (phoneDigits.length === 10) {
    areaDigits = phoneDigits.slice(0, 3);
    phoneDigits = phoneDigits.slice(3, 10);
  } else if (areaDigits.length === 10) {
    phoneDigits = areaDigits.slice(3, 10);
    areaDigits = areaDigits.slice(0, 3);
  }

  return {
    homeArea: areaDigits.slice(0, 3),
    homePhone: phoneDigits.slice(0, 7),
  };
}

/**
 * Normalize Card Expiration Date to 4-digit MMYY format (e.g. "06/31" -> "0631", "6/2031" -> "0631", "631" -> "0631")
 */
export function normalizeCardExp(input?: string): string {
  if (!input) return '';
  const trimmed = String(input).trim();
  if (!trimmed) return '';

  if (/[\/\-\s]/.test(trimmed)) {
    const parts = trimmed.split(/[\/\-\s]+/).filter(Boolean);
    if (parts.length >= 2) {
      const month = parts[0].padStart(2, '0');
      let year = parts[1];
      if (year.length === 4) year = year.slice(-2);
      return `${month}${year}`;
    }
  }

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 3) {
    return `0${digits}`;
  }
  if (digits.length === 6) {
    return `${digits.slice(0, 2)}${digits.slice(-2)}`;
  }

  return digits;
}

/**
 * Normalize US phone into a clean 10-digit string (for Order360 v2.2 HOMEPHONE).
 * Accepts either a single 10/11-digit HOMEPHONE or split 3-digit HOMEAREA + 7-digit HOMEPHONE.
 */
export function normalizePhone10Digit(rawArea?: string, rawPhone?: string): string {
  let areaDigits = String(rawArea || '').replace(/\D/g, '');
  let phoneDigits = String(rawPhone || '').replace(/\D/g, '');

  if (phoneDigits.length === 11 && phoneDigits.startsWith('1')) {
    phoneDigits = phoneDigits.slice(1);
  }
  if (areaDigits.length === 11 && areaDigits.startsWith('1')) {
    areaDigits = areaDigits.slice(1);
  }

  if (phoneDigits.length === 10) {
    return phoneDigits;
  }
  if (areaDigits.length === 10 && !phoneDigits) {
    return areaDigits;
  }
  if (areaDigits.length === 3 && phoneDigits.length === 7) {
    return `${areaDigits}${phoneDigits}`;
  }
  return `${areaDigits}${phoneDigits}`;
}

/**
 * Safely truncate non-payment text fields to their API max length.
 * Never use on ROUTENUM, ACCTNUM, CREDNUM, CREDEXP, or CVV2.
 */
export function truncateField(value: string, maxLen: number): string {
  const trimmed = String(value || '').trim();
  if (trimmed.length <= maxLen) return trimmed;
  return trimmed.slice(0, maxLen).trim();
}

/**
 * Backstop scrubber per Order360 v2.2 guide: never log raw card or bank account digit runs.
 */
export function scrubPaymentDigits(text: string): string {
  return String(text || '').replace(/\d(?:[ -]?\d){8,}/g, '***');
}
