import { describe, expect, it } from 'vitest';
import {
  computeRewardCapacity,
  formatCount,
  formatLimitsWindowSummary,
  formatPerAddressSummary,
  getBurnRecipeNotice,
  getLimitsRecipeNotice,
  getPreviewValidationError,
  getRewardCapacityNotice,
  getRewardRecipeNotice,
  getSubmitValidationError,
  getTimeWindowError,
  getWizardStepIssues,
  guideNotice,
  maxCreditsFromBurnSupply,
  MAX_BURN_TOKENS,
  normalizeNat,
  type WizardStepCheckInput,
} from './wizard-validation';

describe('wizard-validation', () => {
  it('normalizes nat values with floor and minimum', () => {
    expect(normalizeNat(3.9, { min: 1, fallback: 1 })).toBe(3);
    expect(normalizeNat(0, { min: 1, fallback: 1 })).toBe(1);
    expect(normalizeNat(Number.NaN, { min: 0, fallback: 0 })).toBe(0);
  });

  it('validates time window order', () => {
    const now = new Date(2026, 6, 1, 12, 0, 0);
    expect(getTimeWindowError('2026-07-08T10:00', '2026-07-08T09:00', now)).toBe(
      'Start time must be earlier than end time.',
    );
    expect(getTimeWindowError('2026-07-08T09:00', '2026-07-08T10:00', now)).toBeNull();
    expect(getTimeWindowError('', '', now)).toBeNull();
    expect(getTimeWindowError('2026-07-08T09:00', '', now)).toBeNull();
    expect(getTimeWindowError('', '2026-07-08T10:00', now)).toBeNull();
  });

  it('rejects a time that is not a real date, is in the past, or is too far out', () => {
    const now = new Date(2026, 6, 1, 12, 30, 45);
    expect(getTimeWindowError('not-a-date', '', now)).toBe('Start time is not a valid date.');
    expect(getTimeWindowError('', '2026-02-31T10:00', now)).toBe('End time is not a valid date.');
    expect(getTimeWindowError('2026-07-01T12:29', '', now)).toBe('Start time must be now or later.');
    expect(getTimeWindowError('2026-07-01T12:30', '', now)).toBeNull();
    expect(getTimeWindowError('', '2026-07-01T12:30', now)).toBe('End time must be in the future.');
    expect(getTimeWindowError('', '2026-07-01T12:31', now)).toBeNull();
    expect(getTimeWindowError('2036-07-01T12:31', '', now)).toBe('Start time must be within 10 years.');
    expect(getTimeWindowError('', '2036-07-01T12:31', now)).toBe('End time must be within 10 years.');
  });

  it('rejects burn token count over contract max', () => {
    const err = getSubmitValidationError({
      burnContract: 'KT1AAA',
      redeemContract: 'KT1BBB',
      redeemTokenId: '0',
      burnTokenCount: MAX_BURN_TOKENS + 1,
      maxBurnTokens: MAX_BURN_TOKENS,
      rewardAmount: 1,
      rewardDeposit: 10,
      startTime: '',
      endTime: '',
      platformFee: 1,
    });
    expect(err).toBe(`You can select up to ${MAX_BURN_TOKENS} burn tokens.`);
  });

  it('respects a lower on-chain create cap', () => {
    const err = getSubmitValidationError({
      burnContract: 'KT1AAA',
      redeemContract: 'KT1BBB',
      redeemTokenId: '0',
      burnTokenCount: 6,
      maxBurnTokens: 5,
      rewardAmount: 1,
      rewardDeposit: 10,
      startTime: '',
      endTime: '',
      platformFee: 1,
    });
    expect(err).toBe('You can select up to 5 burn tokens.');
  });

  it('rejects non-divisible reward deposit', () => {
    const err = getSubmitValidationError({
      burnContract: 'KT1AAA',
      redeemContract: 'KT1BBB',
      redeemTokenId: '0',
      burnTokenCount: 1,
      rewardAmount: 3,
      rewardDeposit: 10,
      startTime: '',
      endTime: '',
      platformFee: 1,
    });
    expect(err).toContain('must be a multiple');
  });

  it('rejects a deposit the burn supply cannot redeem', () => {
    const err = getSubmitValidationError({
      burnContract: 'KT1AAA',
      redeemContract: 'KT1BBB',
      redeemTokenId: '0',
      burnTokenCount: 1,
      rewardAmount: 1,
      rewardDeposit: 100,
      startTime: '',
      endTime: '',
      platformFee: 1,
      maxCredits: 50,
      creditsPerRedeem: 1,
    });
    expect(err).toContain('locks 50 editions');
  });

  it('does not apply burn-supply coverage to preview', () => {
    expect(getPreviewValidationError({
      burnContract: 'KT1AAA',
      redeemContract: 'KT1BBB',
      redeemTokenId: '0',
      burnTokenCount: 1,
      rewardAmount: 1,
      rewardDeposit: 100,
      startTime: '',
      endTime: '',
    })).toBeNull();
  });

  it('allows preview validation without platform fee loaded', () => {
    expect(
      getPreviewValidationError({
        burnContract: 'KT1AAA',
        redeemContract: 'KT1BBB',
        redeemTokenId: '0',
        burnTokenCount: 1,
        rewardAmount: 1,
        rewardDeposit: 10,
        startTime: '',
        endTime: '',
      }),
    ).toBeNull();
  });

  it('rejects custom redeem fee below default', () => {
    const err = getSubmitValidationError({
      burnContract: 'KT1AAA',
      redeemContract: 'KT1BBB',
      redeemTokenId: '0',
      burnTokenCount: 1,
      rewardAmount: 1,
      rewardDeposit: 10,
      startTime: '',
      endTime: '',
      platformFee: 1,
      redeemFeeTez: 1,
      redeemFeeDefaultTez: 5,
    });
    expect(err).toContain('Custom creator fee must be at least 5 XTZ');
  });

  it('accepts redeem fee as 0 or at least default', () => {
    const asDefault = getSubmitValidationError({
      burnContract: 'KT1AAA',
      redeemContract: 'KT1BBB',
      redeemTokenId: '0',
      burnTokenCount: 1,
      rewardAmount: 1,
      rewardDeposit: 10,
      startTime: '',
      endTime: '',
      platformFee: 1,
      redeemFeeTez: 0,
      redeemFeeDefaultTez: 5,
    });
    const asCustom = getSubmitValidationError({
      burnContract: 'KT1AAA',
      redeemContract: 'KT1BBB',
      redeemTokenId: '0',
      burnTokenCount: 1,
      rewardAmount: 1,
      rewardDeposit: 10,
      startTime: '',
      endTime: '',
      platformFee: 1,
      redeemFeeTez: 5,
      redeemFeeDefaultTez: 5,
    });
    expect(asDefault).toBeNull();
    expect(asCustom).toBeNull();
  });
});

function readyStep(overrides: Partial<WizardStepCheckInput> = {}): WizardStepCheckInput {
  return {
    burnContract: 'KT1AAA',
    burnTokenCount: 1,
    redeemContract: 'KT1BBB',
    redeemTokenId: '2',
    rewardTokenBlocked: false,
    rewardAmount: 1,
    rewardDeposit: 100,
    redeemFeeTez: 0,
    redeemFeeDefaultTez: 5,
    depositWithinLimit: true,
    maxCredits: 50,
    creditsPerRedeem: 1,
    startTime: '',
    endTime: '',
    campaignName: 'Drop',
    slugBase: 'drop',
    ...overrides,
  };
}

describe('reward capacity', () => {
  it('counts credits from each burn token ratio', () => {
    expect(maxCreditsFromBurnSupply([
      { availableEditions: 100, editionsPerCredit: 2 },
      { availableEditions: 10, editionsPerCredit: 3 },
    ])).toBe(53);
  });

  it('locks editions when credits per redeem cannot cover the deposit', () => {
    const capacity = computeRewardCapacity({
      maxCredits: 50,
      creditsPerRedeem: 1,
      editionsPerRedeem: 1,
      rewardDeposit: 100,
    });
    expect(capacity.strandedEditions).toBe(50);
    expect(capacity.redeemsByCredits).toBe(50);
    const issues = getWizardStepIssues(readyStep());
    expect(issues.map(issue => issue.code)).toEqual(['reward-capacity']);
    expect(issues[0]).toMatchObject({ step: 4, level: 'err' });
    expect(issues[0]?.message).toContain('locks 50 editions');
  });

  it('treats a higher editions-per-redeem as using the same deposit', () => {
    const capacity = computeRewardCapacity({
      maxCredits: 50,
      creditsPerRedeem: 1,
      editionsPerRedeem: 2,
      rewardDeposit: 100,
    });
    expect(capacity.strandedEditions).toBe(0);
    expect(capacity.redeemsByDeposit).toBe(50);
    expect(getWizardStepIssues(readyStep({ rewardAmount: 2 }))).toEqual([]);
  });

  it('blocks a campaign that cannot complete a single redeem', () => {
    const message = getWizardStepIssues(readyStep({ creditsPerRedeem: 51 }))[0]?.message;
    expect(message).toContain('No redeem can be completed');
  });

  it('does not block a scarcer reward pool', () => {
    const capacity = computeRewardCapacity({
      maxCredits: 50,
      creditsPerRedeem: 1,
      editionsPerRedeem: 1,
      rewardDeposit: 30,
    });
    expect(getRewardCapacityNotice(capacity)).toContain('burns stop');
    expect(getWizardStepIssues(readyStep({ rewardDeposit: 30 }))).toEqual([]);
  });

  it('states the burn ratio and the open limits as choices', () => {
    expect(getBurnRecipeNotice([1, 1], 12)).toBe('1 edition burns for 1 credit. Up to 12 credits.');
    expect(getBurnRecipeNotice([2, 1], 4)).toBe('Editions per credit differ by token. Up to 4 credits.');
    expect(formatLimitsWindowSummary('', '')).toBe('Stays open');
    expect(formatLimitsWindowSummary('2026-12-02T15:00', '2026-12-20T18:00')).toBe('2 Dec 2026 – 20 Dec 2026');
    expect(formatPerAddressSummary(0)).toBe('Unlimited redeems');
    expect(formatPerAddressSummary(1)).toBe('1 redeem per wallet');
    expect(getLimitsRecipeNotice('', '', 0)).toBe('Stays open until closed. Unlimited redeems per wallet.');
    expect(getLimitsRecipeNotice('2026-12-02T15:00', '', 3)).toBe(
      'Opens 2 Dec 2026, 15:00. No end. 3 redeems per wallet.',
    );
  });

  it('states the redeem recipe for a deposit the burn supply can fund', () => {
    expect(formatCount(1, 'credit', 'credits')).toBe('1 credit');
    expect(getRewardRecipeNotice({
      creditsPerRedeem: 1,
      editionsPerRedeem: 1,
      redeemsByDeposit: 38,
      collectorPaysLabel: '5 ꜩ',
    })).toBe('1 credit redeems 1 edition. Deposit covers 38 redeems. Collector pays 5 ꜩ.');
    expect(getRewardRecipeNotice({
      creditsPerRedeem: 2,
      editionsPerRedeem: 3,
      redeemsByDeposit: 1,
      collectorPaysLabel: null,
    })).toBe('2 credits redeem 3 editions. Deposit covers 1 redeem.');
  });

  it('lists every empty step when nothing is filled', () => {
    const issues = getWizardStepIssues(readyStep({
      burnContract: '',
      burnTokenCount: 0,
      redeemContract: '',
      redeemTokenId: '',
      maxCredits: null,
      campaignName: '',
      slugBase: '',
    }));
    expect(issues.map(issue => issue.code)).toEqual([
      'burn-collection',
      'burn-tokens',
      'reward-collection',
      'reward-token',
      'name',
      'slug',
    ]);
    expect(issues.every(issue => issue.level === 'err')).toBe(true);
  });

  it('hints the first open gap, then only the menu that is open', () => {
    const issues = getWizardStepIssues(readyStep({
      burnContract: '',
      burnTokenCount: 0,
      campaignName: '',
      slugBase: '',
    }));
    expect(guideNotice(1, null, issues, false)).toMatchObject({
      level: 'hint',
      code: 'guide',
      message: 'Select a burn collection.',
    });
    expect(guideNotice(1, 'selection', issues, false)?.message).toBe('Select a burn collection.');
    expect(guideNotice(5, null, issues, false)?.message).toBe('Campaign name is required');
    expect(guideNotice(5, 'slug', issues, false)?.message).toBe('Slug must be 3–40 characters');
    expect(guideNotice(5, 'max', issues, false)).toBeNull();
    expect(guideNotice(5, 'window', issues, false)).toBeNull();
  });

  it('drops the hint when the step is valid or its error is already revealed', () => {
    const missingCollection = getWizardStepIssues(readyStep({ burnContract: '' }));
    expect(guideNotice(1, null, missingCollection, true)).toBeNull();
    expect(guideNotice(1, 'selection', missingCollection, true)).toBeNull();

    const ready = getWizardStepIssues(readyStep({ maxCredits: null }));
    expect(guideNotice(1, null, ready, false)).toBeNull();
    expect(guideNotice(4, 'fee', ready, false)).toBeNull();
    expect(guideNotice(6, null, missingCollection, false)).toBeNull();
  });

  it('hints the open fee row only when that fee is the problem', () => {
    const issues = getWizardStepIssues(readyStep({
      redeemFeeTez: 1,
      redeemFeeDefaultTez: 5,
      maxCredits: null,
      rewardDeposit: 1,
    }));
    expect(guideNotice(4, null, issues, false)?.message).toContain('at least');
    expect(guideNotice(4, 'fee', issues, false)?.message).toContain('at least');
    expect(guideNotice(4, 'credits', issues, false)).toBeNull();
    expect(guideNotice(4, 'editions', issues, false)).toBeNull();
  });

  it('flags redeem fee below default on step 4', () => {
    const issues = getWizardStepIssues(readyStep({
      redeemFeeTez: 1,
      redeemFeeDefaultTez: 5,
      maxCredits: null,
      rewardDeposit: 1,
    }));
    expect(issues).toEqual([
      expect.objectContaining({
        step: 4,
        code: 'redeem-fee',
      }),
    ]);
  });
});
