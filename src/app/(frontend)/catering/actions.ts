'use server'

import { getPayload } from 'payload'

import {
  CATERING_MENU,
  CATERING_TYPE,
  MAX_PER_TRAY,
  PICKUP_TIMES,
  pickupEnd,
  SIZES,
} from '@/lib/christmasCatering'
import { sendRequestEmails } from '@/lib/eventRequests/emails'
import { money } from '@/lib/eventRequests/summary'
import { verifyTurnstile } from '@/lib/turnstile'
import type { EventRequest } from '@/payload-types'
import config from '@/payload.config'
import { clientIp, isRateLimited } from '../lib/rateLimit'
import { getCatering } from './getCatering'

export type CateringState = {
  status: 'idle' | 'success' | 'error'
  message?: string
  errors?: Record<string, string>
  orderNumber?: number
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^[\d\s()+.-]{7,20}$/
const TOO_MANY = 'Too many orders in a short time. Please try again later, or call us.'

// Christmas catering order form. Same steps as the event request form: check → save as a
// pending event request → then email. Prices come from the menu here, never the browser.
export async function submitCateringOrder(
  _prev: CateringState,
  form: FormData,
): Promise<CateringState> {
  // Honeypot: real visitors never fill this hidden field.
  if (String(form.get('website') ?? '')) return { status: 'success' }

  const ip = await clientIp()
  if (isRateLimited(`catering-try:${ip}`, 15, 10 * 60 * 1000)) {
    return { status: 'error', message: TOO_MANY }
  }
  if (!(await verifyTurnstile(String(form.get('cf-turnstile-response') ?? ''), ip))) {
    return { status: 'error', message: 'Please complete the spam check and try again.' }
  }

  // Checked again here: the page may have been open since before ordering closed
  const catering = await getCatering()
  if (!catering) {
    return {
      status: 'error',
      message: 'Sorry, Christmas catering orders are now closed. Please call us instead.',
    }
  }

  // One line: control characters become spaces (the name ends up in the email subject)
  const text = (name: string, max: number) =>
    String(form.get(name) ?? '')
      .replace(/[\u0000-\u001f\u007f]+/g, ' ')
      .trim()
      .slice(0, max)
  const errors: Record<string, string> = {}

  const name = text('name', 150)
  const email = text('email', 200)
  const phone = text('phone', 30)
  const date = text('date', 10)
  const time = text('time', 5)
  if (!name) errors.name = 'Please enter your name.'
  if (!EMAIL.test(email)) errors.email = 'Please enter a valid email address.'
  if (!PHONE.test(phone)) errors.phone = 'Please enter a valid phone number.'
  if (!catering.days.includes(date)) errors.date = 'Please choose a pickup day.'
  if (!PICKUP_TIMES.includes(time)) errors.time = 'Please choose a pickup time.'

  let total = 0
  const selections: EventRequest['selections'] = []
  for (const section of CATERING_MENU) {
    const items: { name: string; upcharge: number }[] = []
    for (const dish of section.dishes) {
      for (const size of SIZES) {
        const quantity = Number(text(`qty.${dish.id}.${size.key}`, 4) || 0)
        if (!quantity) continue
        if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_PER_TRAY) {
          errors.order = `Please choose up to ${MAX_PER_TRAY} of each tray.`
          continue
        }
        const price = quantity * dish[size.key]
        total += price
        items.push({
          name: `${quantity} × ${size.name} ${dish.name} (${money(price)})`,
          upcharge: 0,
        })
      }
    }
    if (items.length) selections.push({ title: section.title, items })
  }
  if (!selections.length && !errors.order) errors.order = 'Please add at least one tray.'

  if (Object.keys(errors).length) {
    return { status: 'error', message: 'Please check the highlighted fields.', errors }
  }
  if (isRateLimited(`catering:${ip}`, 3, 10 * 60 * 1000)) {
    return { status: 'error', message: TOO_MANY }
  }

  const notes = String(form.get('notes') ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 3000)

  const payload = await getPayload({ config })
  let order: EventRequest
  try {
    order = await payload.create({
      collection: 'event-requests',
      data: {
        customer: { nameOrCompany: name, email, phone },
        event: {
          type: CATERING_TYPE,
          date,
          startTime: time,
          endTime: pickupEnd(time),
          adults: 0,
          kids: 0,
        },
        selections,
        details: [{ label: 'Estimated Total', value: money(total) }],
        notes,
        status: 'pending',
      },
      overrideAccess: true,
    })
  } catch (error) {
    console.error('Catering order: could not save', error)
    return {
      status: 'error',
      message: 'Sorry, your order could not be sent. Please email or call us instead.',
    }
  }

  try {
    await sendRequestEmails(payload, order)
  } catch (error) {
    // Saved already; staff can resend the emails from the admin.
    console.error('Catering order: emails failed', error)
  }

  return { status: 'success', orderNumber: order.requestNumber ?? undefined }
}
