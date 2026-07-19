import { describe, expect, it } from 'vitest'
import { getBurnGridLayout } from './burn-grid-layout'

describe('getBurnGridLayout', () => {
  it.each([
    [0, 1, 1, 'empty'],
    [1, 1, 1, 'hero'],
    [2, 2, 1, 'grid'],
    [3, 3, 1, 'grid'],
    [4, 3, 2, 'grid'],
    [6, 3, 2, 'grid'],
    [7, 3, 3, 'grid'],
    [9, 3, 3, 'grid'],
    [10, 3, null, 'scroll'],
  ] as const)(
    'maps %i tokens to %i columns, %s rows, and %s mode',
    (tokenCount, columns, rows, variant) => {
      expect(getBurnGridLayout(tokenCount)).toEqual({ columns, rows, variant })
    },
  )

  it('treats negative token counts as empty', () => {
    expect(getBurnGridLayout(-1).variant).toBe('empty')
  })
})
