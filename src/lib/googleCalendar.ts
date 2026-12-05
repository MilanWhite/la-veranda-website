import { randomUUID } from 'crypto'
import { JWT } from 'google-auth-library'

import type { EventRequest } from '../payload-types'
import { isCateringOrder, orderLines } from './christmasCatering'

// One-way sync: website → Google Calendar, using a service account that the calendar is
// shared with ("Make changes to events"). Timezone America/Toronto.

const TIMEZONE = 'America/Toronto'
const API = 'https://www.googleapis.com/calendar/v3'

export type CalendarResult = {
  status: 'synced' | 'removed' | 'failed' | 'skipped'
  eventId?: string
  error?: string
}

// Accepts the key as copied from the JSON file ("-----BEGIN PRIVATE KEY-----\n…"), with
// real or "\n" line breaks, or just the base64 body without the BEGIN/END lines.
function normalizeKey(raw?: string) {
  if (!raw) return null
  const key = raw
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\n/g, '\n')
  if (key.includes('-----BEGIN')) return key
  const body = key.replace(/\s+/g, '')
  return `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g)?.join('\n')}\n-----END PRIVATE KEY-----\n`
}

function credentials() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
  const key = normalizeKey(process.env.GOOGLE_PRIVATE_KEY)
  return email && key ? { email, key } : null
}

let client: JWT | null = null
function getClient() {
  const creds = credentials()
  if (!creds) return null
  client ??= new JWT({
    email: creds.email,
    key: creds.key,
    scopes: ['https://www.googleapis.com/auth/calendar.events'],
  })
  return client
}

/**
 * A request keeps the event id it got the first time (saved on the request), so approving
 * twice can never create a duplicate. New ids are random, so different sites/databases
 * writing to the same calendar (local, staging, live) never overwrite each other's events.
 * Google ids allow only a–v and 0–9 (a UUID's hex digits fit).
 */
export function newCalendarEventId() {
  return `lvreq${randomUUID().replace(/-/g, '')}`
}

function addOneDay(date: string) {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

const TIME = /^\d{2}:\d{2}$/

/** "14:00" → "14:30" */
function halfHourLater(time: string) {
  const m = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) + 30
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

function eventBody(r: EventRequest, opts: { location?: string | null; adminUrl?: string }) {
  const date = r.event.date
  const start = r.event.startTime
  // A catering order's pickup time is "TBD" until staff set one (then it lasts half an hour)
  const timed = TIME.test(start)
  const end = TIME.test(r.event.endTime) ? r.event.endTime : timed ? halfHourLater(start) : ''
  const endDate = end <= start ? addOneDay(date) : date // past midnight
  const guests = `${r.event.adults} adults${r.event.kids ? ` + ${r.event.kids} kids` : ''}`
  const catering = isCateringOrder(r)
  const lines = [
    `Request #${r.requestNumber}`,
    `${r.customer.nameOrCompany}${r.customer.contactPerson ? ` (contact: ${r.customer.contactPerson})` : ''}`,
    `Phone: ${r.customer.phone}`,
    `Email: ${r.customer.email}`,
    ...(catering ? orderLines(r) : [`Guests: ${guests}`]),
    r.notes ? `Notes: ${r.notes}` : '',
    opts.adminUrl ? `Open in admin: ${opts.adminUrl}` : '',
  ].filter(Boolean)

  return {
    summary: `${r.event.type}: ${r.customer.nameOrCompany} (${catering ? (timed ? 'pickup' : 'pickup, time TBD') : guests})`,
    description: lines.join('\n'),
    location: opts.location?.replace(/\s+/g, ' ') || undefined,
    // No time yet: an all-day entry on the pickup day
    start: timed ? { dateTime: `${date}T${start}:00`, timeZone: TIMEZONE } : { date },
    end: timed
      ? { dateTime: `${endDate}T${end}:00`, timeZone: TIMEZONE }
      : { date: addOneDay(date) },
    status: 'confirmed',
  }
}

function errorMessage(error: unknown) {
  const e = error as {
    response?: { status?: number; data?: { error?: { message?: string } } }
    message?: string
  }
  return e.response?.data?.error?.message || e.message || 'Unknown error'
}

function status(error: unknown) {
  return (error as { response?: { status?: number } }).response?.status
}

/** Creates the event, or updates it (and restores it if it was cancelled). */
export async function upsertCalendarEvent(
  calendarId: string | null | undefined,
  r: EventRequest,
  opts: { location?: string | null; adminUrl?: string } = {},
): Promise<CalendarResult> {
  const google = getClient()
  if (!google || !calendarId) return { status: 'skipped', error: 'Google Calendar is not set up' }
  const id = r.calendar?.eventId || newCalendarEventId()
  const base = `${API}/calendars/${encodeURIComponent(calendarId)}/events`
  const body = eventBody(r, opts)
  try {
    try {
      await google.request({ url: `${base}/${id}`, method: 'PUT', data: body, timeout: 10_000 })
    } catch (error) {
      if (status(error) !== 404) throw error
      await google.request({ url: base, method: 'POST', data: { id, ...body }, timeout: 10_000 })
    }
    return { status: 'synced', eventId: id }
  } catch (error) {
    return { status: 'failed', eventId: id, error: errorMessage(error) }
  }
}

export async function removeCalendarEvent(
  calendarId: string | null | undefined,
  eventId: string | null | undefined,
): Promise<CalendarResult> {
  // Never added to the calendar: nothing to remove
  if (!eventId) return { status: 'removed' }
  const google = getClient()
  if (!google || !calendarId) return { status: 'skipped', error: 'Google Calendar is not set up' }
  const id = eventId
  try {
    await google.request({
      url: `${API}/calendars/${encodeURIComponent(calendarId)}/events/${id}`,
      method: 'DELETE',
      timeout: 10_000,
    })
    return { status: 'removed', eventId: id }
  } catch (error) {
    // Already gone counts as removed.
    if (status(error) === 404 || status(error) === 410) return { status: 'removed', eventId: id }
    return { status: 'failed', eventId: id, error: errorMessage(error) }
  }
}
