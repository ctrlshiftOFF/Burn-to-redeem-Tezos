import { NextRequest, NextResponse } from 'next/server'
import { TezosToolkit } from '@taquito/taquito'
import {
  cacheControlHeader,
  checkRateLimit,
  getCachedJson,
  setCachedJson,
} from '@/lib/api-protection'
import { getRpcUrl } from '@/lib/objkt-endpoint'
import { FACTORY_ADDRESS } from '@/lib/factory'
import { getAdminLeaderboard } from '@/lib/campaign-leaderboard'
import type { AdminLeaderboardResponse } from '@/lib/campaign-leaderboard-types'

export const dynamic = 'force-dynamic'
const CACHE_TTL_MS = 60_000
const CACHE_TTL_SEC = 60

function parseCampaignId(raw: string | null): number | null {
  if (!raw) return null
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 0) return null
  return value
}

export async function GET(request: NextRequest) {
  const rate = checkRateLimit(request, 'api-admin-leaderboard', { limit: 15 })
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
    )
  }

  if (!FACTORY_ADDRESS) {
    return NextResponse.json({ error: 'Factory address not configured' }, { status: 500 })
  }

  const campaignId = parseCampaignId(request.nextUrl.searchParams.get('campaignId'))
  const scopeKey = campaignId == null ? 'all' : String(campaignId)
  const cacheKey = `admin-leaderboard:${FACTORY_ADDRESS.toLowerCase()}:${scopeKey}`
  const cached = getCachedJson<AdminLeaderboardResponse>(cacheKey)
  if (cached) {
    return NextResponse.json(cached, {
      headers: { 'Cache-Control': cacheControlHeader(CACHE_TTL_SEC), 'X-Cache': 'HIT' },
    })
  }

  try {
    const tezos = new TezosToolkit(getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL))
    const payload = await getAdminLeaderboard(tezos, { campaignId })

    setCachedJson(cacheKey, payload, CACHE_TTL_MS)
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': cacheControlHeader(CACHE_TTL_SEC), 'X-Cache': 'MISS' },
    })
  } catch (error: unknown) {
    console.error('Error loading admin leaderboard:', error)
    return NextResponse.json({ error: 'Failed to load admin leaderboard' }, { status: 502 })
  }
}
