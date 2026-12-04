import { describe, it, expect } from 'vitest';
import { evaluateDuplicateViolation } from '../../src/services/orderService.js';

describe('1 Card Per Product & CVV/Expiry Retry Policy Validation', () => {

  it('SCENARIO 1: Same Card + Same Product + Prior SUCCESS -> MUST BE BLOCKED (VIOLATED)', () => {
    const priorOrders = [
      {
        orderId: 'ORD-100001',
        status: 'SUCCESS',
        payload: { CREDNUM: '4111111111111111', PRODID: 'PROD_A' },
        executionDetails: {
          lastError: undefined,
          rawResponse: { result: 'APPROVED' },
        },
      },
    ];

    const violation = evaluateDuplicateViolation(priorOrders);
    expect(violation).not.toBeNull();
    expect(violation?.orderId).toBe('ORD-100001');
  });

  it('SCENARIO 2: Same Card + Same Product + Prior DECLINED due to Invalid CVV -> MUST BE ALLOWED (RETRY PERMITTED)', () => {
    const priorOrders = [
      {
        orderId: 'ORD-100002',
        status: 'DECLINED',
        payload: { CREDNUM: '4111111111111111', PRODID: 'PROD_A' },
        executionDetails: {
          lastError: 'Gateway Error: Invalid CVV2 security code entered.',
          rawResponse: { message: 'Transaction declined due to Invalid CVV' },
        },
      },
    ];

    const violation = evaluateDuplicateViolation(priorOrders);
    expect(violation).toBeNull(); // Allowed!
  });

  it('SCENARIO 3: Same Card + Same Product + Prior DECLINED due to Invalid Expiry -> MUST BE ALLOWED (RETRY PERMITTED)', () => {
    const priorOrders = [
      {
        orderId: 'ORD-100003',
        status: 'DECLINED',
        payload: { CREDNUM: '4111111111111111', PRODID: 'PROD_A' },
        executionDetails: {
          lastError: 'Card Expiration Date Mismatch (Expired Card).',
          rawResponse: { message: 'Invalid Expiration' },
        },
      },
    ];

    const violation = evaluateDuplicateViolation(priorOrders);
    expect(violation).toBeNull(); // Allowed!
  });

  it('SCENARIO 4: Same Card + Same Product + Prior DECLINED due to Hard Decline / Do Not Honor -> MUST BE BLOCKED (VIOLATED)', () => {
    const priorOrders = [
      {
        orderId: 'ORD-100004',
        status: 'DECLINED',
        payload: { CREDNUM: '4111111111111111', PRODID: 'PROD_A' },
        executionDetails: {
          lastError: 'Transaction Declined: Do Not Honor by issuing bank.',
          rawResponse: { message: 'Insufficient Funds / Do Not Honor' },
        },
      },
    ];

    const violation = evaluateDuplicateViolation(priorOrders);
    expect(violation).not.toBeNull(); // Blocked!
    expect(violation?.orderId).toBe('ORD-100004');
  });

  it('SCENARIO 5: Same Card + Different Product -> MUST BE ALLOWED (1 Card Per Product Policy)', () => {
    // Current submission is for PRODID: 'PROD_B'.
    // Query filter for 'PROD_B' returns empty prior orders because card only purchased 'PROD_A'.
    const priorOrdersForProdB: any[] = [];

    const violation = evaluateDuplicateViolation(priorOrdersForProdB);
    expect(violation).toBeNull(); // Allowed!
  });

  it('SCENARIO 6: Prior ACH Order with doNotResend=true (502 / [Q1IS) -> MUST BE BLOCKED (VIOLATED)', () => {
    const priorOrders = [
      {
        orderId: 'ORD-100006',
        status: 'FAILED',
        payload: { ACCTNUM: '1234567890', PRODID: 'PROT1990' },
        executionDetails: {
          doNotResend: true,
          outcome: 'unknown',
          lastError: 'Proxy error: timeout of 15000ms exceeded. DO NOT RESEND.',
        },
      },
    ];

    const violation = evaluateDuplicateViolation(priorOrders);
    expect(violation).not.toBeNull();
    expect(violation?.orderId).toBe('ORD-100006');
  });

  it('SCENARIO 7: Prior ACH Order refused due to Invalid Routing Number -> MUST BE ALLOWED (RETRY PERMITTED)', () => {
    const priorOrders = [
      {
        orderId: 'ORD-100007',
        status: 'FAILED',
        payload: { ACCTNUM: '1234567890', PRODID: 'PROT1990' },
        executionDetails: {
          doNotResend: false,
          outcome: 'refused',
          lastError: '[API_ERROR] invalid routing number',
        },
      },
    ];

    const violation = evaluateDuplicateViolation(priorOrders);
    expect(violation).toBeNull();
  });

});
