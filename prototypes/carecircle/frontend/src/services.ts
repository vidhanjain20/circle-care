import { createContext, useContext } from 'react'
import type { AccessibilitySettings, DeviceAccessibility } from '../../shared/accessibility'
import type { Role, Snapshot } from '../../shared/domain'

export class RequestError extends Error {}
export async function api<T>(role: Role, path: string, method = 'GET', body?: object): Promise<T> {
  const isForm = body instanceof FormData
  let response: Response
  try {
    response = await fetch('/api' + path,{method,headers:{'X-Demo-User':role,...body && !isForm ? {'Content-Type':'application/json'} : {}},body:body ? isForm ? body : JSON.stringify(body) : undefined})
  } catch {
    throw new RequestError('CareCircle could not connect. Check your connection and try again.')
  }
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) throw new RequestError(result?.error || 'CareCircle is temporarily unavailable. Please try again.')
  return result as T
}
export const getError = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.'
export interface Session {
  role: Role
  data: Snapshot
  accessibility: AccessibilitySettings
  device: DeviceAccessibility
  refresh: () => Promise<void>
  change: <T = unknown>(path: string, method: string, body?: object) => Promise<T>
  announce: (text: string) => void
}
export const CareContext = createContext<Session | null>(null)
export function useCare() {
  const context = useContext(CareContext)
  if (!context) throw new Error('CareCircle session is missing.')
  return context
}
export const newId = () => {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2,'0')).join('')
  return hex.replace(/^(........)(....)(....)(....)/,'$1-$2-$3-$4-')
}
