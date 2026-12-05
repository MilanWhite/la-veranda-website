import type { EventRequest } from '../payload-types'

// Christmas catering 2026: a temporary feature. Orders are saved as event requests with the
// type below, so emails, replies, approval and the calendar all work as they do for events,
// and nothing in the database changes. To remove it, revert the merge commit.
//
// On/off: the page, popup and links show while there is an active Special (Admin → Specials)
// whose button links to /catering. Its image, if any, is the "Download Menu" file.

export const CATERING_TYPE = 'Christmas Catering'
export const CATERING_PATH = '/catering'

export const SIZES = [
  { key: 'm', name: 'Medium', short: 'M', serves: '8–10' },
  { key: 'l', name: 'Large', short: 'L', serves: '18–20' },
] as const
export type Size = (typeof SIZES)[number]['key']

type Dish = { id: string; name: string; description?: string; m: number; l: number }

export const CATERING_MENU: { title: string; dishes: Dish[] }[] = [
  {
    title: 'Pesce',
    dishes: [
      { id: 'calamari-gamberi', name: 'Calamari e Gamberi Fritti', m: 140, l: 270 },
      { id: 'cozze-diavola', name: 'Cozze Diavola w/ N’duja', m: 85, l: 160 },
      { id: 'cozze-pomodoro', name: 'Cozze Pomodoro', m: 95, l: 145 },
      {
        id: 'zuppa-di-pesce',
        name: 'Zuppa di Pesce',
        description: 'Mussels, clams, calamari, shrimp, cod',
        m: 195,
        l: 290,
      },
    ],
  },
  {
    title: 'Antipasti',
    dishes: [
      { id: 'arancini', name: 'Arancini', m: 45, l: 80 },
      { id: 'insalata-di-casa', name: 'Insalata di Casa', m: 60, l: 115 },
      { id: 'insalata-cesare', name: 'Insalata Cesare', m: 65, l: 120 },
      { id: 'insalata-caprese', name: 'Insalata Caprese', m: 70, l: 130 },
    ],
  },
  {
    title: 'Pasta',
    dishes: [
      { id: 'spaghetti-pomodoro', name: 'Spaghetti Pomodoro', m: 70, l: 130 },
      { id: 'rigatoni-bolognese', name: 'Rigatoni Bolognese', m: 85, l: 160 },
      { id: 'spaghetti-vongole', name: 'Spaghetti alle Vongole', m: 90, l: 170 },
      { id: 'mezze-rigatoni-pesto', name: 'Mezze Rigatoni al Pesto', m: 80, l: 150 },
      { id: 'orecchiette-rapini', name: 'Orecchiette con Rapini', m: 85, l: 160 },
      { id: 'penne-vodka', name: 'Penne Vodka', m: 80, l: 150 },
      { id: 'gnocchi-pomodoro', name: 'Gnocchi Pomodoro', m: 95, l: 180 },
    ],
  },
]

export const MAX_PER_TRAY = 20

// PLACEHOLDER pickup rules: to be confirmed with the restaurant before this goes live.
// With two days' notice and a last pickup on Christmas Eve, orders close after December 22.
const NOTICE_DAYS = 2
const LAST_PICKUP = '2026-12-24'
const CLOSED_WEEKDAYS = [1, 2] // Monday, Tuesday
export const PICKUP_TIMES = [
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
]

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Days that can still be ordered for (YYYY-MM-DD). Empty once ordering has closed. */
export function pickupDays(now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(now)
  const days: string[] = []
  for (let d = addDays(today, NOTICE_DAYS); d <= LAST_PICKUP; d = addDays(d, 1)) {
    if (!CLOSED_WEEKDAYS.includes(new Date(`${d}T12:00:00Z`).getUTCDay())) days.push(d)
  }
  return days
}

/** "14:00" → "14:30": the calendar needs an end time, so a pickup lasts half an hour. */
export function pickupEnd(time: string) {
  const m = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) + 30
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

// An event always has at least one adult, so an event someone named "Christmas Catering" on
// the events form is never taken for an order.
export const isCateringOrder = (r: Pick<EventRequest, 'event'>) =>
  r.event?.type === CATERING_TYPE && !r.event.adults

/** The trays ordered, one line each: "2 × Large Arancini ($160)" */
export const orderLines = (r: Pick<EventRequest, 'selections'>) =>
  (r.selections ?? []).flatMap((s) => (s.items ?? []).map((i) => i.name))
