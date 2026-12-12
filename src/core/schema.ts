import { z } from 'zod'
import { ATTACHMENT_TYPES, MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES } from './attachments.js'
import { callSchema } from './call.js'

const idSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/)

const shortText = z.string().max(120)
const longText = z.string().max(300)

const isRealDate = (value: string): boolean => {
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isRealDate, { message: 'Not a real calendar date' })

export const sectionSchema = z.enum(['schedule', 'talent', 'extras', 'crew', 'instructions'])
export type Section = z.infer<typeof sectionSchema>

const weatherSchema = z.strictObject({
  src: z.enum(['manual', 'met']),
  hi: z.number().min(-60).max(60).optional(),
  lo: z.number().min(-60).max(60).optional(),
  sym: z.string().max(40).optional(),
  fetchedAt: z.iso.datetime().optional(),
})

const keyTimeSchema = z.strictObject({
  id: idSchema,
  label: shortText,
  call: callSchema,
})

const locationSchema = z.strictObject({
  id: idSchema,
  name: shortText,
  address: longText.optional(),
  landmark: longText.optional(),
  parking: longText.optional(),
  lat: z.number().min(-90).max(90).optional(),
  lon: z.number().min(-180).max(180).optional(),
})

const sceneSchema = z.strictObject({
  id: idSchema,
  kind: z.enum(['scene', 'note', 'move']),
  no: shortText.optional(),
  desc: z.string().max(500),
  dn: z.enum(['D', 'N']).optional(),
  call: callSchema,
  castIds: z.array(idSchema).max(100),
  locationId: idSchema.optional(),
})

const talentSchema = z.strictObject({
  id: idSchema,
  name: shortText,
  character: shortText,
  status: shortText,
  pickup: callSchema,
  call: callSchema,
  set: callSchema,
})

const extraSchema = z.strictObject({
  id: idSchema,
  qty: z.number().int().min(1),
  character: shortText,
  call: callSchema,
  onSet: callSchema,
  optional: z.boolean().optional(),
})

const crewSchema = z.strictObject({
  id: idSchema,
  dept: shortText,
  position: shortText,
  name: shortText,
  call: callSchema,
  hero: z.boolean().optional(),
})

const instructionSchema = z.strictObject({
  id: idSchema,
  dept: z.string().min(1).max(120),
  notes: z.string().min(1).max(500),
})

// Metadata only: the bytes live in their own table and are served by the files route.
const attachmentSchema = z.strictObject({
  id: idSchema,
  name: z.string().min(1).max(120),
  type: z.enum(ATTACHMENT_TYPES),
  size: z.number().int().min(1).max(MAX_ATTACHMENT_BYTES),
  // Hidden from view links; shown to priv and edit links.
  priv: z.boolean().optional(),
})

export const docSchema = z
  .strictObject({
    v: z.literal(1),
    mock: z.boolean().optional(),
    title: z.string().max(120),
    subtitle: z.string().max(160).optional(),
    issuer: shortText,
    date: dateSchema,
    dayNo: z.number().int().min(1),
    dayTotal: z.number().int().min(1),
    generalCall: callSchema,
    note: z.string().max(2000).optional(),
    weather: weatherSchema.optional(),
    keyTimes: z.array(keyTimeSchema).max(20),
    locations: z.array(locationSchema).max(20),
    scenes: z.array(sceneSchema).max(300),
    talent: z.array(talentSchema).max(200),
    extras: z.array(extraSchema).max(100),
    crew: z.array(crewSchema).max(400),
    instructions: z.array(instructionSchema).max(40),
    attachments: z.array(attachmentSchema).max(MAX_ATTACHMENTS).optional(),
    hidden: z.array(sectionSchema).max(5),
    draft: z.boolean(),
  })
  .superRefine((doc, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message })

    if (doc.dayNo > doc.dayTotal) issue(['dayNo'], 'dayNo cannot exceed dayTotal')

    const unique = (key: 'keyTimes' | 'locations' | 'scenes' | 'talent' | 'extras' | 'crew' | 'instructions') => {
      const seen = new Set<string>()
      doc[key].forEach((row, i) => {
        if (seen.has(row.id)) issue([key, i, 'id'], 'Duplicate id')
        seen.add(row.id)
      })
    }
    unique('keyTimes')
    unique('locations')
    unique('scenes')
    unique('talent')
    unique('extras')
    unique('crew')
    unique('instructions')

    const seenFiles = new Set<string>()
    doc.attachments?.forEach((file, i) => {
      if (seenFiles.has(file.id)) issue(['attachments', i, 'id'], 'Duplicate id')
      seenFiles.add(file.id)
    })

    const talentIds = new Set(doc.talent.map((t) => t.id))
    doc.crew.forEach((c, i) => {
      if (talentIds.has(c.id)) issue(['crew', i, 'id'], 'Id already used by a talent row')
    })

    const locationIds = new Set(doc.locations.map((l) => l.id))
    doc.scenes.forEach((scene, i) => {
      scene.castIds.forEach((castId, j) => {
        if (!talentIds.has(castId)) issue(['scenes', i, 'castIds', j], 'Unknown talent id')
      })
      if (scene.locationId !== undefined && !locationIds.has(scene.locationId)) {
        issue(['scenes', i, 'locationId'], 'Unknown location id')
      }
    })

    const seenHidden = new Set<string>()
    doc.hidden.forEach((section, i) => {
      if (seenHidden.has(section)) issue(['hidden', i], 'Duplicate section')
      seenHidden.add(section)
    })
  })

export type Doc = z.infer<typeof docSchema>

const contactSchema = z.strictObject({
  phone: z
    .string()
    .regex(/^[+0-9 ()-]{3,24}$/)
    .optional(),
  email: z.email().max(120).optional(),
})

export const privateSchema = z.record(idSchema, contactSchema)
export type Private = z.infer<typeof privateSchema>

export const sheetSchema = z
  .strictObject({ doc: docSchema, private: privateSchema })
  .superRefine((sheet, ctx) => {
    const people = new Set([...sheet.doc.talent, ...sheet.doc.crew].map((p) => p.id))
    for (const key of Object.keys(sheet.private)) {
      if (!people.has(key)) {
        ctx.addIssue({ code: 'custom', path: ['private', key], message: 'Not a talent or crew id' })
      }
    }
  })

export type Sheet = z.infer<typeof sheetSchema>

export type SheetIssue = { path: string; message: string }

export type ParseSheetResult = { ok: true; data: Sheet } | { ok: false; issues: SheetIssue[] }

// Issues carry a path and message only, never the input value, which may be private.
export function parseSheet(input: unknown): ParseSheetResult {
  const result = sheetSchema.safeParse(input)
  if (result.success) return { ok: true, data: result.data }
  return {
    ok: false,
    issues: result.error.issues.map((i) => ({ path: i.path.map(String).join('.'), message: i.message })),
  }
}
