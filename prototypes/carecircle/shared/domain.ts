import type { AccessibilityProfile, AccessibilitySettings } from './accessibility'

export type Role = 'gerald' | 'nikki'
export type PersonId = Role | 'margaret' | 'arthur' | 'sarah' | 'james'
export type Category = 'chat' | 'tech' | 'company' | 'everyday' | 'other'
export const categories: Record<Category, string> = {
  chat: 'Someone to talk to', tech: 'Help using technology', company: 'Someone to accompany me',
  everyday: 'Everyday non-clinical assistance', other: 'Something else',
}
export const activities = ['Friendly phone calls','Text conversations','Voice messages','Friendly check-ins','Social visits','Technology assistance','Accompanying someone outdoors','Everyday non-clinical support'] as const
export const weekdays = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'] as const
export const notificationKinds = ['request','message','arrangement','reminder'] as const
export type NoticeKind = typeof notificationKinds[number]
export type RequestStatus = 'pending' | 'matching' | 'notified' | 'accepted' | 'arranged' | 'completed' | 'cancelled' | 'unresolved' | 'expired' | 'failed'
export interface User { id: PersonId; name: string; role: 'receiving' | 'providing'; age?: number; initials: string; tone: string; bio: string }
export interface UserPreferences extends AccessibilitySettings { notifications: boolean; quietStart: string; quietEnd: string; categories: NoticeKind[]; checkIns: boolean }
export interface CareConnection { person: PersonId; relationship: string; consent: true; lastInteraction?: string; frequency?: string }
export interface CarerAvailability { available: boolean; slots: {day: typeof weekdays[number]; start: string; end: string}[] }
export interface CarerCapabilities extends CarerAvailability {
  name: string; bio: string; relationship: string; connections: string; activities: string[]; radius: number;
  remote: boolean; inPerson: boolean; languages: string; qualifications: string; onboarded: boolean
}
export interface RequestInput { category: Category; description: string; clientId: string }
export interface RequestAssignment { carer: PersonId; proposedTime: string }
export interface CareRequest { id: string; person: PersonId; category: Category; description: string; createdAt: string;
  status: RequestStatus; method: 'Phone call' | 'In person' | 'Remote'; duration: string; needed: string;
  assignment?: RequestAssignment; candidates: PersonId[]; declined: PersonId[]; reason?: string }
export interface Notification { id: string; title: string; detail: string; href: string; createdAt: string; read: boolean; kind: NoticeKind }
export interface VoiceAttachment { mime: string; duration: number; transcript?: string }
export interface Message { id: string; sender: Role; text?: string; voice?: VoiceAttachment; createdAt: string; read: boolean }
export interface Conversation { id: 'gerald-nikki'; participant: User; messages: Message[]; blocked: boolean }
export interface CheckInReminder { frequency: 'off' | 'weekly' | 'fortnightly'; dueAt: string; dismissed: boolean }
export interface Snapshot { user: User; users: Partial<Record<PersonId, User>>; preferences: UserPreferences; accessibility: AccessibilityProfile; capabilities?: CarerCapabilities;
  requests: CareRequest[]; notifications: Notification[]; conversation: Conversation; circle: CareConnection[]; reminder?: CheckInReminder; dailyCheckIn?: string }
export const statusLabels: Record<RequestStatus,string> = {pending:'Request received',matching:'Finding someone suitable',notified:'Waiting for a response',accepted:'Someone has offered to help',arranged:'Arrangement confirmed',completed:'Completed',cancelled:'Cancelled',unresolved:'Still looking for someone',expired:'Request expired',failed:'Could not send request'}
export const titles: Record<Category,string> = {chat:'Would love a chat',tech:'Help with technology',company:'Someone to come along',everyday:'Help with an everyday task',other:'A little support'}
export const closedStates: RequestStatus[] = ['completed','cancelled','expired','failed']
