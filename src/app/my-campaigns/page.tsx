"use client"

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useTezos } from '@/context/tezos-context'
import {
  getCampaignsByCreator,
  withdrawForCampaign,
  type CampaignData,
} from '@/lib/factory'
import {
  campaignLifecycleLabel,
  getCampaignLifecycleStatus,
  isCampaignClosed,
} from '@/lib/campaign-lifecycle'

type CampaignRow = { campaignId: number; data: CampaignData }

export default function MyCampaignsPage() {
  const { tezos, userAddress, isConnected, connectWallet } = useTezos()
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [withdrawingId, setWithdrawingId] = useState<number | null>(null)
  const [withdrawModeOpen, setWithdrawModeOpen] = useState<number | null>(null)

  const load = useCallback(async () => {
    if (!tezos || !userAddress) {
      setCampaigns([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const list = await getCampaignsByCreator(tezos, userAddress)
      setCampaigns(list)
    } catch (err: unknown) {
      setCampaigns([])
      setError(err instanceof Error ? err.message : 'Failed to load campaigns')
    } finally {
      setLoading(false)
    }
  }, [tezos, userAddress])

  useEffect(() => {
    load()
  }, [load])

  const handleWithdraw = async (campaignId: number, mode: 0 | 1 | 2) => {
    if (!tezos) return
    if (mode === 2 && typeof window !== 'undefined') {
      const acknowledged = window.confirm(
        'Burn mode is irreversible. Remaining rewards will be sent to the burn address and cannot be recovered. Continue?',
      )
      if (!acknowledged) return

      const phrase = window.prompt('Type BURN to confirm irreversible close:')
      if (phrase !== 'BURN') {
        setError('Close cancelled: confirmation phrase did not match.')
        return
      }
    }

    setWithdrawModeOpen(null)
    setWithdrawingId(campaignId)
    try {
      await withdrawForCampaign(tezos, campaignId, mode)
      await load()
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Failed to close campaign')
    } finally {
      setWithdrawingId(null)
    }
  }

  if (!isConnected) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#03622c] text-[#65ff63] font-mono p-6">
        <h1 className="text-2xl font-bold mb-4">My campaigns</h1>
        <p className="text-center mb-6 opacity-90">
          Connect your wallet to see the campaigns you created.
        </p>
        <button
          type="button"
          onClick={() => connectWallet()}
          className="px-6 py-3 rounded-lg border-2 border-[#65ff63] bg-[#0a290a] text-[#65ff63] font-semibold hover:bg-[#14532d] transition-colors"
        >
          Connect wallet
        </button>
        <Link
          href="/"
          className="mt-6 text-[#65ff63] underline hover:text-white"
        >
          Back to home
        </Link>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#03622c] text-[#65ff63] font-mono p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <h1 className="text-2xl font-bold">My campaigns</h1>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-[#65ff63] underline hover:text-white"
            >
              Home
            </Link>
            <Link
              href="/create"
              className="px-4 py-2 rounded-lg border-2 border-[#65ff63] bg-[#0a290a] text-[#65ff63] font-semibold text-sm hover:bg-[#14532d] transition-colors"
            >
              New campaign
            </Link>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-4 rounded border border-red-500/50 bg-red-950/30 text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <div className="w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin" />
            <p>Loading campaigns...</p>
          </div>
        ) : campaigns.length === 0 ? (
          <div className="py-16 text-center rounded-lg border border-[#65ff63]/30 bg-[#0a290a]/50">
            <p className="opacity-90">You have not created any campaigns yet.</p>
            <Link
              href="/create"
              className="inline-block mt-4 px-4 py-2 rounded-lg border-2 border-[#65ff63] bg-[#0a290a] text-[#65ff63] font-semibold hover:bg-[#14532d] transition-colors"
            >
              Create first campaign
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {campaigns.map(({ campaignId, data }) => {
              const status = getCampaignLifecycleStatus(data)
              const isClosed = isCampaignClosed(data)
              const canWithdraw =
                !isClosed && data.reward_balance > 0 && data.creator === userAddress
              const isWithdrawing = withdrawingId === campaignId
              const showModeDropdown = withdrawModeOpen === campaignId

              return (
                <li
                  key={campaignId}
                  className="flex flex-wrap items-center gap-3 p-4 rounded-lg border border-[#65ff63]/40 bg-[#0a290a]/50"
                >
                  <span className="font-bold text-lg">#{campaignId}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      isClosed
                        ? 'bg-zinc-600 text-zinc-300'
                        : 'bg-[#65ff63]/20 text-[#65ff63]'
                    }`}
                  >
                    {campaignLifecycleLabel(status)}
                  </span>
                  <span className="opacity-80 text-sm">
                    Balance: {data.reward_balance} · Redeems: {data.total_redeems}
                  </span>
                  <div className="flex items-center gap-2 ml-auto">
                    <Link
                      href={`/burn/${campaignId}`}
                      className="px-3 py-1.5 rounded border border-[#65ff63] text-[#65ff63] text-sm hover:bg-[#65ff63]/10 transition-colors"
                    >
                      Open
                    </Link>
                    {canWithdraw && (
                      <div className="relative">
                        <button
                          type="button"
                          disabled={isWithdrawing}
                          onClick={() =>
                            setWithdrawModeOpen((id) =>
                              id === campaignId ? null : campaignId,
                            )
                          }
                          className="px-3 py-1.5 rounded border border-amber-500 text-amber-400 text-sm hover:bg-amber-500/10 disabled:opacity-50 transition-colors"
                        >
                          {isWithdrawing ? 'Closing...' : 'Close campaign'}
                        </button>
                        {showModeDropdown && (
                          <>
                            <div
                              className="fixed inset-0 z-10"
                              aria-hidden
                              onClick={() => setWithdrawModeOpen(null)}
                            />
                            <div className="absolute right-0 top-full mt-1 z-20 min-w-[200px] py-2 rounded-lg border border-[#65ff63]/50 bg-[#0a290a] shadow-lg">
                              <p className="px-3 py-1 text-xs opacity-80">
                                Send balance to:
                              </p>
                              <button
                                type="button"
                                onClick={() => handleWithdraw(campaignId, 0)}
                                className="block w-full text-left px-3 py-2 text-sm hover:bg-[#65ff63]/10"
                              >
                                Me (creator)
                              </button>
                              <button
                                type="button"
                                onClick={() => handleWithdraw(campaignId, 1)}
                                className="block w-full text-left px-3 py-2 text-sm hover:bg-[#65ff63]/10"
                              >
                                Community wallet
                              </button>
                              <button
                                type="button"
                                onClick={() => handleWithdraw(campaignId, 2)}
                                className="block w-full text-left px-3 py-2 text-sm hover:bg-[#65ff63]/10 text-amber-400"
                              >
                                Burn (irreversible)
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </main>
  )
}
