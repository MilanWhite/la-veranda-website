'use client'

import { startTransition, useActionState, useEffect, useRef, useState } from 'react'
import { FaMinus, FaPlus } from 'react-icons/fa'

import {
  CATERING_MENU,
  MAX_PER_TRAY,
  PICKUP_TIMES,
  type Size,
  SIZES,
} from '@/lib/christmasCatering'
import { formatDate, formatTime, money } from '@/lib/eventRequests/summary'
import { Turnstile, type TurnstileHandle } from '../components/Turnstile'
import { type CateringState, submitCateringOrder } from './actions'

const initial: CateringState = { status: 'idle' }
const key = (dish: string, size: Size) => `${dish}.${size}`

// "Thursday, December 24" (every pickup is this year)
const dayLabel = (date: string) => formatDate(date).replace(/, \d{4}$/, '')

// The menu is the form: each dish has an M and an L button that count trays, and the order
// is sent with the customer's details below.
export function CateringForm({ days }: { days: string[] }) {
  const [state, formAction, pending] = useActionState(submitCateringOrder, initial)
  const [trays, setTrays] = useState<Record<string, number>>({})
  const [v, setV] = useState<Record<string, string>>({})
  const turnstile = useRef<TurnstileHandle>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const doneRef = useRef<HTMLElement>(null)

  // After a failed submit: new spam-check token, and scroll to the first problem. After a
  // successful one the form is replaced by a short message, so bring that into view.
  useEffect(() => {
    if (state.status === 'success') doneRef.current?.scrollIntoView({ block: 'center' })
    if (state.status !== 'error') return
    turnstile.current?.reset()
    formRef.current
      ?.querySelector('[aria-invalid="true"], .field-error, .form-error')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [state])

  if (state.status === 'success') {
    return (
      <section ref={doneRef} className="xmas-section">
        <div className="xmas-card paper xmas-done" role="status">
          <h2>Grazie! We have your order{state.orderNumber ? ` (#${state.orderNumber})` : ''}.</h2>
          <p>
            A copy has been sent to your email. We’ll reply to confirm your order, your pickup time
            and how to pay. Your order is not confirmed until you hear from us.
          </p>
        </div>
      </section>
    )
  }

  const err = state.errors ?? {}
  const order = CATERING_MENU.flatMap((s) => s.dishes).flatMap((dish) =>
    SIZES.flatMap((size) => {
      const quantity = trays[key(dish.id, size.key)] ?? 0
      return quantity
        ? [{ id: key(dish.id, size.key), dish, size, quantity, price: quantity * dish[size.key] }]
        : []
    }),
  )
  const count = order.reduce((n, o) => n + o.quantity, 0)
  const total = order.reduce((n, o) => n + o.price, 0)
  const countLabel = `${count} tray${count === 1 ? '' : 's'}`

  const change = (id: string, by: number) =>
    setTrays((t) => ({ ...t, [id]: Math.min(MAX_PER_TRAY, Math.max(0, (t[id] ?? 0) + by)) }))

  const field = (name: string) => ({
    id: `xc-${name}`,
    name,
    value: v[name] ?? '',
    onChange: (e: { target: { value: string } }) =>
      setV((prev) => ({ ...prev, [name]: e.target.value })),
    'aria-invalid': err[name] ? true : undefined,
    'aria-describedby': err[name] ? `xc-${name}-error` : undefined,
  })
  const error = (name: string) =>
    err[name] && (
      <p id={`xc-${name}-error`} className="field-error">
        {err[name]}
      </p>
    )

  return (
    <form
      ref={formRef}
      action={formAction}
      // Submit without React's automatic form reset (see EventRequestForm)
      onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        startTransition(() => formAction(form))
      }}
      noValidate
    >
      <section className="xmas-section">
        <p className="xmas-sizes">
          {SIZES.map((s) => (
            <span key={s.key}>
              <b>{s.short}</b> serves {s.serves}
            </span>
          ))}
        </p>

        <div className="xmas-menu">
          {CATERING_MENU.map((section) => (
            <div key={section.title} className="xmas-course">
              <h2 className="eyebrow">{section.title}</h2>
              <ul>
                {section.dishes.map((dish) => (
                  <li key={dish.id}>
                    <div>
                      <h3>{dish.name}</h3>
                      {dish.description && <p>{dish.description}</p>}
                    </div>
                    <div className="xmas-trays">
                      {SIZES.map((size) => {
                        const id = key(dish.id, size.key)
                        const quantity = trays[id] ?? 0
                        const what = `${size.name} ${dish.name}`
                        return (
                          <div key={id} className={quantity ? 'xmas-tray is-on' : 'xmas-tray'}>
                            {quantity > 0 && (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Remove one ${what}`}
                                  onClick={(e) => {
                                    // The last one removes this button: keep the keyboard here
                                    if (quantity === 1)
                                      e.currentTarget.parentElement
                                        ?.querySelector<HTMLElement>('.xmas-add')
                                        ?.focus()
                                    change(id, -1)
                                  }}
                                >
                                  <FaMinus />
                                </button>
                                <input type="hidden" name={`qty.${id}`} value={quantity} />
                              </>
                            )}
                            <button
                              type="button"
                              className="xmas-add"
                              aria-label={`Add one ${what}, ${money(dish[size.key])}${quantity ? `, ${quantity} in your order` : ''}`}
                              disabled={quantity >= MAX_PER_TRAY}
                              onClick={() => change(id, 1)}
                            >
                              <span>
                                <b>{size.short}</b>{' '}
                                {quantity ? `× ${quantity}` : money(dish[size.key])}
                              </span>
                              <FaPlus />
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Stays at the bottom of the screen while the menu is in view */}
        {count > 0 && (
          <div className="xmas-bar">
            <p role="status">
              {countLabel} · <b>{money(total)}</b>
            </p>
            <a href="#your-order" className="xmas-button">
              Continue
            </a>
          </div>
        )}
      </section>

      <section id="your-order" className="xmas-section">
        <div className="xmas-card paper">
          <div className="xmas-details">
            <h2>Pickup &amp; Contact</h2>
            <div className="form-grid">
              <div className="form-field form-field-wide">
                <label htmlFor="xc-name">Name</label>
                <input {...field('name')} required autoComplete="name" />
                {error('name')}
              </div>
              <div className="form-field">
                <label htmlFor="xc-email">Email</label>
                <input {...field('email')} type="email" required autoComplete="email" />
                {error('email')}
              </div>
              <div className="form-field">
                <label htmlFor="xc-phone">Phone</label>
                <input {...field('phone')} type="tel" required autoComplete="tel" />
                {error('phone')}
              </div>
              <div className="form-field">
                <label htmlFor="xc-date">Preferred Pickup Day</label>
                <select {...field('date')} required>
                  <option value="">-- Choose a day --</option>
                  {days.map((d) => (
                    <option key={d} value={d}>
                      {dayLabel(d)}
                    </option>
                  ))}
                </select>
                {error('date')}
              </div>
              <div className="form-field">
                <label htmlFor="xc-time">Preferred Pickup Time</label>
                <select {...field('time')} required>
                  <option value="">-- Choose a time --</option>
                  {PICKUP_TIMES.map((t) => (
                    <option key={t} value={t}>
                      {formatTime(t)}
                    </option>
                  ))}
                </select>
                {error('time')}
              </div>
              <div className="form-field form-field-wide">
                <label htmlFor="xc-notes">
                  Notes <span className="optional">(optional)</span>
                </label>
                <textarea
                  {...field('notes')}
                  rows={3}
                  placeholder="Allergies, or anything else we should know"
                />
              </div>
            </div>
          </div>

          <div className="xmas-summary">
            <h2>Your Order</h2>
            {order.length ? (
              <>
                <ul>
                  {order.map((o) => (
                    <li key={o.id}>
                      <span>
                        {o.quantity} × {o.size.name} {o.dish.name}
                      </span>
                      <b>{money(o.price)}</b>
                    </li>
                  ))}
                </ul>
                <p className="xmas-total">
                  <span>Estimated Total</span> <b>{money(total)}</b>
                </p>
              </>
            ) : (
              <p className="xmas-empty">Add trays from the menu above.</p>
            )}
            {!order.length && error('order')}

            {/* Honeypot: hidden from people and screen readers */}
            <div className="hp" aria-hidden>
              <label htmlFor="xc-website">Website</label>
              <input id="xc-website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <Turnstile ref={turnstile} theme="light" />
            {state.status === 'error' && state.message && (
              <p className="form-error" role="alert">
                {state.message}
              </p>
            )}
            <button type="submit" className="button-solid" disabled={pending}>
              {pending ? 'Sending…' : 'Send Order Request'}
            </button>
            <p className="xmas-fine">
              We’ll reply by email to confirm your order, your pickup time and how to pay.
            </p>
          </div>
        </div>
      </section>
    </form>
  )
}
