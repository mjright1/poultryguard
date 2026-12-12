import { describe, expect, it } from 'vitest';
import { api } from '../api';
import { farmReducer } from '../state/farmReducer';
import { makeAudit } from '../utils/records';
import { calculateTrustScore, mintBiologicalCollateralCertificate } from './agriCredit';

describe('FLOCKORA Agri-Credit, Biological Collateral & Closed-Loop Vouchers', () => {
  it('computes a transparent Trust Score, mints a SHA-256 certificate, issues a voucher, and prevents overdraft', async () => {
    const seed = api.createInitialState();
    const trust = calculateTrustScore(seed);
    expect(trust.score).toBeGreaterThan(0);
    expect(trust.score).toBeLessThanOrEqual(100);
    expect(trust.components).toHaveLength(5);

    const cert = await mintBiologicalCollateralCertificate(seed);
    expect(cert.sha256Digest).toMatch(/^[0-9a-f]{64}$/);
    expect(cert.bcsMode).toBe('local-sha256-fallback');

    const withCert = farmReducer(seed, {
      type: 'mint-collateral-certificate',
      certificate: cert,
      audit: makeAudit('Collateral minted', cert.id),
    });

    const withApp = farmReducer(withCert, {
      type: 'submit-agri-credit-application',
      application: {
        id: 'AGRI-APP-1',
        certificateId: cert.id,
        farmerName: 'Samuel Wasswa',
        farmName: 'Kawempe Farm',
        institutionName: 'Green Acre SACCO',
        requestedAmountUgx: 200000,
        purpose: 'Feed & chicks',
        trustScoreAtSubmission: trust.score,
        status: 'Pending independent assessment',
        createdAt: '2026-12-11',
      },
      audit: makeAudit('Applied for credit', 'AGRI-APP-1'),
    });

    const approved = farmReducer(withApp, {
      type: 'decide-agri-credit-application',
      applicationId: 'AGRI-APP-1',
      decision: 'Approved',
      decidedBy: 'Green Acre SACCO Officer',
      decidedAt: '2026-12-11',
      voucher: {
        id: 'VOUCH-1',
        applicationId: 'AGRI-APP-1',
        issuerInstitution: 'Green Acre SACCO',
        recipientFarmer: 'Samuel Wasswa',
        allowedSupplierCategories: ['feed_input', 'day_old_chicks'],
        totalAmountUgx: 200000,
        remainingAmountUgx: 200000,
        status: 'Active',
        issuedAt: '2026-12-11',
      },
      audit: makeAudit('Approved credit', 'VOUCH-1'),
    });

    // Redeem 128,000 UGX for feed
    const redeemed = farmReducer(approved, {
      type: 'redeem-agri-voucher',
      voucherId: 'VOUCH-1',
      redemption: {
        id: 'red-1',
        voucherId: 'VOUCH-1',
        supplierName: 'AgriFeed Uganda',
        itemTitle: 'Layer Concentrate Mash (50 kg)',
        amountUgx: 128000,
        redeemedAt: '2026-12-11',
      },
      audit: makeAudit('Voucher redeemed', '128000'),
    });
    expect(redeemed.extension.agriCredit?.vouchers[0]?.remainingAmountUgx).toBe(72000);

    // Attempt overdraft (100,000 > remaining 72,000) -> must be rejected by reducer
    const overdraft = farmReducer(redeemed, {
      type: 'redeem-agri-voucher',
      voucherId: 'VOUCH-1',
      redemption: {
        id: 'red-2',
        voucherId: 'VOUCH-1',
        supplierName: 'AgriFeed Uganda',
        itemTitle: 'Layer Concentrate Mash (50 kg)',
        amountUgx: 100000,
        redeemedAt: '2026-12-11',
      },
      audit: makeAudit('Overdraft blocked', '100000'),
    });
    expect(overdraft.extension.agriCredit?.vouchers[0]?.remainingAmountUgx).toBe(72000);
    expect(overdraft.extension.agriCredit?.redemptions).toHaveLength(1);
  });
});
