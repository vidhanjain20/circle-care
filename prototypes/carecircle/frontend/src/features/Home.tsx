import { useState } from 'react'
import { ArrowRight, CalendarDays, ClipboardList, HandHeart, Heart, HeartHandshake, Headphones, Meh, MessageCircle, Smile, Frown, Sun, Users, Clock3, Sparkles, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { closedStates } from '../../../shared/domain'
import { ActionCard, ActionLink, Avatar, Button, Empty, ErrorBox, IconTile, Speak, Status, Switch } from '../components/ui'
import { getError, useCare } from '../services'
import { RequestCard } from './Requests'

export function GeraldHome() {
  const {data,accessibility,change,announce} = useCare()
  const [showCheckIn,setShowCheckIn] = useState(false)
  const feeling = data.dailyCheckIn
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  const incoming = [...data.conversation.messages].reverse().find(item => item.sender === 'nikki' && !item.read)
  const active = data.requests.find(request => request.status === 'accepted' || request.status === 'arranged') || data.requests.find(request => !closedStates.includes(request.status))
  const day = new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'Europe/London'}).format(new Date())
  async function checkIn(value:string) {
    setSaving(true)
    setError('')
    try {await change('/check-in','POST',{feeling:value});announce(value === 'Skipped' ? 'Check-in skipped.' : 'Your check-in was saved.')}
    catch(err) {setError(getError(err))}
    finally{setSaving(false)}
  }
  return <>
    <section className="gerald-hero" aria-labelledby="welcome">
      <div className="hero-copy"><div className="hero-date"><Sun aria-hidden="true" size={19}/>{day}</div><h1 id="welcome">Hello, {data.user.name}<span>!</span></h1><p>We’re here for you.</p></div>
      <div className="hero-photo"><img alt="" src="/images/gerald-garden.webp" fetchPriority="high"/></div>
    </section>
    {data.accessibility.status === 'pending' && <Link to="/profile" className="circle-banner setup-banner"><IconTile icon={SlidersHorizontal}/><span><strong>Make CareCircle comfortable for you</strong><span>Choose the text, buttons and guidance you prefer.</span></span><ArrowRight aria-hidden="true" className="card-arrow" size={20}/></Link>}
    {accessibility.prominentReadAloud && <div className="home-summary"><Speak label="Listen to the home screen" text="Welcome to CareCircle. Choose I need help to make a request. You can also open Messages, My requests or Settings from the navigation."/></div>}
    <div className="home-grid">
      <section className="home-actions" aria-labelledby="actions-title">
        <h2 id="actions-title">How can we help today?</h2>
        {accessibility.guided && <p className="home-guidance">Choose what you’d like to do. Use Home to come back here at any time.</p>}
        <div className={'action-grid' + (accessibility.simple ? ' simple-actions' : '')}>
          <ActionCard to="/request/new" icon={HandHeart} tone="green" title="I need help" detail="Ask your circle for a hand"/>
          {!accessibility.simple && <><ActionCard to="/request/new?category=chat" icon={MessageCircle} tone="peach" title="I’d like a chat" detail="Find a friendly voice"/>
          <ActionCard to="/messages" icon={Headphones} tone="lavender" title="My messages" detail="Read or listen to messages"/>
          <ActionCard to="/requests" icon={ClipboardList} tone="sky" title="My requests" detail="See how things are going"/></>}
        </div>
        {accessibility.simple && <details className="panel adaptive-details home-more"><summary>More things you can do</summary><div className="button-row">
          <ActionLink variant="secondary" to="/request/new?category=chat">I’d like a chat</ActionLink><ActionLink variant="secondary" to="/circle">My care circle</ActionLink>
          {data.preferences.checkIns && <Button variant="secondary" aria-expanded={showCheckIn} onClick={() => setShowCheckIn(!showCheckIn)}>Daily check-in</Button>}
        </div></details>}
        {!accessibility.simple && <Link className="circle-banner" to="/circle"><IconTile icon={Users}/><span><strong>My care circle</strong><span>See the people you know and trust</span></span><ArrowRight aria-hidden="true" className="card-arrow" size={20}/></Link>}
      </section>
      <aside className="home-rail" aria-label="Updates and check-in">
        {(incoming || active) && <section aria-labelledby="update-title"><h2 id="update-title">Your latest update</h2>
          <div className="panel message-preview">
            {incoming ? <>
              <div className="preview-heading"><Avatar user={data.conversation.participant}/><div><h3>{data.conversation.participant.name} sent {incoming.voice ? 'a voice message' : 'a message'}</h3><span className="muted">Your neighbour</span></div></div>
              <ActionLink to="/messages" variant="secondary"><Headphones aria-hidden="true" size={20}/>{incoming.voice && !accessibility.showTranscripts ? 'Listen to message' : 'Open message'}</ActionLink>
              {active?.assignment && <Link className="text-link" to={'/requests/' + active.id}>View your arrangement <ArrowRight aria-hidden="true" size={17}/></Link>}
            </> : active && <><Status status={active.status}/><h3>{active.assignment ? (data.users[active.assignment.carer]?.name || 'Someone') + ' offered to help' : 'Your request is open'}</h3><p>{active.assignment?.proposedTime || 'We’ll let you know when there’s an update.'}</p><ActionLink to={'/requests/' + active.id} variant="secondary">View request <ArrowRight aria-hidden="true" size={18}/></ActionLink></>}
          </div>
        </section>}
        {(!accessibility.simple || showCheckIn) && data.preferences.checkIns && <section id="check-in" tabIndex={-1} className="panel check-in" aria-labelledby="check-in-title">
          <div className="check-in-label"><Heart size={18} aria-hidden="true"/> Daily check-in</div>
          <h2 id="check-in-title">How are you feeling today?</h2>
          {feeling ? feeling === 'Not great' ? <><p>Would a friendly chat help today?</p><ActionLink to="/request/new?category=chat">Ask for a chat</ActionLink></> : <p role="status">{feeling === 'Skipped' ? 'Check-in skipped for now.' : 'Thanks for checking in.'}</p> : <>
            <div className="moods">{([{name:'Good',icon:Smile,tone:'mint'},{name:'Okay',icon:Meh,tone:'peach'},{name:'Not great',icon:Frown,tone:'lavender'}]).map(({name,icon:Icon,tone}) => <button type="button" key={name} className={'mood tone-' + tone} disabled={saving} onClick={() => void checkIn(name)}><Icon size={25} aria-hidden="true"/>{name}</button>)}</div>
            <button type="button" className="text-button" disabled={saving} onClick={() => void checkIn('Skipped')}>Skip for now</button>
          </>}<ErrorBox message={error}/>
        </section>}
      </aside>
    </div>
    <div className="safety-strip"><ShieldCheck aria-hidden="true" size={19}/><span>In a life-threatening emergency, call <a href="tel:999">999</a>.</span></div>
  </>
}
export function NikkiHome() {
  const {data,accessibility,change,announce} = useCare()
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  const requests = data.requests
  const incoming = requests.filter(item => item.status === 'notified' && !item.assignment)
  const upcoming = requests.filter(item => item.status === 'arranged')
  const accepted = requests.filter(item => item.status === 'accepted')
  const completed = requests.filter(item => item.status === 'completed')
  const hour = Number(new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:'Europe/London'}).format(new Date()))
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const canHelp = !!data.capabilities?.available
  return <>
    <section className="carer-hero">
      <div><div className="hero-date"><Sun size={19} aria-hidden="true"/>Your community, closer</div><h1>{greeting}, {data.user.name}!</h1><p>A little kindness goes a long way.</p></div>
      <div className="availability-card"><IconTile icon={HeartHandshake}/><Switch checked={canHelp} disabled={saving} label={canHelp ? 'You’re available to help' : 'You’re taking a break'} detail={canHelp ? 'New request alerts are on.' : 'New request alerts are paused.'} onChange={async () => {setSaving(true);setError('');try {await change('/availability','PATCH',{available:!canHelp});announce(canHelp ? 'Availability paused.' : 'You’re available to help.')}catch(err){setError(getError(err))}finally{setSaving(false)}}}/><ErrorBox message={error}/></div>
    </section>
    {!accessibility.simple && <div className="stat-grid">
      {[{label:'New requests',value:incoming.length,icon:Sparkles,tone:'mint',to:'#new-requests'},{label:'Upcoming',value:upcoming.length,icon:CalendarDays,tone:'peach',to:'#upcoming'},{label:'Completed',value:completed.length,icon:Heart,tone:'lavender',to:'/requests?view=history'}].map(({label,value,icon,tone,to}) => <Link key={label} to={to} className="panel stat"><IconTile icon={icon} tone={tone}/><span><strong>{value}</strong><span>{label}</span></span><ArrowRight aria-hidden="true" size={18} className="card-arrow"/></Link>)}
    </div>}
    <div className="home-grid carer-grid">
      <section id="new-requests" tabIndex={-1}><div className="section-heading"><h2>New requests</h2><Link to="/requests" className="text-link">View all <ArrowRight aria-hidden="true" size={16}/></Link></div>
        {incoming.length ? <div className="stack">{incoming.map((item,index) => <RequestCard key={item.id} request={item} recommended={index === 0}/>)}</div> : <Empty title="You’re all caught up" detail="Suitable requests will appear here when they come in."/>}
      </section>
      <aside className="home-rail">
        <section id="upcoming" tabIndex={-1}><h2>Upcoming arrangements</h2>
          {upcoming.length ? <div className="stack">{upcoming.map(item => <Link key={item.id} className="panel compact-item" to={'/requests/' + item.id}><IconTile icon={CalendarDays} tone="peach"/><span><strong>{data.users[item.person]?.name}</strong><span>{item.assignment?.proposedTime}</span></span></Link>)}</div> : <div className="panel compact-item"><IconTile icon={CalendarDays} tone="peach"/><span><strong>No upcoming arrangements</strong><span>Confirmed calls and visits appear here.</span></span></div>}
        </section>
        <section><h2>Offers you’ve made</h2>{accepted.length ? <div className="stack">{accepted.map(item => <Link key={item.id} className="panel compact-item" to={'/requests/' + item.id}><IconTile icon={Clock3} tone="sky"/><span><strong>{data.users[item.person]?.name}</strong><span>Waiting for confirmation</span></span></Link>)}</div> : <div className="panel compact-item"><IconTile icon={Clock3} tone="sky"/><span><strong>No open offers</strong><span>Requests you’ve accepted appear here.</span></span></div>}</section>
        {!data.capabilities?.onboarded && <ActionCard to="/profile" icon={Users} tone="lavender" title="Set up your carer profile" detail="Choose how and when you’d like to help"/>}
      </aside>
    </div>
  </>
}
