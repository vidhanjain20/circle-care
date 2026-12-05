import { z } from 'zod'
import { functionalNeeds, isValidNeeds } from '../../shared/accessibility'
import { activities, notificationKinds, weekdays } from '../../shared/domain'
export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const accessibilityFields = {
  text:z.enum(['standard','large','extra']),buttons:z.enum(['standard','large']),spacing:z.enum(['standard','roomy']),
  contrast:z.boolean(),motion:z.boolean(),simple:z.boolean(),guided:z.boolean(),readAloud:z.boolean(),
  prominentReadAloud:z.boolean(),voiceFirst:z.boolean(),showTranscripts:z.boolean(),visualAlerts:z.boolean(),
  vibration:z.boolean(),sound:z.boolean(),
}
export const preferences = z.object({
  ...accessibilityFields,notifications:z.boolean(),quietStart:time,quietEnd:time,
  categories:z.array(z.enum(notificationKinds)).max(4),checkIns:z.boolean(),
}).strict().partial()
export const accessibilityUpdate = z.discriminatedUnion('action',[
  z.object({
    action:z.literal('confirm'),
    needs:z.array(z.enum(functionalNeeds)).max(6).refine(isValidNeeds),
    overrides:z.object(accessibilityFields).strict().partial(),
    useDefaults:z.boolean().optional(),
  }).strict(),
  z.object({action:z.literal('skip')}).strict(),
  z.object({action:z.literal('reset')}).strict(),
])
export const requestInput = z.object({
  category:z.enum(['chat','tech','company','everyday','other']),description:z.string().trim().max(400),clientId:z.uuid(),
}).strict()
export const capabilities = z.object({
  name:z.string().trim().min(1).max(60),bio:z.string().trim().max(250),relationship:z.string().trim().max(120),
  connections:z.string().trim().max(160),activities:z.array(z.enum(activities)).max(8),radius:z.number().int().min(0).max(50),
  remote:z.boolean(),inPerson:z.boolean(),languages:z.string().trim().max(120),qualifications:z.string().trim().max(250),
  available:z.boolean(),onboarded:z.boolean(),
  slots:z.array(z.object({day:z.enum(weekdays),start:time,end:time}).refine(slot => slot.start < slot.end,'End time must follow start time.')).max(21),
}).strict()
