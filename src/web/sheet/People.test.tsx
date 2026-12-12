import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Crew } from './Crew'
import { ContactActions } from './ContactActions'
import { Extras } from './Extras'
import { Talent } from './Talent'
import { sampleSheet } from './sample'

const { doc } = sampleSheet
const contacts = sampleSheet.private

const secrets = Object.values(contacts).flatMap((c) => [c.phone, c.email]).filter((v): v is string => !!v)

function expectNoContactMarkup(html: string) {
  for (const secret of secrets) expect(html).not.toContain(secret)
  expect(html).not.toContain('tel:')
  expect(html).not.toContain('sms:')
  expect(html).not.toContain('mailto:')
  expect(html).not.toContain('Contact')
}

describe('people sections without contacts', () => {
  it('Talent renders no contact markup', () => {
    expectNoContactMarkup(renderToStaticMarkup(<Talent doc={doc} hour12={false} />))
  })

  it('Crew renders no contact markup', () => {
    expectNoContactMarkup(renderToStaticMarkup(<Crew doc={doc} hour12={false} />))
  })
})

describe('people sections with contacts', () => {
  it('Talent offers a Contact button and the right links', () => {
    const html = renderToStaticMarkup(<Talent doc={doc} contacts={contacts} hour12={false} />)
    expect(html).toMatch(/>Contact<svg[^>]*aria-hidden="true"/)
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('href="tel:+919000000001"')
    expect(html).toContain('href="sms:+919000000001"')
    expect(html).toContain('href="mailto:justin@mock.test"')
    expect(html).toContain('aria-label="Call Nivin Pauly"')
  })

  it('Crew offers a Contact button for people with contacts', () => {
    const html = renderToStaticMarkup(<Crew doc={doc} contacts={contacts} hour12={false} />)
    expect(html).toMatch(/>Contact<svg[^>]*aria-hidden="true"/)
  })

  it('ContactActions skips actions whose helper returns null', () => {
    const html = renderToStaticMarkup(<ContactActions name="Sam" phone="12" email="sam@mock.test" />)
    expect(html).not.toContain('tel:')
    expect(html).not.toContain('sms:')
    expect(html).toContain('mailto:sam@mock.test')
    expect(renderToStaticMarkup(<ContactActions name="Sam" phone="12" />)).toBe('')
  })

  it('closed contact content is inert', () => {
    const html = renderToStaticMarkup(<ContactActions name="Sam" phone="+919000000001" />)
    expect(html).toContain('inert=""')
  })
})

describe('crew departments', () => {
  const depts = [...new Set(doc.crew.map((c) => c.dept))]
  const html = renderToStaticMarkup(<Crew doc={doc} hour12={false} />)
  const buttons = html.match(/<button[^>]*crew__dept-button[\s\S]*?<\/button>/g) ?? []

  it('renders a button per department with a decorative chevron', () => {
    expect(buttons).toHaveLength(depts.length)
    for (const button of buttons) expect(button).toMatch(/<svg[^>]*aria-hidden="true"/)
  })

  it('opens the first department and collapses the rest', () => {
    expect(buttons[0]).toContain('aria-expanded="true"')
    for (const button of buttons.slice(1)) expect(button).toContain('aria-expanded="false"')
    const firstRow = doc.crew.find((c) => c.dept === depts[0])
    expect(html).toContain(firstRow?.name ?? 'missing')
  })
})

describe('talent and extras content', () => {
  it('Talent shows the characters', () => {
    const html = renderToStaticMarkup(<Talent doc={doc} hour12={false} />)
    expect(html).toContain('Justin')
    expect(html).toContain('Ashley')
  })

  it('Extras shows the Optional chip', () => {
    const html = renderToStaticMarkup(<Extras doc={doc} hour12={false} />)
    expect(html).toContain('class="chip">Optional</span>')
  })

  it('times follow the hour12 flag', () => {
    const h24 = renderToStaticMarkup(<Talent doc={doc} hour12={false} />)
    const h12 = renderToStaticMarkup(<Talent doc={doc} hour12 />)
    expect(h24).toContain('<span class="time">08:30</span>')
    expect(h12).toContain('<span class="time">8:30 AM</span>')
    expect(h12).not.toContain('08:30')
  })
})

describe('empty sections', () => {
  it('render nothing', () => {
    expect(renderToStaticMarkup(<Talent doc={{ ...doc, talent: [] }} hour12 />)).toBe('')
    expect(renderToStaticMarkup(<Extras doc={{ ...doc, extras: [] }} hour12 />)).toBe('')
    expect(renderToStaticMarkup(<Crew doc={{ ...doc, crew: [] }} hour12 />)).toBe('')
  })
})
