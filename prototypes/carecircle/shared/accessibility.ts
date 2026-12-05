import type { Role } from './domain'

export const functionalNeeds = ['motor','vision','hearing','simple','typing','guidance','standard'] as const
export type FunctionalNeed = typeof functionalNeeds[number]
export interface AccessibilitySettings {
  text: 'standard' | 'large' | 'extra'
  buttons: 'standard' | 'large'
  spacing: 'standard' | 'roomy'
  contrast: boolean
  motion: boolean
  simple: boolean
  guided: boolean
  readAloud: boolean
  prominentReadAloud: boolean
  voiceFirst: boolean
  showTranscripts: boolean
  visualAlerts: boolean
  sound: boolean
  vibration: boolean
}
export interface AccessibilityProfile {
  status: 'pending' | 'skipped' | 'confirmed'
  needs: FunctionalNeed[]
  overrides: Partial<AccessibilitySettings>
}
export interface DeviceAccessibility {
  speech: boolean
  recording: boolean
  vibration: boolean
  reducedMotion: boolean
}
export type AccessibilityUpdate =
  | {action: 'confirm'; needs: FunctionalNeed[]; overrides: Partial<AccessibilitySettings>; useDefaults?: boolean}
  | {action: 'skip' | 'reset'}

export const defaultAccessibility: AccessibilitySettings = {
  text:'standard',buttons:'standard',spacing:'standard',contrast:false,motion:false,simple:false,
  guided:false,readAloud:true,prominentReadAloud:false,voiceFirst:false,showTranscripts:false,
  visualAlerts:true,sound:false,vibration:false,
}
export function accessibilityPatch(value: Partial<AccessibilitySettings>): Partial<AccessibilitySettings> {
  return Object.fromEntries(Object.keys(defaultAccessibility).filter(key => Object.hasOwn(value,key))
    .map(key => [key,value[key as keyof AccessibilitySettings]]))
}
export function legacyAccessibilityProfile(role: Role, settings: Partial<AccessibilitySettings>): AccessibilityProfile {
  const legacyDefaults = {...defaultAccessibility,text:role === 'gerald' ? 'large' : 'standard'}
  return {status:'pending',needs:[],overrides:Object.fromEntries(Object.entries(accessibilityPatch(settings))
    .filter(([key,value]) => value !== legacyDefaults[key as keyof AccessibilitySettings]))}
}

export function isValidNeeds(needs: readonly FunctionalNeed[]) {
  return new Set(needs).size === needs.length && (!needs.includes('standard') || needs.length === 1)
}

export function recommendAccessibility(needs: readonly FunctionalNeed[]): AccessibilitySettings {
  const selected = new Set(needs.includes('standard') ? [] : needs)
  return {
    ...defaultAccessibility,
    text:selected.has('vision') ? 'extra' : 'standard',
    buttons:selected.has('motor') ? 'large' : 'standard',
    spacing:selected.has('motor') ? 'roomy' : 'standard',
    contrast:selected.has('vision'),
    simple:selected.has('simple'),
    guided:selected.has('guidance') || selected.has('simple'),
    prominentReadAloud:selected.has('vision'),
    voiceFirst:selected.has('typing'),
    showTranscripts:selected.has('hearing'),
    vibration:selected.has('hearing'),
  }
}

export function resolveAccessibilityPreferences(
  needs: readonly FunctionalNeed[],
  confirmed: Partial<AccessibilitySettings> = {},
  overrides: Partial<AccessibilitySettings> = {},
): AccessibilitySettings {
  return {...recommendAccessibility(needs),...confirmed,...overrides}
}

export const demoProfiles = [
  {id:'standard',label:'Standard elderly',detail:'Accessible defaults and the full home screen.',needs:['standard']},
  {id:'motor',label:'Hand tremor',detail:'Larger buttons and extra room between controls.',needs:['motor']},
  {id:'vision',label:'Reduced vision',detail:'Extra-large text, high contrast and prominent Read aloud.',needs:['vision']},
  {id:'hearing',label:'Hearing difficulty',detail:'Visible alerts, transcripts where available and optional vibration.',needs:['hearing']},
  {id:'simple',label:'Simplified interface',detail:'One main action, with guided steps and clear links to other features.',needs:['simple']},
  {id:'voice',label:'Voice-first',detail:'Record a message first, with text and quick replies still available.',needs:['typing']},
  {id:'combined',label:'Combined needs',detail:'Large buttons, extra-large text, high contrast, written and spoken alternatives, and voice-first messaging.',needs:['motor','vision','hearing','typing','guidance']},
] as const satisfies readonly {id:string;label:string;detail:string;needs:readonly FunctionalNeed[]}[]
export type DemoProfileId = typeof demoProfiles[number]['id']
