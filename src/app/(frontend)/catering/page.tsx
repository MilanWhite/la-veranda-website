import type { Metadata } from 'next'
import Link from 'next/link'

import { getSiteSettings } from '../getSiteSettings'
import { CateringForm } from './CateringForm'
import { CateringTitle, OrderBy, xmasClass } from './CateringTitle'
import { getCatering } from './getCatering'

export const metadata: Metadata = {
  alternates: { canonical: '/catering' },
  title: 'Christmas Catering',
  description:
    'Order trays of pasta, seafood and antipasti for your Christmas table from La Veranda in Woodbridge.',
}

export default async function CateringPage() {
  const [catering, settings] = await Promise.all([getCatering(), getSiteSettings()])

  return (
    <div className={xmasClass}>
      <section className="xmas-hero xmas-garland">
        <div className="xmas-hero-inner">
          <CateringTitle as="h1" />
          {catering ? (
            <>
              <OrderBy />
              {catering.menuUrl && (
                <a
                  href={catering.menuUrl}
                  className="xmas-button xmas-button-outline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Download Menu
                </a>
              )}
            </>
          ) : (
            <>
              <p className="xmas-closed">
                We’re not taking Christmas catering orders right now.
                {settings.phone && (
                  <>
                    {' '}
                    Questions? Call us at <a href={`tel:${settings.phone}`}>{settings.phone}</a>.
                  </>
                )}
              </p>
              <Link href="/menu" className="xmas-button xmas-button-outline">
                View Our Menu
              </Link>
            </>
          )}
        </div>
      </section>

      {catering && <CateringForm days={catering.days} />}
    </div>
  )
}
