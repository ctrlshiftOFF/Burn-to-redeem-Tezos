import { NextRequest, NextResponse } from 'next/server'
import { TezosToolkit } from '@taquito/taquito'
import { cacheControlHeader, checkRateLimit, getCachedJson, setCachedJson } from '@/lib/api-protection'
import { getRpcUrl } from '@/lib/objkt-endpoint'
import { FACTORY_ADDRESS } from '@/lib/factory'
import {
  aggregateAdminRevenueTotals,
  getCampaignRevenueForAllCampaigns,
} from '@/lib/campaign-revenue'
import type { AdminRevenueResponse } from '@/lib/campaign-revenue-types'

export const dynamic = 'force-dynamic'
const CACHE_TTL_MS = 60_000
const CACHE_TTL_SEC = 60

export async function GET(request: NextRequest) {
  const rate = checkRateLimit(request, 'api-admin-revenue', { limit: 15 })
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
    )
  }

  if (!FACTORY_ADDRESS) {
    return NextResponse.json({ error: 'Factory address not configured' }, { status: 500 })
  }

  const cacheKey = `admin-revenue:${FACTORY_ADDRESS.toLowerCase()}`
  const cached = getCachedJson<AdminRevenueResponse>(cacheKey)
  if (cached) {
    return NextResponse.json(cached, {
      headers: { 'Cache-Control': cacheControlHeader(CACHE_TTL_SEC), 'X-Cache': 'HIT' },
    })
  }

  try {
    const tezos = new TezosToolkit(getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL))
    const campaigns = await getCampaignRevenueForAllCampaigns(tezos)
    const payload: AdminRevenueResponse = {
      campaigns,
      totals: aggregateAdminRevenueTotals(campaigns),
      source: 'tzkt',
      computedAt: new Date().toISOString(),
    }

    setCachedJson(cacheKey, payload, CACHE_TTL_MS)
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': cacheControlHeader(CACHE_TTL_SEC), 'X-Cache': 'MISS' },
    })
  } catch (error: unknown) {
    console.error('Error loading admin revenue:', error)
    return NextResponse.json({ error: 'Failed to load admin revenue' }, { status: 502 })
  }
}
