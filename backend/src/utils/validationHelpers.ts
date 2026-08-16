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
