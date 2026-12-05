import { defaultAccessibility, type AccessibilityProfile } from '../../../shared/accessibility'
import type { CareConnection, CareRequest, CarerCapabilities, CheckInReminder, Message, Notification, PersonId, Role, User, UserPreferences } from '../../../shared/domain'

export interface DemoState {
  requests: CareRequest[]
  messages: Message[]
  notices: Record<Role, Notification[]>
  preferences: Record<Role, UserPreferences>
  accessibility: Record<Role, AccessibilityProfile>
  elderProfile?: {name: string}
  capabilities: CarerCapabilities
  reminder: CheckInReminder
  blocks: Role[]
  reports: {role: Role; reason: string; createdAt: string}[]
  checkIn?: {feeling: string; date: string}
}

export const people: Record<PersonId, User> = {
  gerald: {id:'gerald', name:'Gerald', role:'receiving', age:80, initials:'G', tone:'mint', bio:'Enjoys a good chat and a cup of tea.'},
  nikki: {id:'nikki', name:'Nikki', role:'providing', initials:'N', tone:'peach', bio:'Neighbour, friendly caller and community volunteer.'},
  margaret: {id:'margaret', name:'Margaret', role:'receiving', age:76, initials:'M', tone:'lavender', bio:'Would like a little help using her phone.'},
  arthur: {id:'arthur', name:'Arthur', role:'receiving', age:82, initials:'A', tone:'sky', bio:'Enjoys catching up over the phone.'},
  sarah: {id:'sarah', name:'Sarah', role:'providing', initials:'S', tone:'lavender', bio:'Available for remote companionship.'},
  james: {id:'james', name:'James', role:'providing', initials:'J', tone:'sky', bio:'Community volunteer for everyday remote support.'},
}
export const connections: Record<Role, CareConnection[]> = {
  gerald: [{person:'nikki', relationship:'Neighbour', consent:true, frequency:'Weekly'}, {person:'sarah', relationship:'Daughter', consent:true}],
  nikki: [{person:'gerald', relationship:'Neighbour', consent:true, frequency:'Weekly'}, {person:'arthur', relationship:'Community connection', consent:true}],
}
export const dateKey = () => new Date().toLocaleDateString('en-CA', {timeZone:'Europe/London'})
export const ahead = (days: number) => new Date(Date.now() + 86400000 * days).toISOString()

export function seed(): DemoState {
  const now = new Date().toISOString()
  const common: UserPreferences = {...defaultAccessibility,
    notifications:true,quietStart:'22:00',quietEnd:'08:00',categories:['request','message','arrangement','reminder'],checkIns:true}
  return {
    requests:[
      {id:'gerald-afternoon',person:'gerald',category:'chat',description:'I’d appreciate a friendly conversation this afternoon.',createdAt:now,status:'notified',method:'Phone call',duration:'15–20 minutes',needed:'Today, afternoon',candidates:['nikki','sarah'],declined:[]},
      {id:'margaret-phone',person:'margaret',category:'tech',description:'Some help getting comfortable with a phone.',createdAt:now,status:'notified',method:'Remote',duration:'20–30 minutes',needed:'This week',candidates:['james'],declined:[]},
      {id:'arthur-check-in',person:'arthur',category:'chat',description:'I’d enjoy a friendly check-in this week.',createdAt:now,status:'notified',method:'Phone call',duration:'10–15 minutes',needed:'This week',candidates:['nikki'],declined:[]},
    ],
    preferences: {gerald:{...common,text:'large'},nikki:{...common}},
    accessibility:{gerald:{status:'pending',needs:[],overrides:{}},nikki:{status:'pending',needs:[],overrides:{}}},
    capabilities:{name:'Nikki', bio:people.nikki.bio,relationship:'Neighbour to Gerald',connections:'Gerald, Arthur',activities:['Friendly phone calls','Friendly check-ins','Voice messages'],radius:5,remote:true,inPerson:false,languages:'English',qualifications:'',available:true,slots:[{day:'Saturday',start:'13:00',end:'17:00'}],onboarded:false},
    messages:[{id:'seed-voice',sender:'nikki',createdAt:now,read:false,voice:{mime:'audio/mpeg',duration:6,transcript:'Hi Gerald, it’s Nikki. Just checking in and hoping you’re having a lovely morning. Speak soon!'}}],
    notices:{
      gerald:[{id:'seed-m',title:'Nikki sent a voice message',detail:'Open your conversation to listen.',createdAt:now,href:'/messages',read:false,kind:'message'}],
      nikki:[{id:'seed-r',title:'Gerald would love a chat',detail:'Review the request when you have a moment.',createdAt:now,href:'/requests/gerald-afternoon',read:false,kind:'request'}],
    },
    reminder:{frequency:'weekly',dueAt:now,dismissed:false},blocks:[],reports:[],
  }
}
