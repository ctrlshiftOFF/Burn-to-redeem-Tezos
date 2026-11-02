import {
  AdminButtonDanger,
  AdminButtonPrimary,
  AdminField,
  AdminSection,
  AdminTabHeader,
  AdminTezStat,
  adminHint,
  adminInput,
  adminLabel,
  truncateAddress,
} from '@/components/admin/admin-ui'
import { TEZ_SIGN } from '@/lib/format-tez'
import type { FactoryWallets } from '@/lib/factory'
import {
  GRACE_PERIOD_MAX_DAYS,
  GRACE_PERIOD_MIN_DAYS,
  MAX_BURN_ITEMS_HARD_CAP,
  MAX_REDEEM_QUANTITY_HARD_CAP,
  gracePeriodSecondsToDays,
} from '@/lib/factory'
import { isValidKt1Address, isValidTezosAddress } from '@/lib/tezos-address'

interface AdminSettingsTabProps {
  platformFee: number | null
  contractBalance: number | null
  factoryWallets: FactoryWallets | null
  redeemFeeSplit: { community: number; creator: number; platform: number } | null
  redeemFeeDefault: number | null
  redeemPlatformOnlyCommunity: number | null
  redeemPlatformSurcharge: number | null
  maxCreateBurnItems: number | null
  maxBurnBatchItems: number | null
  maxRedeemQuantity: number | null
  gracePeriodSeconds: number | null
  newFeeInput: string
  setNewFeeInput: (v: string) => void
  newPlatformWalletInput: string
  setNewPlatformWalletInput: (v: string) => void
  newCommunityWalletInput: string
  setNewCommunityWalletInput: (v: string) => void
  redeemFeeDefaultInput: string
  setRedeemFeeDefaultInput: (v: string) => void
  redeemSplitCommunityInput: string
  redeemSplitCreatorInput: string
  redeemSplitPlatformInput: string
  setRedeemSplitCommunityInput: (v: string) => void
  setRedeemSplitCreatorInput: (v: string) => void
  setRedeemSplitPlatformInput: (v: string) => void
  redeemPlatformOnlyCommunityInput: string
  setRedeemPlatformOnlyCommunityInput: (v: string) => void
  redeemPlatformSurchargeInput: string
  setRedeemPlatformSurchargeInput: (v: string) => void
  maxCreateBurnItemsInput: string
  setMaxCreateBurnItemsInput: (v: string) => void
  maxBurnBatchItemsInput: string
  setMaxBurnBatchItemsInput: (v: string) => void
  maxRedeemQuantityInput: string
  setMaxRedeemQuantityInput: (v: string) => void
  gracePeriodInput: string
  setGracePeriodInput: (v: string) => void
  pendingOp: string | null
  onSetFee: () => void
  onWithdrawExcess: () => void
  onWithdrawStuckTokens: (params: {
    contract_address: string
    token_id: number
    amount: number
    destination: string
  }) => void
  stuckTokensContractInput: string
  stuckTokensTokenIdInput: string
  stuckTokensAmountInput: string
  stuckTokensDestinationInput: string
  setStuckTokensContractInput: (v: string) => void
  setStuckTokensTokenIdInput: (v: string) => void
  setStuckTokensAmountInput: (v: string) => void
  setStuckTokensDestinationInput: (v: string) => void
  onProposeAdmin: () => void
  onSetCommunityWallet: () => void
  onSetRedeemFeeMin: () => void
  onSetRedeemFeeSplit: () => void
  onSetRedeemPlatformOnlySplit: () => void
  onSetRedeemPlatformSurcharge: () => void
  onSetMaxCreateBurnItems: () => void
  onSetMaxBurnBatchItems: () => void
  onSetMaxRedeemQuantity: () => void
  onSetGracePeriod: () => void
}

function isValidBurnItemsCapInput(value: string): boolean {
  if (value === '') return false
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= MAX_BURN_ITEMS_HARD_CAP
}

function isValidRedeemQuantityCapInput(value: string): boolean {
  if (value === '') return false
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= MAX_REDEEM_QUANTITY_HARD_CAP
}

function isValidGracePeriodDaysInput(value: string): boolean {
  if (value === '') return false
  const n = Number(value)
  return (
    Number.isInteger(n) &&
    n >= GRACE_PERIOD_MIN_DAYS &&
    n <= GRACE_PERIOD_MAX_DAYS
  )
}

function formatGracePeriodCurrent(seconds: number | null): string {
  if (seconds == null) return '—'
  const days = gracePeriodSecondsToDays(seconds)
  if (Number.isInteger(days)) {
    return `${days} day${days === 1 ? '' : 's'}`
  }
  return `${days.toFixed(2)} days (${seconds}s on-chain)`
}

export function AdminSettingsTab(props: AdminSettingsTabProps) {
  const {
    platformFee,
    contractBalance,
    factoryWallets,
    redeemFeeSplit,
    redeemFeeDefault,
    redeemPlatformOnlyCommunity,
    redeemPlatformSurcharge,
    maxCreateBurnItems,
    maxBurnBatchItems,
    maxRedeemQuantity,
    gracePeriodSeconds,
    newFeeInput,
    setNewFeeInput,
    newPlatformWalletInput,
    setNewPlatformWalletInput,
    newCommunityWalletInput,
    setNewCommunityWalletInput,
    redeemFeeDefaultInput,
    setRedeemFeeDefaultInput,
    redeemSplitCommunityInput,
    redeemSplitCreatorInput,
    redeemSplitPlatformInput,
    setRedeemSplitCommunityInput,
    setRedeemSplitCreatorInput,
    setRedeemSplitPlatformInput,
    redeemPlatformOnlyCommunityInput,
    setRedeemPlatformOnlyCommunityInput,
    redeemPlatformSurchargeInput,
    setRedeemPlatformSurchargeInput,
    maxCreateBurnItemsInput,
    setMaxCreateBurnItemsInput,
    maxBurnBatchItemsInput,
    setMaxBurnBatchItemsInput,
    maxRedeemQuantityInput,
    setMaxRedeemQuantityInput,
    gracePeriodInput,
    setGracePeriodInput,
    pendingOp,
    onSetFee,
    onWithdrawExcess,
    onWithdrawStuckTokens,
    stuckTokensContractInput,
    stuckTokensTokenIdInput,
    stuckTokensAmountInput,
    stuckTokensDestinationInput,
    setStuckTokensContractInput,
    setStuckTokensTokenIdInput,
    setStuckTokensAmountInput,
    setStuckTokensDestinationInput,
    onProposeAdmin,
    onSetCommunityWallet,
    onSetRedeemFeeMin,
    onSetRedeemFeeSplit,
    onSetRedeemPlatformOnlySplit,
    onSetRedeemPlatformSurcharge,
    onSetMaxCreateBurnItems,
    onSetMaxBurnBatchItems,
    onSetMaxRedeemQuantity,
    onSetGracePeriod,
  } = props

  const proposedAdminValid = isValidTezosAddress(newPlatformWalletInput)
  const communityWalletValid = isValidTezosAddress(newCommunityWalletInput)

  const redeemSplitCommunity = Number(redeemSplitCommunityInput)
  const redeemSplitCreator = Number(redeemSplitCreatorInput)
  const redeemSplitPlatform = Number(redeemSplitPlatformInput)

  function isValidPercentInput(value: number, maxPercent: number = 100): boolean {
    if (!Number.isFinite(value) || value < 0 || value > maxPercent) return false
    const perThousand = Math.round(value * 10)
    return Math.abs(value * 10 - perThousand) <= Number.EPSILON
  }

  const splitFilled =
    redeemSplitCommunityInput !== '' &&
    redeemSplitCreatorInput !== '' &&
    redeemSplitPlatformInput !== '' &&
    isValidPercentInput(redeemSplitCommunity) &&
    isValidPercentInput(redeemSplitCreator) &&
    isValidPercentInput(redeemSplitPlatform) &&
    Math.round(redeemSplitCommunity * 10) +
      Math.round(redeemSplitCreator * 10) +
      Math.round(redeemSplitPlatform * 10) ===
      1000

  const platformOnlyCommunityValue = Number(redeemPlatformOnlyCommunityInput)
  const platformOnlyCommunityValid =
    redeemPlatformOnlyCommunityInput !== '' && isValidPercentInput(platformOnlyCommunityValue)
  const platformSurchargeValue = Number(redeemPlatformSurchargeInput)
  const platformSurchargeValid =
    redeemPlatformSurchargeInput !== '' && isValidPercentInput(platformSurchargeValue, 25)

  const tokenIdValue = Number(stuckTokensTokenIdInput)
  const amountValue = Number(stuckTokensAmountInput)

  const stuckTokensValid =
    isValidKt1Address(stuckTokensContractInput) &&
    stuckTokensTokenIdInput !== '' &&
    stuckTokensAmountInput !== '' &&
    isValidTezosAddress(stuckTokensDestinationInput) &&
    Number.isInteger(tokenIdValue) &&
    tokenIdValue >= 0 &&
    Number.isInteger(amountValue) &&
    amountValue > 0

  const createBurnCapValid = isValidBurnItemsCapInput(maxCreateBurnItemsInput)
  const burnBatchCapValid = isValidBurnItemsCapInput(maxBurnBatchItemsInput)
  const redeemQuantityCapValid = isValidRedeemQuantityCapInput(maxRedeemQuantityInput)
  const gracePeriodValid = isValidGracePeriodDaysInput(gracePeriodInput)

  return (
    <section className="flex flex-col gap-6">
      <AdminTabHeader
        title="Settings"
        description={`Factory configuration. Fee amounts are entered and shown in ${TEZ_SIGN} unless noted as %.`}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <AdminSection
          title="Platform fee"
          description="One-time fee charged when a creator launches a campaign."
        >
          <AdminTezStat label="Current platform fee" mutez={platformFee} />
          <AdminField label={`New platform fee (${TEZ_SIGN})`} hint="Amount creators pay per new campaign.">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                inputMode="decimal"
                value={newFeeInput}
                onChange={(e) => setNewFeeInput(e.target.value)}
                placeholder="e.g. 5"
                className={adminInput}
              />
              <AdminButtonPrimary
                onClick={onSetFee}
                disabled={pendingOp !== null || newFeeInput === ''}
                className="sm:shrink-0"
              >
                {pendingOp === 'set_fee' ? 'Saving…' : 'Set fee'}
              </AdminButtonPrimary>
            </div>
          </AdminField>
        </AdminSection>

        <AdminSection
          title="Burn list caps"
          description={`Max token IDs per list (1–${MAX_BURN_ITEMS_HARD_CAP}). Create = campaign recipe; burn batch = one user burn tx.`}
        >
          <AdminField
            label="Create recipe (create_and_deposit)"
            current={maxCreateBurnItems != null ? String(maxCreateBurnItems) : '—'}
            hint="How many distinct burn token IDs a creator may include when launching."
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                min={1}
                max={MAX_BURN_ITEMS_HARD_CAP}
                step={1}
                value={maxCreateBurnItemsInput}
                onChange={(e) => setMaxCreateBurnItemsInput(e.target.value)}
                placeholder={`1–${MAX_BURN_ITEMS_HARD_CAP}`}
                className={`${adminInput} sm:max-w-[8rem]`}
              />
              <AdminButtonPrimary
                onClick={onSetMaxCreateBurnItems}
                disabled={pendingOp !== null || !createBurnCapValid}
                className="sm:shrink-0"
              >
                {pendingOp === 'set_max_create_burn_items' ? 'Saving…' : 'Set create cap'}
              </AdminButtonPrimary>
            </div>
          </AdminField>
          <AdminField
            label="Burn batch (burn_batch)"
            current={maxBurnBatchItems != null ? String(maxBurnBatchItems) : '—'}
            hint="How many token rows a user may burn in a single transaction."
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                min={1}
                max={MAX_BURN_ITEMS_HARD_CAP}
                step={1}
                value={maxBurnBatchItemsInput}
                onChange={(e) => setMaxBurnBatchItemsInput(e.target.value)}
                placeholder={`1–${MAX_BURN_ITEMS_HARD_CAP}`}
                className={`${adminInput} sm:max-w-[8rem]`}
              />
              <AdminButtonPrimary
                onClick={onSetMaxBurnBatchItems}
                disabled={pendingOp !== null || !burnBatchCapValid}
                className="sm:shrink-0"
              >
                {pendingOp === 'set_max_burn_batch_items' ? 'Saving…' : 'Set burn cap'}
              </AdminButtonPrimary>
            </div>
          </AdminField>
        </AdminSection>

        <AdminSection
          title="Redeem batch cap"
          description={`Max reward units per redeem call (1–${MAX_REDEEM_QUANTITY_HARD_CAP}). Bounds gas for a single FA2 payout.`}
        >
          <AdminField
            label="Redeem quantity (redeem)"
            current={maxRedeemQuantity != null ? String(maxRedeemQuantity) : '—'}
            hint="How many reward editions a user may redeem in one transaction."
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                min={1}
                max={MAX_REDEEM_QUANTITY_HARD_CAP}
                step={1}
                value={maxRedeemQuantityInput}
                onChange={(e) => setMaxRedeemQuantityInput(e.target.value)}
                placeholder={`1–${MAX_REDEEM_QUANTITY_HARD_CAP}`}
                className={`${adminInput} sm:max-w-[8rem]`}
              />
              <AdminButtonPrimary
                onClick={onSetMaxRedeemQuantity}
                disabled={pendingOp !== null || !redeemQuantityCapValid}
                className="sm:shrink-0"
              >
                {pendingOp === 'set_max_redeem_quantity' ? 'Saving…' : 'Set redeem cap'}
              </AdminButtonPrimary>
            </div>
          </AdminField>
        </AdminSection>

        <AdminSection
          title="Grace period"
          description={`Window after natural end_time (creator withdraw) or creator close (holder redeem) before claim_expired. Set in whole days (${GRACE_PERIOD_MIN_DAYS}–${GRACE_PERIOD_MAX_DAYS}). Changing applies immediately to open campaigns.`}
        >
          <AdminField
            label="Grace period (days)"
            current={formatGracePeriodCurrent(gracePeriodSeconds)}
            hint={`Integer days only (${GRACE_PERIOD_MIN_DAYS}–${GRACE_PERIOD_MAX_DAYS}). Sent on-chain as seconds.`}
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                min={GRACE_PERIOD_MIN_DAYS}
                max={GRACE_PERIOD_MAX_DAYS}
                step={1}
                value={gracePeriodInput}
                onChange={(e) => setGracePeriodInput(e.target.value)}
                placeholder={`${GRACE_PERIOD_MIN_DAYS}–${GRACE_PERIOD_MAX_DAYS}`}
                className={`${adminInput} sm:max-w-[8rem]`}
              />
              <AdminButtonPrimary
                onClick={onSetGracePeriod}
                disabled={pendingOp !== null || !gracePeriodValid}
                className="sm:shrink-0"
              >
                {pendingOp === 'set_grace_period' ? 'Saving…' : 'Set grace period'}
              </AdminButtonPrimary>
            </div>
          </AdminField>
        </AdminSection>

        <AdminSection
          title="Redeem fee minimum"
          description="Applied when a creator sets their campaign redeem fee to 0."
        >
          <AdminTezStat label="Current minimum" mutez={redeemFeeDefault} />
          <AdminField label={`New minimum (${TEZ_SIGN})`}>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                inputMode="decimal"
                value={redeemFeeDefaultInput}
                onChange={(e) => setRedeemFeeDefaultInput(e.target.value)}
                placeholder="e.g. 0.5"
                className={adminInput}
              />
              <AdminButtonPrimary
                onClick={onSetRedeemFeeMin}
                disabled={pendingOp !== null || redeemFeeDefaultInput === ''}
                className="sm:shrink-0"
              >
                {pendingOp === 'set_redeem_fee_default' ? 'Saving…' : 'Set minimum'}
              </AdminButtonPrimary>
            </div>
          </AdminField>
        </AdminSection>

        <AdminSection
          title="Redeem fee split"
          description="When the creator defines a redeem fee — community / creator / platform (%)."
        >
          <p className="text-sm font-semibold text-[#b8ffc0]">
            Current:{' '}
            {redeemFeeSplit != null
              ? `${redeemFeeSplit.community / 10}% / ${redeemFeeSplit.creator / 10}% / ${redeemFeeSplit.platform / 10}%`
              : '—'}
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1">
              <span className={adminLabel}>Community %</span>
              <input
                type="number"
                value={redeemSplitCommunityInput}
                onChange={(e) => setRedeemSplitCommunityInput(e.target.value)}
                placeholder="20"
                className={`${adminInput} w-24`}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={adminLabel}>Creator %</span>
              <input
                type="number"
                value={redeemSplitCreatorInput}
                onChange={(e) => setRedeemSplitCreatorInput(e.target.value)}
                placeholder="75"
                className={`${adminInput} w-24`}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={adminLabel}>Platform %</span>
              <input
                type="number"
                value={redeemSplitPlatformInput}
                onChange={(e) => setRedeemSplitPlatformInput(e.target.value)}
                placeholder="5"
                className={`${adminInput} w-24`}
              />
            </label>
            <AdminButtonPrimary
              onClick={onSetRedeemFeeSplit}
              disabled={pendingOp !== null || !splitFilled}
            >
              {pendingOp === 'set_redeem_fee_split' ? 'Saving…' : 'Set split'}
            </AdminButtonPrimary>
          </div>
          <p className={`text-[11px] ${adminHint}`}>Values must sum to 100%.</p>
        </AdminSection>

        <AdminSection
          title="Platform-only split"
          description="When creator chose 0 — community % (remainder goes to platform)."
        >
          <p className="text-sm font-semibold text-[#b8ffc0]">
            Current community share:{' '}
            {redeemPlatformOnlyCommunity != null
              ? `${redeemPlatformOnlyCommunity / 10}%`
              : '—'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="number"
              value={redeemPlatformOnlyCommunityInput}
              onChange={(e) => setRedeemPlatformOnlyCommunityInput(e.target.value)}
              placeholder="20"
              className={`${adminInput} sm:max-w-[8rem]`}
            />
            <AdminButtonPrimary
              onClick={onSetRedeemPlatformOnlySplit}
              disabled={pendingOp !== null || !platformOnlyCommunityValid}
              className="sm:shrink-0"
            >
              {pendingOp === 'set_default_fee_split' ? 'Saving…' : 'Set split'}
            </AdminButtonPrimary>
          </div>
        </AdminSection>

        <AdminSection
          title="Creator fee surcharge"
          description="Platform extra charged once per redeem call when creator fee is above 0. Bound to 25% max and capped in mutez by the current default redeem fee."
        >
          <p className="text-sm font-semibold text-[#b8ffc0]">
            Current surcharge:{' '}
            {redeemPlatformSurcharge != null
              ? `${redeemPlatformSurcharge / 10}%`
              : '—'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="number"
              min={0}
              max={25}
              step={0.1}
              value={redeemPlatformSurchargeInput}
              onChange={(e) => setRedeemPlatformSurchargeInput(e.target.value)}
              placeholder="0–25"
              className={`${adminInput} sm:max-w-[8rem]`}
            />
            <AdminButtonPrimary
              onClick={onSetRedeemPlatformSurcharge}
              disabled={pendingOp !== null || !platformSurchargeValid}
              className="sm:shrink-0"
            >
              {pendingOp === 'set_platform_surcharge' ? 'Saving…' : 'Set surcharge'}
            </AdminButtonPrimary>
          </div>
        </AdminSection>

        <AdminSection
          title="Platform admin"
          description="Two-step transfer: propose an address, then they accept from their wallet."
        >
          <AdminField
            label="Current admin"
            current={
              factoryWallets?.platformWallet
                ? truncateAddress(factoryWallets.platformWallet)
                : '—'
            }
          >
            {factoryWallets?.pendingAdmin && (
              <p className="text-sm font-semibold text-amber-200">
                Pending: {truncateAddress(factoryWallets.pendingAdmin)}
              </p>
            )}
            <input
              type="text"
              value={newPlatformWalletInput}
              onChange={(e) => setNewPlatformWalletInput(e.target.value)}
              placeholder="tz1…"
              className={adminInput}
            />
            <AdminButtonPrimary
              onClick={onProposeAdmin}
              disabled={pendingOp !== null || !proposedAdminValid}
              className="self-start"
            >
              {pendingOp === 'propose_admin' ? 'Proposing…' : 'Propose admin'}
            </AdminButtonPrimary>
          </AdminField>
        </AdminSection>

        <AdminSection
          title="Community wallet"
          description="Receives unclaimed rewards after the grace period."
        >
          <AdminField
            label="Current wallet"
            current={
              factoryWallets?.communityWallet
                ? truncateAddress(factoryWallets.communityWallet)
                : '—'
            }
          >
            <input
              type="text"
              value={newCommunityWalletInput}
              onChange={(e) => setNewCommunityWalletInput(e.target.value)}
              placeholder="tz1…"
              className={adminInput}
            />
            <AdminButtonPrimary
              onClick={onSetCommunityWallet}
              disabled={pendingOp !== null || !communityWalletValid}
              className="self-start"
            >
              {pendingOp === 'set_community_wallet' ? 'Saving…' : 'Set wallet'}
            </AdminButtonPrimary>
          </AdminField>
        </AdminSection>

        <AdminSection
          title={`Withdraw contract ${TEZ_SIGN}`}
          description={`Sends the full ${TEZ_SIGN} balance of the Factory to the platform wallet.`}
          variant="warning"
        >
          <AdminTezStat label="Current balance" mutez={contractBalance} />
          <AdminButtonDanger
            onClick={onWithdrawExcess}
            disabled={pendingOp !== null || (contractBalance != null && contractBalance === 0)}
          >
            {pendingOp === 'withdraw' ? 'Withdrawing…' : `Withdraw ${TEZ_SIGN}`}
          </AdminButtonDanger>
        </AdminSection>

        <AdminSection
          title="Recover stuck tokens"
          description="Withdraw FA2 tokens sent to the Factory by mistake. Do not remove tokens from active campaigns."
          variant="warning"
        >
          <div className="flex flex-col gap-3">
            <AdminField label="FA2 contract">
              <input
                type="text"
                value={stuckTokensContractInput}
                onChange={(e) => setStuckTokensContractInput(e.target.value)}
                placeholder="KT1…"
                className={adminInput}
              />
            </AdminField>
            <div className="grid grid-cols-2 gap-3">
              <AdminField label="Token ID">
                <input
                  type="text"
                  value={stuckTokensTokenIdInput}
                  onChange={(e) => setStuckTokensTokenIdInput(e.target.value)}
                  placeholder="0"
                  className={adminInput}
                />
              </AdminField>
              <AdminField label="Amount">
                <input
                  type="text"
                  value={stuckTokensAmountInput}
                  onChange={(e) => setStuckTokensAmountInput(e.target.value)}
                  placeholder="1"
                  className={adminInput}
                />
              </AdminField>
            </div>
            <AdminField label="Destination">
              <input
                type="text"
                value={stuckTokensDestinationInput}
                onChange={(e) => setStuckTokensDestinationInput(e.target.value)}
                placeholder="tz1… or KT1…"
                className={adminInput}
              />
            </AdminField>
            <AdminButtonDanger
              onClick={() =>
                onWithdrawStuckTokens({
                  contract_address: stuckTokensContractInput.trim(),
                  token_id: Number(stuckTokensTokenIdInput),
                  amount: Number(stuckTokensAmountInput),
                  destination: stuckTokensDestinationInput.trim(),
                })
              }
              disabled={pendingOp !== null || !stuckTokensValid}
              className="self-start"
            >
              {pendingOp === 'withdraw_stuck_tokens' ? 'Withdrawing…' : 'Recover tokens'}
            </AdminButtonDanger>
          </div>
        </AdminSection>
      </div>
    </section>
  )
}
