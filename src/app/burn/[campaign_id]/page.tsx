"use client"

import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Suspense } from 'react'
import { TezosToolkit } from '@taquito/taquito'
import { useTezos, type NFTToken } from '@/context/tezos-context'
import CampaignInterface, { type CampaignProps } from '@/components/campaign-interface'
import { AppChrome } from '@/components/layout/app-chrome'
import { PageLoadingState } from '@/components/layout/page-loading-state'
import {
  computeRedeemAmountMutez,
  getCampaign,
  getCampaignBySlug,
  getCampaignIdBySlug,
  getRedeemCredits,
  getRedeemFeeDefault,
  getRedeemFeeSplit,
  getRedeemMinFeeSplit,
  getRedeemPlatformSurcharge,
  getRedeemsForUser,
  burnBatchForCampaign,
  redeemForCampaign,
  type CampaignData,
  type RedeemFeeSplit,
} from '@/lib/factory'
import {
  parseBurnRouteParam,
  parseCampaignIdFromSlug,
} from '@/lib/campaign-slug'
import { getObjktGraphqlUrl, getRpcUrl, isShadownet } from '@/lib/objkt-endpoint'
import { fetchRewardTokenDisplay } from '@/lib/campaign-reward-display'
import { fetchHeldTokens, tokenImageCandidates, type ObjktHeldToken } from '@/lib/objkt'
import { fetchFa2TokensFromRpc } from '@/lib/fa2-rpc'
import { FALLBACK_REWARD_IMAGE } from '@/lib/reward-media-url'

const RPC_URL = getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)

function contractAddressesMatch(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase()
}

function filterEligibleBurnTokens(held: ObjktHeldToken[], data: CampaignData): ObjktHeldToken[] {
  return held.filter(h => {
    if (!contractAddressesMatch(h.faContract, data.burn_token_contract)) return false
    if (data.burn_token_ids.length === 0) return true
    return data.burn_token_ids.includes(Number(h.tokenId))
  })
}

async function loadHeldTokensForCampaign(
  userAddress: string,
  data: CampaignData,
  tezos: TezosToolkit | null,
): Promise<ObjktHeldToken[]> {
  let held = await fetchHeldTokens(userAddress)
  let eligible = filterEligibleBurnTokens(held, data)

  if (eligible.length === 0 && tezos && isShadownet(RPC_URL)) {
    try {
      const fromRpc = await fetchFa2TokensFromRpc(tezos, data.burn_token_contract, userAddress)
      held = fromRpc.map(t => ({ ...t, quantity: t.availableEditions }))
      eligible = filterEligibleBurnTokens(held, data)
    } catch (rpcErr) {
      console.warn('RPC fallback for burn tokens:', rpcErr)
    }
  }

  return eligible
}

type PageState =
  | { status: 'loading' }
  | { status: 'not_found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; campaignId: number; campaignData: CampaignData }

export default function CampaignPage() {
  const params = useParams()
  const rawParam = params.campaign_id
  const routeParam = typeof rawParam === 'string' ? rawParam : ''
  const parsedRoute = parseBurnRouteParam(routeParam)

  const { tezos, userAddress } = useTezos()

  const [state, setState] = useState<PageState>({ status: 'loading' })
  const [userBurnTokens, setUserBurnTokens] = useState<NFTToken[]>([])
  const [rewardToken, setRewardToken] = useState<NFTToken | null>(null)
  const [redeemCredits, setRedeemCredits] = useState(0)
  const [userRedeems, setUserRedeems] = useState(0)
  const [redeemDefaultFeeMutez, setRedeemDefaultFeeMutez] = useState(0)
  const [redeemPlatformSurchargePerThousand, setRedeemPlatformSurchargePerThousand] = useState(0)
  const [redeemFeeSplit, setRedeemFeeSplit] = useState<RedeemFeeSplit | null>(null)
  const [redeemMinFeeCommunityPerThousand, setRedeemMinFeeCommunityPerThousand] = useState<
    number | null
  >(null)

  const readTezos = typeof window !== 'undefined' ? new TezosToolkit(RPC_URL) : null

  const loadCampaign = useCallback(
    async (opts?: { silent?: boolean }): Promise<{ campaignId: number; data: CampaignData } | null> => {
      if (!routeParam) {
        setState({ status: 'not_found' })
        return null
      }

      if (!opts?.silent) {
        setState({ status: 'loading' })
      }

      try {
        const toolkit = tezos ?? readTezos
        if (!toolkit) {
          setState({ status: 'error', message: 'Tezos not initialized' })
          return null
        }

        let data: CampaignData | null = null
        let campaignId: number | null = null

        if (parsedRoute.kind === 'id' && parsedRoute.id != null) {
          campaignId = parsedRoute.id
          data = await getCampaign(toolkit, campaignId)
        } else if (parsedRoute.slug) {
          data = await getCampaignBySlug(toolkit, parsedRoute.slug)
          campaignId =
            (await getCampaignIdBySlug(toolkit, parsedRoute.slug)) ??
            parseCampaignIdFromSlug(parsedRoute.slug)
        }

        if (!data || campaignId == null || Number.isNaN(campaignId)) {
          setState({ status: 'not_found' })
          return null
        }

        const [defaultFeeMutez, platformSurchargePerThousand, feeSplit, minFeeCommunity] =
          await Promise.all([
            getRedeemFeeDefault(toolkit).catch(() => 0),
            getRedeemPlatformSurcharge(toolkit).catch(() => 0),
            getRedeemFeeSplit(toolkit).catch(() => null),
            getRedeemMinFeeSplit(toolkit).catch(() => null),
          ])
        setRedeemDefaultFeeMutez(defaultFeeMutez)
        setRedeemPlatformSurchargePerThousand(platformSurchargePerThousand)
        setRedeemFeeSplit(feeSplit)
        setRedeemMinFeeCommunityPerThousand(minFeeCommunity)

        setState({ status: 'ready', campaignId, campaignData: data })

        try {
          const objktUrl = getObjktGraphqlUrl(RPC_URL)
          const heldByFactory = await fetchRewardTokenDisplay(
            data.reward_token_contract,
            data.reward_token_id,
            objktUrl,
          )
          if (heldByFactory) setRewardToken(heldByFactory)
        } catch (err) {
          console.warn('Could not fetch reward token info from objkt:', err)
          setRewardToken({
            id: String(data.reward_token_id),
            name: data.name || `Reward #${data.reward_token_id}`,
            image: FALLBACK_REWARD_IMAGE,
            imageCandidates: [FALLBACK_REWARD_IMAGE],
          })
        }
        return { campaignId, data }
      } catch (err: unknown) {
        console.error('Error loading campaign:', err)
        const message = err instanceof Error ? err.message : 'Error loading campaign'
        setState({ status: 'error', message })
        return null
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- readTezos is window-stable
    [routeParam, parsedRoute.kind, parsedRoute.id, parsedRoute.slug, tezos],
  )

  const loadUserData = useCallback(
    async (override?: { campaignId: number; data: CampaignData }) => {
      const campaignId = override?.campaignId ?? (state.status === 'ready' ? state.campaignId : null)
      const data = override?.data ?? (state.status === 'ready' ? state.campaignData : null)
      if (!data || campaignId == null || !userAddress) return

      try {
        const eligible = await loadHeldTokensForCampaign(userAddress, data, tezos)

        setUserBurnTokens(
          eligible.map(h => {
            const imageCandidates = tokenImageCandidates(h)
            return {
              id: h.tokenId,
              name: h.name ?? `#${h.tokenId}`,
              image: imageCandidates[0] ?? 'https://placekitten.com/200/200',
              imageCandidates,
              quantity: h.quantity,
              supply: h.supply,
              collectionName: h.collectionName ?? undefined,
            }
          }),
        )
      } catch (err) {
        console.warn('Could not fetch user burn tokens:', err)
      }

      try {
        const toolkit = tezos ?? readTezos
        if (toolkit) {
          const credits = await getRedeemCredits(toolkit, campaignId, userAddress)
          setRedeemCredits(credits)
          const redeems = await getRedeemsForUser(toolkit, campaignId, userAddress)
          setUserRedeems(redeems)
        }
      } catch (err) {
        console.warn('Could not fetch redeem credits:', err)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, userAddress, tezos],
  )

  useEffect(() => {
    loadCampaign()
  }, [loadCampaign])

  useEffect(() => {
    loadUserData()
  }, [loadUserData])

  const handleBurn = async (burns: { tokenId: string; amount: number }[]) => {
    if (!tezos || !userAddress || state.status !== 'ready') {
      throw new Error('Wallet not connected')
    }
    await burnBatchForCampaign(
      tezos,
      userAddress,
      state.campaignId,
      burns.map(b => ({ tokenId: Number(b.tokenId), amount: b.amount })),
      state.campaignData.burn_token_contract,
    )
    const loaded = await loadCampaign({ silent: true })
    if (loaded) await loadUserData(loaded)
  }

  const handleRedeem = async (quantity: number = 1) => {
    if (!tezos || state.status !== 'ready') {
      throw new Error('Wallet not connected')
    }
    const [defaultFeeMutez, platformSurchargePerThousand] = await Promise.all([
      getRedeemFeeDefault(tezos).catch(() => 0),
      getRedeemPlatformSurcharge(tezos).catch(() => 0),
    ])
    const redeemAmountMutez = computeRedeemAmountMutez({
      creatorFeeMutez: state.campaignData.redeem_fee ?? 0,
      quantity,
      defaultFeeMutez,
      platformSurchargePerThousand,
    })
    await redeemForCampaign(tezos, state.campaignId, redeemAmountMutez, quantity)
    const loaded = await loadCampaign({ silent: true })
    if (loaded) await loadUserData(loaded)
  }

  const handleRefresh = () => {
    loadCampaign()
    loadUserData()
  }

  if (state.status === 'loading') {
    return (
      <AppChrome fillViewport showFooter showBrackets={false}>
        <PageLoadingState message="Loading campaign…" />
      </AppChrome>
    )
  }

  if (state.status === 'not_found') {
    return (
      <AppChrome fillViewport showFooter showBrackets={false}>
        <div className="flex h-full items-center justify-center font-mono text-[#65ff63]">
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="text-4xl">404</p>
            <p>Campaign “{routeParam}” not found.</p>
            <Link href="/" className="underline hover:text-white">
              Back to home
            </Link>
          </div>
        </div>
      </AppChrome>
    )
  }

  if (state.status === 'error') {
    return (
      <AppChrome fillViewport showFooter showBrackets={false}>
        <div className="flex h-full items-center justify-center font-mono text-[#65ff63]">
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="text-xl text-red-400">Error</p>
            <p>{state.message}</p>
            <button type="button" onClick={handleRefresh} className="underline hover:text-white">
              Try again
            </button>
          </div>
        </div>
      </AppChrome>
    )
  }

  const campaignProps: CampaignProps = {
    campaignId: state.campaignId,
    campaignData: state.campaignData,
    redeemDefaultFeeMutez,
    redeemPlatformSurchargePerThousand,
    redeemFeeSplit,
    redeemMinFeeCommunityPerThousand,
    burnTokens: userBurnTokens,
    rewardToken: rewardToken ?? {
      id: String(state.campaignData.reward_token_id),
      name: state.campaignData.name || `Reward #${state.campaignData.reward_token_id}`,
      image: FALLBACK_REWARD_IMAGE,
      imageCandidates: [FALLBACK_REWARD_IMAGE],
    },
    redeemCredits,
    userRedeems,
    onBurn: handleBurn,
    onRedeem: handleRedeem,
    onRefresh: handleRefresh,
  }

  return (
    <AppChrome
      fillViewport
      showFooter
      showBrackets={false}
      chromeTitle={state.campaignData.name}
    >
      <Suspense fallback={<PageLoadingState message="Loading…" />}>
        <CampaignInterface campaign={campaignProps} />
      </Suspense>
    </AppChrome>
  )
}
