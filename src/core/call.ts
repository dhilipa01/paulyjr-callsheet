import { z } from 'zod'

/**
 * A call time on a shoot.
 * - `t`: minutes from 00:00 of the sheet date, 0 to 2879. 450 is 7:30 AM, 1500 is 1:00 AM the next day.
 * - `oc`: on call, be available with no set time.
 * - `-`: no call.
 */
export const callSchema = z.discriminatedUnion('k', [
  z.strictObject({ k: z.literal('t'), m: z.number().int().min(0).max(2879) }),
  z.strictObject({ k: z.literal('oc') }),
  z.strictObject({ k: z.literal('-') }),
])

export type Call = z.infer<typeof callSchema>
