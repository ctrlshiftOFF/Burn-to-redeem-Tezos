export interface BurnGridLayout {
  columns: number
  rows: number | null
  variant: 'empty' | 'hero' | 'grid' | 'scroll'
}

export function getBurnGridLayout(tokenCount: number): BurnGridLayout {
  if (tokenCount <= 0) return { columns: 1, rows: 1, variant: 'empty' }
  if (tokenCount === 1) return { columns: 1, rows: 1, variant: 'hero' }
  if (tokenCount === 2) return { columns: 2, rows: 1, variant: 'grid' }
  if (tokenCount <= 9) {
    return {
      columns: 3,
      rows: Math.ceil(tokenCount / 3),
      variant: 'grid',
    }
  }
  return { columns: 3, rows: null, variant: 'scroll' }
}
