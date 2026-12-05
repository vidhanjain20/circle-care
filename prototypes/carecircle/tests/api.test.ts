import { strict as assert } from 'node:assert'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { seed } from '../backend/src/database/seed'
import type { AddressInfo } from 'node:net'
import { createApp } from '../backend/src/app'
import type { Role, Snapshot } from '../shared/domain'

async function fixture(path = ':memory:') {
  const {app,close} = createApp(path)
  const server = app.listen(0,'127.0.0.1')
  await once(server,'listening')
  const root = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api'
  return {
    call: (url: string,role?:Role,method='GET',body?:unknown) => fetch(root+url,{
      method,headers:{...role ? {'X-Demo-User':role} : {},...body && !(body instanceof FormData) ? {'Content-Type':'application/json'} : {}},
      body:body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    }),
    stop: async () => {const stopped = once(server,'close');server.close();await stopped;close()},
  }
}
test('role access, request idempotency, one atomic assignment, arrangement and completion',async t => {
  const {call,stop} = await fixture()
  t.after(stop)
  assert.equal((await call('/state')).status,401)
  assert.equal((await call('/capabilities','gerald')).status,403)
  assert.equal((await call('/requests/margaret-phone','nikki')).status,403)
  assert.equal((await call('/requests','gerald','POST',{category:'diagnosis'})).status,400)
  const clientId = randomUUID()
  const create = () => call('/requests','gerald','POST',{category:'chat',description:'A chat please',clientId})
  assert.equal((await create()).status,201)
  await create()
  let state = await (await call('/state','nikki')).json() as Snapshot
  assert.equal(state.requests.filter(request => request.id === clientId).length,1)
  assert.ok(state.notifications.some(item => item.href.endsWith(clientId)))
  const accept = () => call('/requests/' + clientId + '/accept','nikki','POST',{time:'Today at 2 pm'})
  const responses = await Promise.all([accept(),accept()])
  assert.deepEqual(responses.map(item => item.status).sort(),[200,409])
  assert.equal((await call('/requests/' + clientId + '/status','nikki','PATCH',{action:'complete'})).status,409)
  assert.equal((await call('/requests/' + clientId + '/status','gerald','PATCH',{action:'arrange'})).status,200)
  assert.equal((await call('/requests/' + clientId + '/status','nikki','PATCH',{action:'complete'})).status,200)
  for (const role of ['gerald','nikki'] as const) {
    state = await (await call('/state',role)).json() as Snapshot
    assert.equal(state.requests.find(request => request.id === clientId)?.status,'completed')
  }
})
test('preferences, cancellation, paused availability and voice validation',async t => {
  const {call,stop} = await fixture()
  t.after(stop)
  await call('/preferences','gerald','PATCH',{text:'extra',notifications:false})
  const carer = await (await call('/state','nikki')).json() as Snapshot
  assert.equal(carer.preferences.text,'standard')
  await call('/availability','nikki','PATCH',{available:false})
  assert.equal((await call('/requests/gerald-afternoon/accept','nikki','POST',{time:'Tonight'})).status,409)
  await call('/availability','nikki','PATCH',{available:true})
  await call('/requests/gerald-afternoon/accept','nikki','POST',{time:'Tonight'})
  await call('/requests/gerald-afternoon/status','nikki','PATCH',{action:'cancel'})
  let state = await (await call('/state','gerald')).json() as Snapshot
  assert.equal(state.requests[0].assignment,undefined)
  await call('/requests/gerald-afternoon/status','gerald','PATCH',{action:'cancel'})
  state = await (await call('/state','gerald')).json() as Snapshot
  assert.equal(state.requests[0].status,'cancelled')
  const invalid = new FormData()
  invalid.set('audio',new Blob(['bad audio'.repeat(4)],{type:'audio/webm'}))
  invalid.set('duration','1');invalid.set('consent','yes');invalid.set('clientId',randomUUID())
  assert.equal((await call('/messages/voice','gerald','POST',invalid)).status,415)
  await call('/safety','nikki','POST',{action:'block'})
  assert.equal((await call('/messages/text','gerald','POST',{text:'Hello',clientId:randomUUID()})).status,403)
  await call('/reset','gerald','POST')
  state = await (await call('/state','gerald')).json() as Snapshot
  assert.equal(state.preferences.text,'large')
  assert.equal(state.conversation.blocked,false)
})
test('SQLite state survives closing and reopening',async t => {
  const folder = mkdtempSync(join(tmpdir(),'carecircle-test-'))
  const path = join(folder,'demo.sqlite')
  const original = await fixture(path)
  await original.call('/messages/text','gerald','POST',{text:'Persistent message',clientId:randomUUID()})
  await original.stop()
  const restored = await fixture(path)
  t.after(async () => {await restored.stop();rmSync(folder,{recursive:true,force:true})})
  const state = await (await restored.call('/state','nikki')).json() as Snapshot
  assert.equal(state.conversation.messages.at(-1)?.text,'Persistent message')
})

test('unmatched requests, declines and rescheduling have guarded transitions',async t => {
  const {call,stop} = await fixture()
  t.after(stop)
  const post = await call('/requests','gerald','POST',{category:'company',description:'A short walk',clientId:randomUUID()})
  assert.equal((await post.json()).status,'unresolved')
  assert.equal((await call('/requests/arthur-check-in/decline','nikki','POST')).status,200)
  const carer = await (await call('/state','nikki')).json() as Snapshot
  assert.ok(!carer.requests.some(item => item.id === 'arthur-check-in'))
  const id = '/requests/gerald-afternoon'
  assert.equal((await call(id + '/accept','nikki','POST',{time:'Today at 2 pm'})).status,200)
  assert.equal((await call(id + '/status','gerald','PATCH',{action:'another-time',time:'Friday at 2 pm'})).status,200)
  assert.equal((await call(id + '/status','gerald','PATCH',{action:'arrange'})).status,409)
  assert.equal((await call(id + '/status','nikki','PATCH',{action:'another-time',time:'Friday at 2 pm'})).status,200)
  assert.equal((await call(id + '/status','gerald','PATCH',{action:'arrange'})).status,200)
})

test('accessibility setup persists privately, composes recommendations and preserves manual edits',async t => {
  const folder = mkdtempSync(join(tmpdir(),'carecircle-accessibility-'))
  const path = join(folder,'demo.sqlite')
  const original = await fixture(path)
  const {call} = original
  const send = (body:unknown,role:Role = 'gerald') => call('/accessibility',role,'PUT',body)
  const confirm = {action:'confirm',needs:['motor','vision','hearing','typing'],overrides:{text:'large',vibration:false}}
  assert.equal((await send(confirm,'nikki')).status,403)
  assert.equal((await send({...confirm,needs:['standard','vision']})).status,400)
  assert.equal((await send({...confirm,overrides:{buttons:'invalid'}})).status,400)
  assert.equal((await send({action:'skip'})).status,200)
  const skipped = await (await call('/state','gerald')).json() as Snapshot
  assert.equal(skipped.accessibility.status,'skipped')
  assert.equal(skipped.preferences.text,'large')
  await call('/preferences','gerald','PATCH',{contrast:false})
  assert.equal((await send(confirm)).status,200)
  await original.stop()
  const restored = await fixture(path)
  t.after(async () => {await restored.stop();rmSync(folder,{recursive:true,force:true})})
  const state = await (await restored.call('/state','gerald')).json() as Snapshot
  assert.deepEqual(state.accessibility.needs,confirm.needs)
  assert.deepEqual(state.accessibility.overrides,{contrast:false,text:'large',vibration:false})
  assert.equal(state.preferences.text,'large')
  assert.equal(state.preferences.buttons,'large')
  assert.equal(state.preferences.showTranscripts,true)
  assert.equal(state.preferences.voiceFirst,true)
  assert.equal(state.preferences.contrast,false)
  const carer = await (await restored.call('/state','nikki')).json() as Snapshot
  assert.deepEqual(carer.accessibility.needs,[])
  assert.equal(carer.preferences.buttons,'standard')
  assert.equal(Object.hasOwn(carer.users.gerald!,'accessibility'),false)
  await restored.call('/preferences','gerald','PATCH',{notifications:false})
  await restored.call('/accessibility','gerald','PUT',{action:'reset'})
  const reset = await (await restored.call('/state','gerald')).json() as Snapshot
  assert.deepEqual(reset.accessibility.overrides,{})
  assert.equal(reset.preferences.buttons,'standard')
  assert.equal(reset.preferences.notifications,false)
  assert.deepEqual(reset.requests,state.requests)
  assert.deepEqual(reset.conversation.messages,state.conversation.messages)
})

test('a version-one SQLite row upgrades on read and keeps state on the next write',async t => {
  const folder = mkdtempSync(join(tmpdir(),'carecircle-legacy-'))
  const path = join(folder,'demo.sqlite')
  const database = new DatabaseSync(path)
  const {accessibility:_unused,...legacy} = seed()
  const {buttons:_buttons,spacing:_spacing,voiceFirst:_voiceFirst,...oldGerald} = legacy.preferences.gerald
  database.exec('CREATE TABLE demo(id INTEGER PRIMARY KEY, data TEXT NOT NULL)')
  database.prepare('INSERT INTO demo VALUES (1, ?)').run(JSON.stringify({
    ...legacy,preferences:{...legacy.preferences,gerald:{...oldGerald,text:'extra',contrast:true}},
  }))
  database.close()
  const {call,stop} = await fixture(path)
  t.after(async () => {await stop();rmSync(folder,{recursive:true,force:true})})
  const before = await (await call('/state','gerald')).json() as Snapshot
  assert.equal(before.preferences.buttons,'standard')
  assert.equal(before.preferences.voiceFirst,false)
  assert.deepEqual(before.accessibility.overrides,{text:'extra',contrast:true})
  await call('/accessibility','gerald','PUT',{action:'confirm',needs:['motor'],overrides:{}})
  const after = await (await call('/state','gerald')).json() as Snapshot
  assert.equal(after.preferences.buttons,'large')
  assert.equal(after.preferences.text,'extra')
  assert.equal(after.preferences.contrast,true)
  assert.deepEqual(after.requests,before.requests)
})

test('the receiving role saves a fictional display name without changing identity or requests',async t => {
  const {call,stop} = await fixture()
  t.after(stop)
  assert.equal((await call('/elder-profile','nikki','PUT',{name:'Avery'})).status,403)
  assert.equal((await call('/elder-profile','gerald','PUT',{name:' '})).status,400)
  assert.equal((await call('/elder-profile','gerald','PUT',{name:' Avery '})).status,200)
  const older = await (await call('/state','gerald')).json() as Snapshot
  const carer = await (await call('/state','nikki')).json() as Snapshot
  assert.equal(older.user.id,'gerald')
  assert.equal(older.user.name,'Avery')
  assert.equal(older.requests[0].person,'gerald')
  assert.equal(carer.conversation.participant.name,'Avery')
  await call('/reset','gerald','POST')
  const reset = await (await call('/state','gerald')).json() as Snapshot
  assert.equal(reset.user.name,'Gerald')
})
