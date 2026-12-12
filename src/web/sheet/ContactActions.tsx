import { useId, useState } from 'react'
import type { JSX, ReactNode } from 'react'
import { mailHref, smsHref, telHref } from './links'

/** Decorative disclosure chevron: points down, rotated to point up by `[aria-expanded='true']` in CSS. */
export function Chevron(): JSX.Element {
  return (
    <svg
      className="chevron"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3.5 6 8 10.5 12.5 6" />
    </svg>
  )
}

/**
 * A grid-rows reveal. Closed content is `inert` (no focus, no taps) and `visibility: hidden`
 * once the transition ends, so keyboards and screen readers never reach it.
 */
export function Reveal({
  id,
  open,
  rows,
  children,
}: {
  id: string
  open: boolean
  rows?: boolean
  children: ReactNode
}): JSX.Element {
  return (
    <div
      id={id}
      className={rows ? 'people-reveal people-reveal--rows' : 'people-reveal'}
      data-open={open}
      inert={!open}
      role={rows ? 'presentation' : undefined}
    >
      <div className="people-reveal__inner" role={rows ? 'presentation' : undefined}>
        {children}
      </div>
    </div>
  )
}

export function ContactActions({
  name,
  phone,
  email,
}: {
  name: string
  phone?: string
  email?: string
}): JSX.Element | null {
  const panelId = useId()
  const [open, setOpen] = useState(false)

  const tel = phone ? telHref(phone) : null
  const sms = phone ? smsHref(phone) : null
  const mail = email ? mailHref(email) : null
  if (!tel && !sms && !mail) return null

  return (
    <div className="contact">
      <button
        type="button"
        className="contact__toggle"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Contact ${name}`}
        onClick={() => setOpen((value) => !value)}
      >
        Contact
        <Chevron />
      </button>
      <Reveal id={panelId} open={open}>
        <div className="contact__body">
          <p className="contact__details num">
            {tel && phone ? <span>{phone}</span> : null}
            {mail && email ? <span>{email}</span> : null}
          </p>
          <div className="contact__actions">
            {tel ? (
              <a className="action" href={tel} aria-label={`Call ${name}`}>
                Call
              </a>
            ) : null}
            {sms ? (
              <a className="action" href={sms} aria-label={`SMS ${name}`}>
                SMS
              </a>
            ) : null}
            {mail ? (
              <a className="action" href={mail} aria-label={`Email ${name}`}>
                Email
              </a>
            ) : null}
          </div>
        </div>
      </Reveal>
    </div>
  )
}
