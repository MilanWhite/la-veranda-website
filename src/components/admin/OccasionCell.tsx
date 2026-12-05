'use client'

import { CATERING_TYPE } from '@/lib/christmasCatering'

// Event type column in the requests lists. Christmas catering orders get a tag, and custom.scss
// tints their whole row, so they stand apart from event requests.
export function OccasionCell({ cellData }: { cellData?: unknown }) {
  const type = typeof cellData === 'string' ? cellData : ''
  return type === CATERING_TYPE ? <span className="lv-catering-tag">{type}</span> : <>{type}</>
}
