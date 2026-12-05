import { accessibilityPatch, defaultAccessibility, resolveAccessibilityPreferences } from '../../shared/accessibility'
import express, { type ErrorRequestHandler, type Response } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import type { CareRequest, NoticeKind, Notification, PersonId, Role, Snapshot, User } from '../../shared/domain'
import { closedStates, titles } from '../../shared/domain'
import { ahead, connections, dateKey, people, seed, type DemoState } from './database/seed'
import { createStore } from './database/store'
import { demoMatchmaking, type MatchmakingService } from './matchmaking'
import * as schemas from './schemas'

class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}
function requireThat(condition: unknown, status: number, message: string): asserts condition {
  if (!condition) throw new ApiError(status, message)
}
const when = z.object({time:z.string().trim().min(2).max(80)}).strict()
const messageInput = z.object({text:z.string().trim().min(1).max(2000),clientId:z.uuid()}).strict()
const actions = z.object({action:z.enum(['arrange','another-time','complete','cancel']), time:z.string().trim().max(80).optional()}).strict()
const other = (role: Role): Role => role === 'gerald' ? 'nikki' : 'gerald'
const requestLink = (id: string) => '/requests/' + id
const isOpen = (request: CareRequest) => !closedStates.includes(request.status)

function notice(state: DemoState, to: PersonId, kind: NoticeKind, title: string, detail: string, href: string) {
  if (to !== 'gerald' && to !== 'nikki') return
  const prefs = state.preferences[to]
  if (!prefs.notifications || !prefs.categories.includes(kind)) return
  if (to === 'nikki' && kind === 'request' && !state.capabilities.available) return
  state.notices[to].unshift({id:randomUUID(),kind,title,detail,href,createdAt:new Date().toISOString(),read:false})
}

function requestFor(state: DemoState, id: string) {
  const request = state.requests.find(item => item.id === id)
  requireThat(request,404,'This request is no longer available.')
  return request
}
function canView(role: Role, request: CareRequest) {
  if (role === 'gerald') return request.person === role
  return request.assignment ? request.assignment.carer === role : request.candidates.includes(role) && !request.declined.includes(role)
}
function approvedProfile(id: PersonId, state: DemoState): User {
  if (id === 'gerald' && state.elderProfile) {
    const {name} = state.elderProfile
    return {...people.gerald,name,initials:Array.from(name)[0].toUpperCase()}
  }
  if (id === 'nikki') return {...people.nikki,name:state.capabilities.name,initials:state.capabilities.name[0].toUpperCase(),bio:state.capabilities.bio}
  return people[id]
}
const carerOnly = (role: Role) => requireThat(role === 'nikki',403,'This setting is for the carer demo.')
const geraldOnly = (role: Role) => requireThat(role === 'gerald',403,'This action is for the person requesting support.')

export function createApp(path: string, matchmaking: MatchmakingService = demoMatchmaking) {
  const store = createStore(path)
  const app = express()
  const api = express.Router()
  const upload = multer({storage:multer.memoryStorage(),limits:{fileSize:8 * 1024 * 1024,files:1,fields:3}})
  app.disable('x-powered-by')
  app.use(express.json({limit:'32kb'}))
  app.use('/api', (req,res,next) => {
    res.set('Cache-Control','no-store')
    if (req.method !== 'GET' && req.headers['sec-fetch-site'] === 'cross-site') {
      res.status(403).json({error:'Open CareCircle directly to make this change.'})
      return
    }
    next()
  }, api)
  api.get('/health', (_req,res) => res.json({ok:true}))
  api.get('/demo-users', (_req,res) => res.json([people.gerald,people.nikki]))
  api.use((req,res,next) => {
    const role = req.get('X-Demo-User') || (req.method === 'GET' && /^\/voice\//.test(req.path) ? req.query.as : undefined)
    requireThat(role === 'gerald' || role === 'nikki',401,'Choose Gerald or Nikki in the demo switcher.')
    res.locals.role = role
    next()
  })
  const roleOf = (res: Response) => res.locals.role as Role
  function refreshMatches(state: DemoState, request: CareRequest) {
    const previous = request.status === 'notified' ? request.candidates : []
    const eligible = [{
      id:'nikki' as const, consent:connections.nikki.some(item => item.person === request.person),
      blocked:request.person === 'gerald' && state.blocks.length > 0,relationship:request.person === 'gerald' ? 'Neighbour' : 'Community connection',capabilities:state.capabilities,
    }, ...request.person === 'gerald' ? [{
      id:'sarah' as const,consent:true,blocked:false,relationship:'Daughter',
      capabilities:{...seed().capabilities,activities:['Friendly phone calls','Friendly check-ins'],remote:true,inPerson:false},
    }] : []]
    const permitted = eligible.filter(candidate => candidate.consent && !candidate.blocked && candidate.capabilities.available && !request.declined.includes(candidate.id))
    const allowed = new Set<PersonId>(permitted.map(candidate => candidate.id))
    request.candidates = [...new Set(matchmaking.recommend(request,permitted))].filter(id => allowed.has(id))
    request.status = request.candidates.length ? 'notified' : 'unresolved'
    if (request.candidates.includes('nikki') && !previous.includes('nikki')) {
      notice(state,'nikki','request',approvedProfile(request.person,state).name + ' · ' + titles[request.category],'Review this request when you have a moment.',requestLink(request.id))
    }
    if (request.status === 'unresolved' && request.reason !== 'No response yet') {
      request.reason = 'No response yet'
      notice(state,request.person,'arrangement','We’re still looking for someone','You can leave the request open or cancel it.',requestLink(request.id))
    }
  }
  function refreshForNikki(state: DemoState) {
    state.requests.filter(item => !item.assignment && isOpen(item) && connections.nikki.some(connection => connection.person === item.person)).forEach(item => refreshMatches(state,item))
  }
  function snapshot(role: Role): Snapshot {
    const state = store.read()
    const circle = connections[role]
    const requests = state.requests.filter(item => canView(role,item)).map(item => ({...item,candidates:[],declined:[]}))
    const counterpart = other(role)
    const ids = new Set<PersonId>([role,counterpart,...circle.map(item => item.person),...requests.flatMap(item => item.assignment ? [item.person,item.assignment.carer] : [item.person])])
    const users = Object.fromEntries([...ids].map(id => [id,approvedProfile(id,state)]))
    const notifications = [...state.notices[role]]
    if (role === 'nikki' && state.preferences.nikki.notifications && state.preferences.nikki.categories.includes('reminder') &&
      state.reminder.frequency !== 'off' && !state.reminder.dismissed && state.reminder.dueAt <= new Date().toISOString()) {
      const reminder: Notification = {id:'check-in-reminder',title:'Time to check in with Gerald',detail:'You asked for a gentle reminder.',createdAt:state.reminder.dueAt,kind:'reminder',href:'/circle',read:false}
      if (!notifications.some(item => item.id === reminder.id)) notifications.unshift(reminder)
    }
    if (role === 'gerald' && state.preferences.gerald.notifications && state.preferences.gerald.categories.includes('reminder') && state.preferences.gerald.checkIns && state.checkIn?.date !== dateKey() && !notifications.some(item => item.id === 'wellbeing-' + dateKey())) {
      notifications.push({id:'wellbeing-' + dateKey(),title:'How are you feeling today?',detail:'Your private daily check-in is available.',createdAt:new Date().toISOString(),kind:'reminder',href:'/#check-in',read:false})
    }
    return {user:approvedProfile(role,state),users,preferences:state.preferences[role],accessibility:state.accessibility[role],capabilities:role === 'nikki' ? state.capabilities : undefined,requests,notifications,
      conversation:{id:'gerald-nikki',participant:approvedProfile(counterpart,state),messages:state.messages,blocked:state.blocks.length > 0},
      dailyCheckIn:role === 'gerald' && state.checkIn?.date === dateKey() ? state.checkIn.feeling : undefined,
      circle:circle.map(item => {
        const recent = state.requests.find(request => request.status === 'completed' &&
          (role === 'gerald' ? request.assignment?.carer === item.person : request.person === item.person))
        return recent ? {...item,lastInteraction:recent.assignment?.proposedTime} : item
      }),reminder:role === 'nikki' ? state.reminder : undefined}
  }
  api.get('/state', (_req,res) => res.json(snapshot(roleOf(res))))
  api.get('/requests', (_req,res) => res.json(snapshot(roleOf(res)).requests))
  api.get('/circle', (_req,res) => res.json(snapshot(roleOf(res)).circle))
  api.get('/notifications', (_req,res) => res.json(snapshot(roleOf(res)).notifications))
  api.get('/conversations', (_req,res) => res.json([snapshot(roleOf(res)).conversation]))
  api.get('/capabilities', (_req,res) => {carerOnly(roleOf(res)); res.json(store.read().capabilities)})
  api.patch('/preferences', (req,res) => {
    const patch = schemas.preferences.parse(req.body)
    const role = roleOf(res)
    res.json(store.mutate(state => {
      Object.assign(state.accessibility[role].overrides,accessibilityPatch(patch))
      return Object.assign(state.preferences[role],patch)
    }))
  })
  api.put('/elder-profile', (req,res) => {
    geraldOnly(roleOf(res))
    const profile = z.object({name:z.string().trim().min(1).max(48)}).strict().parse(req.body)
    res.json(store.mutate(state => {
      state.elderProfile = profile
      return approvedProfile('gerald',state)
    }))
  })
  api.put('/accessibility', (req,res) => {
    const role = roleOf(res)
    const input = schemas.accessibilityUpdate.parse(req.body)
    if (input.action !== 'reset') geraldOnly(role)
    res.json(store.mutate(state => {
      const profile = state.accessibility[role]
      const prefs = state.preferences[role]
      if (input.action === 'skip') {
        if (profile.status === 'pending') profile.status = 'skipped'
      } else if (input.action === 'reset' || input.useDefaults) {
        state.accessibility[role] = {status:'confirmed',needs:['standard'],overrides:{}}
        Object.assign(prefs,defaultAccessibility)
      } else {
        const overrides = {...profile.overrides,...input.overrides}
        state.accessibility[role] = {status:'confirmed',needs:input.needs,overrides}
        Object.assign(prefs,resolveAccessibilityPreferences(input.needs,{},overrides))
      }
      return {preferences:prefs,accessibility:state.accessibility[role]}
    }))
  })
  api.put('/capabilities', (req,res) => {
    carerOnly(roleOf(res))
    const value = schemas.capabilities.parse(req.body)
    res.json(store.mutate(state => {state.capabilities = value; refreshForNikki(state); return value}))
  })
  api.put('/onboarding', (req,res) => {
    carerOnly(roleOf(res))
    const value = z.object({profile:schemas.capabilities,notifications:z.boolean()}).strict().parse(req.body)
    res.json(store.mutate(state => {
      state.capabilities = value.profile
      state.preferences.nikki.notifications = value.notifications
      refreshForNikki(state)
      return value.profile
    }))
  })
  api.patch('/availability', (req,res) => {
    carerOnly(roleOf(res))
    const {available} = z.object({available:z.boolean()}).strict().parse(req.body)
    res.json(store.mutate(state => {
      state.capabilities.available = available
      if (available) refreshForNikki(state)
      return state.capabilities
    }))
  })
  api.post('/requests', (req,res) => {
    geraldOnly(roleOf(res))
    const input = schemas.requestInput.parse(req.body)
    const result = store.mutate(state => {
      const duplicate = state.requests.find(item => item.id === input.clientId && item.person === 'gerald')
      if (duplicate) return duplicate
      const request: CareRequest = {id:input.clientId,person:'gerald',category:input.category,description:input.description,
        createdAt:new Date().toISOString(),status:'matching',method:input.category === 'chat' ? 'Phone call' : input.category === 'company' || input.category === 'everyday' ? 'In person' : 'Remote',
        duration:input.category === 'chat' ? '15–20 minutes' : '20–30 minutes',needed:'When available',candidates:[],declined:[]}
      state.requests.unshift(request)
      refreshMatches(state,request)
      return request
    })
    res.status(201).json(result)
  })
  api.get('/requests/:id',(req,res) => {
    const request = requestFor(store.read(),req.params.id)
    requireThat(canView(roleOf(res),request),403,'This request is private.')
    res.json(snapshot(roleOf(res)).requests.find(item => item.id === request.id))
  })
  api.post('/requests/:id/accept',(req,res) => {
    carerOnly(roleOf(res))
    const {time} = when.parse(req.body)
    res.json(store.mutate(state => {
      const request = requestFor(state,req.params.id)
      requireThat(request.candidates.includes('nikki'),403,'This request is outside your care permissions.')
      requireThat(request.status === 'notified' && !request.assignment,409,'This request is no longer available. Someone may already have offered to help.')
      requireThat(state.capabilities.available,409,'Turn your availability on before accepting a new request.')
      requireThat(request.person !== 'gerald' || !state.blocks.length,403,'This connection is currently blocked.')
      request.assignment = {carer:'nikki',proposedTime:time}
      request.status = 'accepted'
      delete request.reason
      notice(state,request.person,'arrangement',state.capabilities.name + ' offered to help','Review the proposed time and confirm when you’re ready.',requestLink(request.id))
      return request
    }))
  })
  api.post('/requests/:id/decline',(req,res) => {
    carerOnly(roleOf(res))
    res.json(store.mutate(state => {
      const request = requestFor(state,req.params.id)
      requireThat(canView('nikki',request),403,'This request is private.')
      requireThat(request.status === 'notified',409,'This request is no longer open.')
      request.declined.push('nikki')
      refreshMatches(state,request)
      return {ok:true}
    }))
  })
  api.patch('/requests/:id/status',(req,res) => {
    const role = roleOf(res)
    const {action,time} = actions.parse(req.body)
    res.json(store.mutate(state => {
      const request = requestFor(state,req.params.id)
      requireThat(canView(role,request),403,'This request is private.')
      const carer = request.assignment?.carer
      const recipient = role === 'nikki' ? request.person : carer
      if (action === 'arrange') {
        geraldOnly(role)
        requireThat(request.status === 'accepted' && request.assignment && !request.reason?.startsWith('Gerald suggested '),409,'Wait for your carer to propose a time.')
        request.status = 'arranged'
        if (recipient) notice(state,recipient,'arrangement','Your arrangement is confirmed','Open the request to see the agreed time.',requestLink(request.id))
        notice(state,'gerald','arrangement','Your arrangement is confirmed','Open the request to see the agreed time.',requestLink(request.id))
      } else if (action === 'another-time') {
        requireThat((request.status === 'accepted' || request.status === 'arranged') && request.assignment && time,409,'Enter a new time for this arrangement.')
        if (role === 'gerald') {
          request.reason = 'Gerald suggested ' + time
          request.status = 'accepted'
        } else {
          request.assignment.proposedTime = time
          request.status = 'accepted'
          delete request.reason
        }
        if (recipient) notice(state,recipient,'arrangement','A different time was suggested','Review the request to see the suggested time.',requestLink(request.id))
      } else if (action === 'complete') {
        requireThat(request.status === 'arranged',409,'Confirm the arrangement before completing it.')
        request.status = 'completed'
        if (recipient) notice(state,recipient,'arrangement','An interaction was completed','You can find it in your request history.',requestLink(request.id))
      } else {
        requireThat(isOpen(request) && (role === 'gerald' || carer === role),409,'This request cannot be cancelled now.')
        if (role === 'nikki') {
          delete request.assignment
          request.declined.push(role)
          request.reason = 'The carer cancelled. We’re looking for someone else.'
          refreshMatches(state,request)
          notice(state,request.person,'arrangement','Your carer cancelled','We’ll keep looking for someone suitable.',requestLink(request.id))
        } else {
          request.status = 'cancelled'
          for (const id of new Set([...(carer ? [carer] : []),...request.candidates])) {
            notice(state,id,'arrangement','A request was cancelled','This request has been closed.',requestLink(request.id))
          }
        }
      }
      return request
    }))
  })
  api.patch('/notifications/read',(req,res) => {
    const {id} = z.object({id:z.string().max(80).optional()}).strict().parse(req.body)
    const role = roleOf(res)
    const visible = snapshot(role).notifications
    store.mutate(state => {
      for (const item of visible.filter(item => !id || item.id === id)) {
        const saved = state.notices[role].find(savedItem => savedItem.id === item.id)
        if (saved) saved.read = true
        else state.notices[role].unshift({...item,read:true})
      }
    })
    res.json({ok:true})
  })
  api.patch('/messages/read',(_req,res) => {
    const role = roleOf(res)
    store.mutate(state => state.messages.filter(item => item.sender !== role).forEach(item => {item.read = true}))
    res.json({ok:true})
  })
  api.post('/messages/text',(req,res) => {
    const {text,clientId} = messageInput.parse(req.body)
    const role = roleOf(res)
    res.status(201).json(store.mutate(state => {
      requireThat(!state.blocks.length,403,'Messaging is paused for this connection.')
      const existing = state.messages.find(item => item.id === clientId)
      if (existing) {
        requireThat(existing.sender === role,409,'This message could not be sent. Start a new message.')
        return existing
      }
      const message = {id:clientId,text,sender:role,createdAt:new Date().toISOString(),read:false}
      state.messages.push(message)
      notice(state,other(role),'message',approvedProfile(role,state).name + ' sent a message','Open your conversation to read it.','/messages')
      return message
    }))
  })
  api.post('/messages/voice',upload.single('audio'),(req,res) => {
    const role = roleOf(res)
    const {duration,clientId,consent} = z.object({duration:z.coerce.number().positive().max(180),clientId:z.uuid(),consent:z.literal('yes')}).strict().parse(req.body)
    requireThat(req.file && req.file.size > 16,400,'The recording was empty. Please try again.')
    const file = req.file
    const mime = file.mimetype.split(';')[0]
    const head = file.buffer
    const verified = (mime === 'audio/webm' && head.readUInt32BE(0) === 0x1a45dfa3) ||
      (mime === 'audio/ogg' && head.toString('ascii',0,4) === 'OggS') ||
      (mime === 'audio/mp4' && head.toString('ascii',4,8) === 'ftyp')
    requireThat(verified && consent,415,'This audio format could not be read. Try recording again or send a text message.')
    res.status(201).json(store.mutate((state,db) => {
      requireThat(!state.blocks.length,403,'Messaging is paused for this connection.')
      const existing = state.messages.find(item => item.id === clientId)
      if (existing) {
        requireThat(existing.sender === role,409,'This recording could not be sent. Record a new message.')
        return existing
      }
      const message = {id:clientId,sender:role,createdAt:new Date().toISOString(),read:false,voice:{mime,duration}}
      db.prepare('INSERT INTO audio VALUES (?,?,?)').run(clientId,mime,file.buffer)
      state.messages.push(message)
      notice(state,other(role),'message',approvedProfile(role,state).name + ' sent a voice message','Open your conversation to listen.','/messages')
      return message
    }))
  })
  api.get('/voice/:id',(req,res) => {
    requireThat(store.read().messages.some(item => item.id === req.params.id && item.voice),404,'This recording could not be found.')
    if (req.params.id === 'seed-voice') {
      const asset = resolve(existsSync('dist/images/seed-message.mp3') ? 'dist/images/seed-message.mp3' : 'frontend/public/images/seed-message.mp3')
      res.sendFile(asset)
      return
    }
    const audio = store.audio(req.params.id)
    requireThat(audio,404,'This recording could not be found.')
    res.set({'Content-Type':audio.mime,'X-Content-Type-Options':'nosniff'})
    res.send(Buffer.from(audio.body))
  })
  api.post('/safety',(req,res) => {
    const role = roleOf(res)
    const {action,reason} = z.object({action:z.enum(['block','unblock','report']),reason:z.string().trim().max(500).optional()}).strict().parse(req.body)
    store.mutate(state => {
      if (action === 'block' && !state.blocks.includes(role)) {state.blocks.push(role); refreshForNikki(state)}
      if (action === 'unblock') {state.blocks = state.blocks.filter(item => item !== role); refreshForNikki(state)}
      if (action === 'report') state.reports.push({role,reason:reason || 'No details shared',createdAt:new Date().toISOString()})
    })
    res.json({ok:true})
  })
  api.post('/check-in',(req,res) => {
    geraldOnly(roleOf(res))
    const {feeling} = z.object({feeling:z.enum(['Good','Okay','Not great','Skipped'])}).strict().parse(req.body)
    store.mutate(state => {state.checkIn = {feeling,date:dateKey()}})
    res.json({ok:true})
  })
  api.patch('/reminder',(req,res) => {
    carerOnly(roleOf(res))
    const {action} = z.object({action:z.enum(['weekly','fortnightly','off','later','dismiss'])}).strict().parse(req.body)
    res.json(store.mutate(state => {
      if (action === 'dismiss') state.reminder.dueAt = ahead(state.reminder.frequency === 'fortnightly' ? 14 : 7)
      else if (action === 'later') state.reminder.dueAt = ahead(1)
      else state.reminder = {frequency:action,dueAt:ahead(action === 'fortnightly' ? 14 : 7),dismissed:false}
      state.notices.nikki = state.notices.nikki.filter(item => item.id !== 'check-in-reminder')
      return state.reminder
    }))
  })
  api.post('/reset',(_req,res) => {
    store.mutate((state,db) => {
      delete state.checkIn
      delete state.elderProfile
      Object.assign(state,seed())
      db.exec('DELETE FROM audio')
    })
    res.json({ok:true})
  })
  api.use((_req,res) => res.status(404).json({error:'This CareCircle feature could not be found.'}))
  if (existsSync(resolve('dist/index.html'))) {
    app.use(express.static(resolve('dist')))
    app.get(/.*/,(_req,res) => res.sendFile(resolve('dist/index.html')))
  }
  const handleError: ErrorRequestHandler = (error,_req,res,_next) => {
    if (error instanceof ApiError) res.status(error.status).json({error:error.message})
    else if (error instanceof z.ZodError) res.status(400).json({error:'Please check the details and try again.',fields:error.issues.map(issue => ({path:issue.path,message:issue.message}))})
    else if (error instanceof multer.MulterError) res.status(413).json({error:'The recording could not be uploaded. Try a shorter recording.'})
    else if (error instanceof SyntaxError) res.status(400).json({error:'The details could not be read.'})
    else {console.error(error); res.status(500).json({error:'CareCircle could not save this change. Please try again.'})}
  }
  app.use(handleError)
  return {app,close:store.close}
}
