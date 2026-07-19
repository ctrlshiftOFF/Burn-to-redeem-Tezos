import { describe, expect, it } from 'vitest'
import {
  previewTokenToObjktToken,
  stubCollectionFromDraft,
  type CampaignPreviewToken,
} from './campaign-preview-draft'

describe('campaign-preview-draft restore helpers', () => {
  const previewToken: CampaignPreviewToken = {
    id: '7',
    name: 'Edition Seven',
    imageCandidates: ['https://example.com/a.png', 'https://example.com/b.png'],
    quantity: 3,
    supply: 100,
    collectionName: 'Demo FA2',
  }

  it('previewTokenToObjktToken keeps id, name, and contract', () => {
    const token = previewTokenToObjktToken(previewToken, 'KT1abc')
    expect(token.tokenId).toBe('7')
    expect(token.name).toBe('Edition Seven')
    expect(token.faContract).toBe('KT1abc')
    expect(token.collectionName).toBe('Demo FA2')
    expect(token.thumbnailUri).toBe('https://example.com/a.png')
    expect(token.supply).toBe(100)
  })

  it('stubCollectionFromDraft builds a minimal fa2 row', () => {
    const col = stubCollectionFromDraft('KT1xyz', 'Demo FA2')
    expect(col.contract).toBe('KT1xyz')
    expect(col.name).toBe('Demo FA2')
    expect(col.type).toBe('fa2')
  })
})
