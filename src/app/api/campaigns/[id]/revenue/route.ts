import { NextRequest, NextResponse } from 'next/server'
import { TezosToolkit } from '@taquito/taquito'
import { cacheControlHeader, checkRateLimit, getCachedJson, setCachedJson } from '@/lib/api-protection'
import { getRpcUrl } from '@/lib/objkt-endpoint'
import { FACTORY_ADDRESS } from '@/lib/factory'
import { getCampaignRevenueById } from '@/lib/campaign-revenue'
import type { CampaignRevenueResponse } from '@/lib/campaign-revenue-types'

export const dynamic = 'force-dynamic'
const CACHE_TTL_MS = 60_000
const CACHE_TTL_SEC = 60

function parseCampaignId(value: string): number | null {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0) return null
  return parsed
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const rate = checkRateLimit(request, 'api-campaign-revenue', { limit: 30 })
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
    )
  }

  if (!FACTORY_ADDRESS) {
    return NextResponse.json({ error: 'Factory address not configured' }, { status: 500 })
  }

  const campaignId = parseCampaignId(id)
  if (campaignId == null) {
    return NextResponse.json({ error: 'Invalid campaign id' }, { status: 400 })
  }

  const cacheKey = `campaign-revenue:${FACTORY_ADDRESS.toLowerCase()}:${campaignId}`
  const cached = getCachedJson<CampaignRevenueResponse>(cacheKey)
  if (cached) {
    return NextResponse.json(cached, {
      headers: { 'Cache-Control': cacheControlHeader(CACHE_TTL_SEC), 'X-Cache': 'HIT' },
    })
  }

  try {
    const tezos = new TezosToolkit(getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL))
    const revenue = await getCampaignRevenueById(tezos, campaignId)

    if (!revenue) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
    }

    setCachedJson(cacheKey, revenue, CACHE_TTL_MS)
    return NextResponse.json(revenue, {
      headers: { 'Cache-Control': cacheControlHeader(CACHE_TTL_SEC), 'X-Cache': 'MISS' },
    })
  } catch (error: unknown) {
    console.error('Error loading campaign revenue:', error)
    return NextResponse.json({ error: 'Failed to load campaign revenue' }, { status: 502 })
  }
}
