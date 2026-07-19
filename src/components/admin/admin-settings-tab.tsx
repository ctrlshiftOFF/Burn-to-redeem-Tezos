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
import type { FactoryWallets } from '@/lib/factory'
import { isValidKt1Address, isValidTezosAddress } from '@/lib/tezos-address'

interface AdminSettingsTabProps {
  platformFee: number | null
  contractBalance: number | null
  factoryWallets: FactoryWallets | null
  redeemFeeSplit: { community: number; creator: number; platform: number } | null
  redeemFeeDefault: number | null
  redeemPlatformOnlyCommunity: number | null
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
}

export function AdminSettingsTab(props: AdminSettingsTabProps) {
  const {
    platformFee,
    contractBalance,
    factoryWallets,
    redeemFeeSplit,
    redeemFeeDefault,
    redeemPlatformOnlyCommunity,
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
  } = props

  const proposedAdminValid = isValidTezosAddress(newPlatformWalletInput)
  const communityWalletValid = isValidTezosAddress(newCommunityWalletInput)

  const redeemSplitCommunity = Number(redeemSplitCommunityInput)
  const redeemSplitCreator = Number(redeemSplitCreatorInput)
  const redeemSplitPlatform = Number(redeemSplitPlatformInput)

  function isValidPercentInput(value: number): boolean {
    if (!Number.isFinite(value) || value < 0 || value > 100) return false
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

  return (
    <section className="flex flex-col gap-6">
      <AdminTabHeader
        title="Settings"
        description="Factory configuration. Fee amounts are entered and shown in TEZ unless noted as %."
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <AdminSection
          title="Platform fee"
          description="One-time fee charged when a creator launches a campaign."
        >
          <AdminTezStat label="Current platform fee" mutez={platformFee} />
          <AdminField label="New platform fee (TEZ)" hint="Amount creators pay per new campaign.">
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
          title="Redeem fee minimum"
          description="Applied when a creator sets their campaign redeem fee to 0."
        >
          <AdminTezStat label="Current minimum" mutez={redeemFeeDefault} />
          <AdminField label="New minimum (TEZ)">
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
          title="Withdraw contract TEZ"
          description="Sends the full TEZ balance of the Factory to the platform wallet."
          variant="warning"
        >
          <AdminTezStat label="Current balance" mutez={contractBalance} />
          <AdminButtonDanger
            onClick={onWithdrawExcess}
            disabled={pendingOp !== null || (contractBalance != null && contractBalance === 0)}
          >
            {pendingOp === 'withdraw' ? 'Withdrawing…' : 'Withdraw TEZ'}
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
