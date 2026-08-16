import { describe, it, expect } from 'vitest';
import { TypeA_SavingsDepositPlugin } from '../../src/orderTypes/TypeA_SavingsDeposit.js';
import { TypeB_AssetAllocationPlugin } from '../../src/orderTypes/TypeB_AssetAllocation.js';
import { TypeC_EmergencyLiquidationPlugin } from '../../src/orderTypes/TypeC_EmergencyLiquidation.js';

describe('NEXORA Order Plugin Architecture', () => {
  const pluginA = new TypeA_SavingsDepositPlugin();
  const pluginB = new TypeB_AssetAllocationPlugin();
  const pluginC = new TypeC_EmergencyLiquidationPlugin();

  it('should validate Order Type A (Savings Deposit) successfully', () => {
    const validPayload = {
      accountHolderName: 'John Doe',
      bankName: 'CHASE',
      routingNumber: '122000218',
      accountNumber: '9876543210',
      depositAmount: 5000,
      phoneNumber: '5618566443',
    };
    const res = pluginA.validate(validPayload);
    expect(res.valid).toBe(true);
  });

  it('should reject invalid ABA routing number in Order Type A', () => {
    const invalidPayload = {
      accountHolderName: 'John Doe',
      bankName: 'CHASE',
      routingNumber: '123', // invalid routing number
      accountNumber: '9876543210',
      depositAmount: 5000,
    };
    const res = pluginA.validate(invalidPayload);
    expect(res.valid).toBe(false);
    expect(res.errors?.routingNumber).toBeDefined();
  });

  it('should validate Order Type B (Asset Allocation) successfully', () => {
    const validPayload = {
      investorName: 'Jane Trust',
      portfolioStrategy: 'STRAT_TECH_GROWTH',
      allocationAmount: 25000,
      taxId: '123456789',
      investorEmail: 'jane@nexora.com',
      riskTolerance: 'HIGH',
    };
    const res = pluginB.validate(validPayload);
    expect(res.valid).toBe(true);
  });

  it('should validate Order Type C (Emergency Liquidation)', () => {
    const validPayload = {
      accountIdentifier: 'ACC-12345',
      wireBeneficiaryName: 'Beneficiary Inc',
      wireRoutingNumber: '021000021',
      wireAccountNumber: '1122334455',
      liquidationAmount: 50000,
      verificationDocumentRef: 'DOC-123.pdf',
      liquidationReason: 'Emergency capital withdrawal request',
    };
    const res = pluginC.validate(validPayload);
    expect(res.valid).toBe(true);
  });
});
