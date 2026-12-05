import { Instrument_Serif } from 'next/font/google'

import './catering.css'

// The poster's lettering, for the title and tagline only (the rest uses the site's fonts)
const serif = Instrument_Serif({
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-xmas',
  preload: false,
})

/** Puts the poster's font on everything inside (with .xmas for its colours) */
export const xmasClass = `xmas ${serif.variable}`

// The heading from the poster, used by the page and the popup
export function CateringTitle({ as: Heading }: { as: 'h1' | 'h2' }) {
  return (
    <>
      <Heading className="xmas-title">
        Christmas <em>Catering</em>
      </Heading>
      <p className="xmas-tagline">From our kitchen to your Christmas table</p>
    </>
  )
}

export function OrderBy() {
  return (
    <p className="xmas-order-by">
      For Christmas Eve, order by <b>December 22</b>
    </p>
  )
}
