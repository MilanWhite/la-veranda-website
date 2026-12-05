'use client'

import { CATERING_TYPE } from '@/lib/christmasCatering'

// Event type column in the requests lists. Christmas catering orders are marked so custom.scss
// can tint their whole row, so they stand apart from event requests.
export function OccasionCell({ cellData }: { cellData?: unknown }) {
  const type = typeof cellData === 'string' ? cellData : ''
  return type === CATERING_TYPE ? <span className="lv-catering-tag">{type}</span> : <>{type}</>
}
