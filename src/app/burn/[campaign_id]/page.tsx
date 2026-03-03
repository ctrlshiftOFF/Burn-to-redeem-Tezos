"use client"

import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { Suspense } from 'react'
import { TezosToolkit } from '@taquito/taquito'
import { useTezos, type NFTToken } from '@/context/tezos-context'
import CampaignInterface, { type CampaignProps } from '@/components/campaign-interface'
import {
  getCampaign,
  getRedeemCredits,
  getRedeemsForUser,
  burnBatchForCampaign,
  redeemForCampaign,
  type CampaignData,
} from '@/lib/factory'
import { getObjktGraphqlUrl, isShadownet } from '@/lib/objkt-endpoint'
import { fetchHeldTokens, pickImageUri } from '@/lib/objkt'
import { fetchFa2TokensFromRpc } from '@/lib/fa2-rpc'

const RPC_URL = process.env.NEXT_PUBLIC_TEZOS_RPC_URL ?? 'https://mainnet.api.tez.ie'

type PageState =
  | { status: 'loading' }
  | { status: 'not_found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; campaignData: CampaignData }

export default function CampaignPage() {
  const params = useParams()
  const rawId = params.campaign_id
  const campaignId = typeof rawId === 'string' ? Number(rawId) : NaN

  const { tezos, userAddress, isConnected } = useTezos()

  const [state, setState] = useState<PageState>({ status: 'loading' })
  const [userBurnTokens, setUserBurnTokens] = useState<NFTToken[]>([])
  const [rewardToken, setRewardToken] = useState<NFTToken | null>(null)
  const [redeemCredits, setRedeemCredits] = useState(0)
  const [userRedeems, setUserRedeems] = useState(0)

  // Read-only TezosToolkit for views (no wallet needed)
  const readTezos = typeof window !== 'undefined' ? new TezosToolkit(RPC_URL) : null

  const loadCampaign = useCallback(
    async (opts?: { silent?: boolean }): Promise<CampaignData | null> => {
      if (isNaN(campaignId)) {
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

        const data = await getCampaign(toolkit, campaignId)
        if (!data) {
          setState({ status: 'not_found' })
          return null
        }

        setState({ status: 'ready', campaignData: data })

        // Fetch reward token info from objkt (mainnet)
        try {
          const objktUrl = getObjktGraphqlUrl(RPC_URL)
          const heldByFactory = await fetchRewardTokenInfo(
            data.reward_token_contract,
            data.reward_token_id,
            objktUrl,
          )
          if (heldByFactory) setRewardToken(heldByFactory)
        } catch (err) {
          console.warn('Could not fetch reward token info from objkt:', err)
          setRewardToken({
            id: String(data.reward_token_id),
            name: `Reward #${data.reward_token_id}`,
            image: 'https://placekitten.com/200/200',
          })
        }
        return data
      } catch (err: any) {
        console.error('Error loading campaign:', err)
        setState({ status: 'error', message: err?.message ?? 'Error loading campaign' })
        return null
      }
    },
    [campaignId, tezos],
  )

  // Load user's eligible burn tokens + redeem credits when wallet connects.
  // When campaignDataOverride is passed (e.g. after silent refresh), use it so we don't depend on state having updated yet.
  const loadUserData = useCallback(
    async (campaignDataOverride?: CampaignData) => {
      const data = campaignDataOverride ?? (state.status === 'ready' ? state.campaignData : null)
      if (!data || !userAddress) return

      try {
        let held = await fetchHeldTokens(userAddress)
        // Shadownet: TzKT does not index balances; fetch tokens from contract via RPC
        if (held.length === 0 && tezos && isShadownet(RPC_URL)) {
          try {
            const fromRpc = await fetchFa2TokensFromRpc(tezos, data.burn_token_contract, userAddress)
            held = fromRpc.map(t => ({ ...t, quantity: t.availableEditions }))
          } catch (rpcErr) {
            console.warn('RPC fallback for burn tokens:', rpcErr)
          }
        }

        const eligible = held.filter(h => {
          if (h.faContract !== data.burn_token_contract) return false
          if (data.burn_token_ids.length === 0) return true
          return data.burn_token_ids.includes(Number(h.tokenId))
        })

        setUserBurnTokens(
          eligible.map(h => ({
            id: h.tokenId,
            name: h.name ?? `#${h.tokenId}`,
            image: pickImageUri(h) ?? 'https://placekitten.com/200/200',
            quantity: 'quantity' in h ? h.quantity : undefined,
            supply: h.supply,
            collectionName: h.collectionName ?? undefined,
          })),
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
    [state, userAddress, campaignId, tezos],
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
      campaignId,
      burns.map(b => ({ tokenId: Number(b.tokenId), amount: b.amount })),
      state.campaignData.burn_token_contract,
    )
    const newData = await loadCampaign({ silent: true })
    if (newData) await loadUserData(newData)
  }

  const handleRedeem = async (quantity: number = 1) => {
    if (!tezos || state.status !== 'ready') {
      throw new Error('Wallet not connected')
    }
    const redeemFeeMutez = state.campaignData.redeem_fee ?? 0
    await redeemForCampaign(tezos, campaignId, redeemFeeMutez, quantity)
    const newData = await loadCampaign({ silent: true })
    if (newData) await loadUserData(newData)
  }

  const handleRefresh = () => {
    loadCampaign()
    loadUserData()
  }

  if (state.status === 'loading') {
    return (
      <main className="h-screen flex items-center justify-center bg-[#03622c] text-[#65ff63] font-mono">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin" />
          <p>Loading campaign #{isNaN(campaignId) ? '?' : campaignId}...</p>
        </div>
      </main>
    )
  }

  if (state.status === 'not_found') {
    return (
      <main className="h-screen flex items-center justify-center bg-[#03622c] text-[#65ff63] font-mono">
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="text-4xl">404</p>
          <p>Campaign #{isNaN(campaignId) ? rawId : campaignId} not found.</p>
          <a href="/" className="underline hover:text-white">Back to home</a>
        </div>
      </main>
    )
  }

  if (state.status === 'error') {
    return (
      <main className="h-screen flex items-center justify-center bg-[#03622c] text-[#65ff63] font-mono">
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="text-xl text-red-400">Error</p>
          <p>{state.message}</p>
          <button onClick={handleRefresh} className="underline hover:text-white">Try again</button>
        </div>
      </main>
    )
  }

  const campaignProps: CampaignProps = {
    campaignId,
    campaignData: state.campaignData,
    burnTokens: userBurnTokens,
    rewardToken: rewardToken ?? {
      id: String(state.campaignData.reward_token_id),
      name: `Reward #${state.campaignData.reward_token_id}`,
      image: 'https://placekitten.com/200/200',
    },
    redeemCredits,
    userRedeems,
    onBurn: handleBurn,
    onRedeem: handleRedeem,
    onRefresh: handleRefresh,
  }

  return (
    <main className="h-screen flex flex-col bg-[#03622c] overflow-hidden">
      <Suspense fallback={<div className="w-full h-screen flex items-center justify-center text-[#65ff63]">Loading...</div>}>
        <CampaignInterface campaign={campaignProps} />
      </Suspense>
    </main>
  )
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Fetch basic info about a specific token from objkt (for reward display) */
async function fetchRewardTokenInfo(
  contract: string,
  tokenId: number,
  objktUrl: string,
): Promise<NFTToken | null> {
  const query = `
    query TokenInfo($contract: String!, $tokenId: String!) {
      token(where: { fa_contract: { _eq: $contract }, token_id: { _eq: $tokenId } }, limit: 1) {
        token_id
        name
        thumbnail_uri
        display_uri
        artifact_uri
      }
    }
  `
  const res = await fetch(objktUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { contract, tokenId: String(tokenId) } }),
  })
  const json = await res.json()
  const t = json.data?.token?.[0]
  if (!t) return null

  const img = ipfsToHttpLocal(t.thumbnail_uri) ?? ipfsToHttpLocal(t.display_uri) ?? ipfsToHttpLocal(t.artifact_uri)
  return {
    id: String(t.token_id),
    name: t.name ?? `#${t.token_id}`,
    image: img ?? 'https://placekitten.com/200/200',
  }
}

function ipfsToHttpLocal(uri: string | null | undefined): string | null {
  if (!uri) return null
  if (uri.startsWith('ipfs://')) return `https://ipfs.io/ipfs/${uri.slice(7)}`
  return uri
}
