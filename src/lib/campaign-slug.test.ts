import { describe, expect, it } from 'vitest'
import {
  buildProjectedSlug,
  parseBurnRouteParam,
  parseCampaignIdFromSlug,
  slugifyBase,
  validateCampaignName,
  validateSlugBase,
} from './campaign-slug'

describe('campaign-slug', () => {
  it('slugifyBase normalizes accents and spaces', () => {
    expect(slugifyBase('Verão Drop Edition 1')).toBe('verao-drop-edition-1')
  })

  it('validateSlugBase accepts valid bases', () => {
    expect(validateSlugBase('summer-drop')).toBeNull()
  })

  it('validateSlugBase rejects invalid shapes', () => {
    expect(validateSlugBase('ab')).not.toBeNull()
    expect(validateSlugBase('Bad')).not.toBeNull()
    expect(validateSlugBase('bad--slug')).not.toBeNull()
    expect(validateSlugBase('foo-id')).not.toBeNull()
  })

  it('validateCampaignName requires non-empty name', () => {
    expect(validateCampaignName('  ')).not.toBeNull()
    expect(validateCampaignName('My Drop')).toBeNull()
  })

  it('buildProjectedSlug and parse helpers', () => {
    expect(buildProjectedSlug('summer-drop', 50)).toBe('summer-drop-id50')
    expect(parseCampaignIdFromSlug('summer-drop-id50')).toBe(50)
    expect(parseBurnRouteParam('47')).toEqual({ kind: 'id', id: 47 })
    expect(parseBurnRouteParam('summer-drop-id50')).toEqual({
      kind: 'slug',
      slug: 'summer-drop-id50',
    })
  })
})
