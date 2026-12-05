import { cache } from 'react'

import { CATERING_PATH, pickupDays } from '@/lib/christmasCatering'
import { asMedia, getActiveSpecials } from '../lib/content'

// Christmas catering while it's on, otherwise null. It's on while an active Special's button
// links to /catering and there are still pickup days left (see lib/christmasCatering.ts).
export const getCatering = cache(async () => {
  const days = pickupDays()
  if (!days.length) return null
  const special = (await getActiveSpecials()).find((s) =>
    s.cta?.url?.trim().replace(/\/+$/, '').endsWith(CATERING_PATH),
  )
  if (!special) return null
  return { days, menuUrl: asMedia(special.image)?.url ?? null }
})
