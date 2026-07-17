/**
 * Campaign name / slug helpers (on-chain slug format: `{slug_base}-id{campaign_id}`).
 * Mirrors contract rules in docs/updates/campaign-name-slug.md.
 */

const SLUG_BASE_MIN = 3
const SLUG_BASE_MAX = 40
const NAME_MAX = 64
const SLUG_BASE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Strip accents, lowercase, spaces → `-`, keep a-z0-9 and hyphens. */
export function slugifyBase(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return normalized.slice(0, SLUG_BASE_MAX).replace(/-$/g, '')
}

/** Mirror contract §2.3. Returns error message or null if valid. */
export function validateSlugBase(base: string): string | null {
  if (base.length < SLUG_BASE_MIN || base.length > SLUG_BASE_MAX) {
    return `Slug must be ${SLUG_BASE_MIN}–${SLUG_BASE_MAX} characters`
  }
  if (!SLUG_BASE_RE.test(base)) {
    return 'Slug may only use lowercase letters, numbers, and single hyphens'
  }
  if (base.endsWith('-id')) {
    return 'Slug must not end with “-id”'
  }
  return null
}

export function validateCampaignName(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Campaign name is required'
  if (trimmed.length > NAME_MAX) return `Name must be at most ${NAME_MAX} characters`
  return null
}

export function buildProjectedSlug(base: string, nextId: number): string {
  return `${base}-id${nextId}`
}

export interface ParsedBurnRouteParam {
  kind: 'id' | 'slug'
  id?: number
  slug?: string
}

/** Numeric path → id; otherwise treat as full on-chain slug. */
export function parseBurnRouteParam(param: string): ParsedBurnRouteParam {
  const trimmed = param.trim()
  if (/^\d+$/.test(trimmed)) {
    return { kind: 'id', id: Number(trimmed) }
  }
  return { kind: 'slug', slug: trimmed }
}

/** Extract campaign id from `{slug_base}-id{N}`. */
export function parseCampaignIdFromSlug(slug: string): number | null {
  const match = /-id(\d+)$/.exec(slug)
  if (!match) return null
  return Number(match[1])
}
