import { useState } from 'react'
import { ArrowRight, Bell, CalendarDays, CircleCheck, Clock3, HeartHandshake, MessageCircle, Phone, ShieldCheck, Users, Flag, Ban } from 'lucide-react'
import { Link } from 'react-router-dom'
import { closedStates, type Notification } from '../../../shared/domain'
import { ActionLink, Avatar, Button, Dialog, Empty, ErrorBox, IconTile, PageHeading, Speak } from '../components/ui'
import { getError, useCare } from '../services'

export function NotificationsPage() {
  const {data,accessibility,change,announce} = useCare()
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const icons = {request:HeartHandshake,message:MessageCircle,arrangement:CalendarDays,reminder:Clock3}
  const nextAction = (item:Notification) => {
    if (!accessibility.simple) return 'Open update'
    if (item.kind === 'message') return 'Open message'
    if (item.kind === 'arrangement') return 'View arrangement'
    if (item.kind === 'reminder') return 'View reminder'
    return 'View request'
  }
  const unread = data.notifications.filter(item => !item.read).length
  async function mark(item?:Notification) {
    setBusy(true);setError('')
    try {await change('/notifications/read','PATCH',item ? {id:item.id} : {});announce(item ? 'Notification marked as read.' : 'All notifications marked as read.')}
    catch(err){setError(getError(err))}
    finally{setBusy(false)}
  }
  return <><PageHeading title="Notifications" detail={unread ? unread + (unread === 1 ? ' unread update' : ' unread updates') : 'You’re up to date.'} action={unread > 0 && <Button variant="secondary" disabled={busy} onClick={() => void mark()}><CircleCheck size={19} aria-hidden="true"/>Mark all as read</Button>}/>
    <ErrorBox message={error}/>
    {!data.preferences.notifications && <p className="inline-note">New notifications are paused. <Link to="/settings">Change preferences</Link></p>}
    {data.notifications.length ? <div className="stack notification-list">{data.notifications.map(item => <article className={'panel notification ' + (!item.read ? 'unread' : '')} key={item.id}><IconTile icon={icons[item.kind]} tone={item.kind === 'message' ? 'lavender' : 'mint'}/><div><h2>{item.title}</h2><p>{item.detail}</p><small><time dateTime={item.createdAt}>{new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/London'}).format(new Date(item.createdAt))}</time>{!item.read ? ' · Unread' : ''}</small><div className="button-row"><ActionLink to={item.href} variant={accessibility.simple ? 'primary' : 'secondary'}>{nextAction(item)} <ArrowRight aria-hidden="true" size={17}/></ActionLink>{!item.read && !accessibility.simple && <Button variant="quiet" disabled={busy} onClick={() => void mark(item)}>Mark as read</Button>}<Speak text={item.title + '. ' + item.detail} label={accessibility.prominentReadAloud ? 'Listen to this update' : undefined}/></div></div></article>)}</div> : <Empty icon={Bell} title="No notifications yet" detail="Updates about requests and messages will appear here."/>}
  </>
}

export function CirclePage() {
  const {data,role,change,announce} = useCare()
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [call,setCall] = useState(false)
  const reminder = data.reminder
  const due = reminder && reminder.frequency !== 'off' && !reminder.dismissed && new Date(reminder.dueAt).getTime() <= Date.now()
  async function update(action:string) {
    setBusy(true);setError('')
    try {await change('/reminder','PATCH',{action});announce('Check-in reminder updated.')}
    catch(err){setError(getError(err))}
    finally{setBusy(false)}
  }
  return <><PageHeading title={role === 'gerald' ? 'My care circle' : 'Care circle'} detail="People who’ve agreed to connect and support each other."/>
    <div className="request-list">{data.circle.map(connection => {
      const person = data.users[connection.person]
      const related = data.requests.filter(item => role === 'nikki' ? item.person === connection.person : item.assignment?.carer === connection.person)
      const active = related.filter(item => !closedStates.includes(item.status))
      const upcoming = related.filter(item => item.status === 'arranged')
      const canMessage = connection.person === data.conversation.participant.id && !data.conversation.blocked
      return <article className="panel form-panel" key={connection.person}><div className="person-inline"><Avatar user={person} size="large"/><div><h2>{person?.name}</h2><p>{connection.relationship}</p></div></div><p>{person?.bio}</p><div className="request-meta"><span><Users aria-hidden="true" size={18}/>{active.length} open {active.length === 1 ? 'request' : 'requests'}</span><span><CalendarDays aria-hidden="true" size={18}/>{upcoming.length} upcoming</span></div>
      {connection.frequency && <p><strong>Shared check-in preference:</strong> {connection.frequency}</p>}
      {connection.lastInteraction && <p><strong>Last confirmed interaction:</strong> {connection.lastInteraction}</p>}
      {canMessage && <ActionLink to="/messages" variant="secondary"><MessageCircle aria-hidden="true" size={19}/>Message {person?.name}</ActionLink>}</article>
    })}</div>
    {reminder && <section className="panel form-panel reminder-panel"><div className="section-icon"><IconTile icon={Bell} tone="peach"/><h2>Check-in reminders</h2></div><p>{due ? 'You asked us to remind you to check in with Gerald this week.' : 'Choose how often you’d like a reminder to get in touch with Gerald.'}</p>
      {due && <div className="button-row"><ActionLink to="/messages" variant="secondary">Send a message</ActionLink><Button variant="secondary" onClick={() => setCall(true)}>Arrange a call</Button><Button variant="quiet" disabled={busy} onClick={() => void update('later')}>Remind me later</Button><Button variant="quiet" disabled={busy} onClick={() => void update('dismiss')}>Dismiss</Button></div>}
      <label className="field">Reminder frequency<select value={reminder.frequency} onChange={event => void update(event.target.value)} disabled={busy}><option value="off">Off</option><option value="weekly">Weekly</option><option value="fortnightly">Every two weeks</option></select></label><ErrorBox message={error}/>
    </section>}
    {call && <Dialog title="Arrange a call" description="Agree on a time with Gerald by message. This demo does not place calls." onClose={() => setCall(false)}><ActionLink to="/messages"><Phone size={19} aria-hidden="true"/>Open messages</ActionLink></Dialog>}
  </>
}

export function SafetyPage() {
  const {data,change,announce} = useCare()
  const [action,setAction] = useState<'block'|'unblock'|'report'>()
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [reason,setReason] = useState('')
  const person = data.conversation.participant
  return <div className="narrow"><PageHeading title="Help & safety" detail="You’re in control of your connections."/>
    <section className="panel form-panel"><div className="section-icon"><IconTile icon={ShieldCheck} tone="peach"/><h2>Emergency help</h2></div><p>CareCircle is a fictional demo for everyday community support. For a life-threatening emergency in the UK, call <a href="tel:999"><strong>999</strong></a>.</p></section>
    <section className="panel form-panel reminder-panel"><h2>Manage your connection with {person.name}</h2><p>Only agreed connections can share messages. You can pause messages or record a concern at any time.</p><div className="button-row"><Button variant="secondary" onClick={() => {setError('');setAction(data.conversation.blocked ? 'unblock' : 'block')}}><Ban aria-hidden="true" size={19}/>{data.conversation.blocked ? 'Unblock connection' : 'Block connection'}</Button><Button variant="secondary" onClick={() => {setError('');setReason('');setAction('report')}}><Flag aria-hidden="true" size={19}/>Report a concern</Button></div></section>
    {action && <Dialog title={action === 'report' ? 'Report a concern' : action === 'block' ? 'Block this connection?' : 'Unblock this connection?'} description={action === 'report' ? 'Reports are stored in this fictional demo. For urgent help, use the appropriate local service.' : 'This changes whether you can send new messages to each other.'} onClose={() => {if(!busy)setAction(undefined)}}><form className="stack" onSubmit={async event => {
      event.preventDefault();if(busy)return;setBusy(true);setError('')
      try {await change('/safety','POST',{action,reason:action === 'report' ? reason : undefined});announce(action === 'report' ? 'Demo report saved.' : 'Connection updated.');setAction(undefined)}
      catch(err){setError(getError(err))}
      finally{setBusy(false)}
    }}>{action === 'report' && <label className="field">What happened? <small>Optional</small><textarea rows={3} value={reason} maxLength={500} onChange={event => setReason(event.target.value)}/></label>}<ErrorBox message={error}/><div className="button-row"><Button variant="secondary" disabled={busy} onClick={() => setAction(undefined)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : action === 'report' ? 'Save demo report' : 'Confirm change'}</Button></div></form></Dialog>}
  </div>
}
