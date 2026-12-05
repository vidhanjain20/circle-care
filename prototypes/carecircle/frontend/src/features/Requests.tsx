import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, HandHeart, HeartHandshake, Laptop, MessageCircle, Phone, Sparkles, Users } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { closedStates, statusLabels, titles, type CareRequest, type RequestStatus } from '../../../shared/domain'
import { ActionLink, Avatar, Button, Dialog, Empty, ErrorBox, IconTile, PageHeading, Speak, Status } from '../components/ui'
import { getError, useCare } from '../services'

type Action = 'accept' | 'decline' | 'arrange' | 'another-time' | 'complete' | 'cancel'
const categoryIcon = {chat:MessageCircle,tech:Laptop,company:Users,everyday:HandHeart,other:Sparkles}
const relations = {gerald:'Your neighbour',arthur:'Community connection',margaret:'Community connection',sarah:'Your daughter',nikki:'Your neighbour',james:'Community volunteer'}
const explanations: Partial<Record<RequestStatus,string>> = {
  pending:'We’ve received your request.',matching:'We’re finding someone suitable.',notified:'We’ll let you know when someone is available.',
  accepted:'Check the proposed time and let your carer know if it works for you.',arranged:'The time is confirmed. You can message each other in CareCircle.',
  completed:'This interaction is saved in your history.',cancelled:'This request is closed.',unresolved:'No one is available yet. You can leave this open or cancel it.',
  expired:'This request has expired. You can create a new one if you still need support.',failed:'This request could not be processed. Please try again.',
}

export function RequestCard({request,recommended=false}:{request:CareRequest;recommended?:boolean}) {
  const {data,role} = useCare()
  const [action,setAction] = useState<Action>()
  const person = data.users[request.person]
  const newRequest = role === 'nikki' && !request.assignment && request.status === 'notified'
  return <article className="panel request-card">
    <div className="request-card-top"><div className="person-inline">{role === 'nikki' ? <Avatar user={person}/> : <IconTile icon={categoryIcon[request.category]}/>}<span>{role === 'nikki' ? <><strong>{person?.name}</strong><small>{relations[request.person]}</small></> : <strong>{titles[request.category]}</strong>}</span></div>{recommended && newRequest ? <span className="recommend"><Sparkles aria-hidden="true" size={15}/> Recommended for you</span> : <Status status={request.status}/>}</div>
    {role === 'nikki' && <h3><Link to={'/requests/' + request.id}>{titles[request.category]}</Link></h3>}
    {request.description && <p className="request-description">{request.description}</p>}
    <RequestMeta request={request}/>
    {newRequest && <p className="match-note"><HeartHandshake aria-hidden="true" size={18}/> Matches your care circle and activity preferences.</p>}
    {recommended && newRequest && <Status status={request.status}/>}
    <div className="button-row">
      {newRequest ? <><Button disabled={!data.capabilities?.available} onClick={() => setAction('accept')}>I can help <ArrowRight size={18} aria-hidden="true"/></Button><Button variant="quiet" onClick={() => setAction('decline')}>Not this time</Button></> : <ActionLink to={'/requests/' + request.id} variant="secondary">View request <ArrowRight aria-hidden="true" size={18}/></ActionLink>}
    </div>
    {action && <RequestDialog request={request} action={action} onClose={() => setAction(undefined)}/>}
  </article>
}

function RequestMeta({request}:{request:CareRequest}) {
  return <div className="request-meta"><span><Clock3 aria-hidden="true" size={17}/>{request.duration}</span><span>{request.method === 'Phone call' ? <Phone aria-hidden="true" size={17}/> : <Users aria-hidden="true" size={17}/>} {request.method}</span><span><CalendarDays aria-hidden="true" size={17}/>{request.assignment?.proposedTime || request.needed}</span></div>
}

export function RequestsPage() {
  const {data,role} = useCare()
  const [search,setSearch] = useSearchParams()
  const tab = search.get('view') === 'history' ? 'history' : 'active'
  const selected = data.requests.filter(item => closedStates.includes(item.status) === (tab === 'history'))
  return <><PageHeading title={role === 'gerald' ? 'My requests' : 'Requests'} detail={role === 'gerald' ? 'Follow your requests and see what happens next.' : 'Review new requests, arrangements and past interactions.'} action={role === 'gerald' && <ActionLink to="/request/new"><HandHeart aria-hidden="true" size={21}/> I need help</ActionLink>}/>
    <div className="segments" aria-label="Filter requests"><Button variant={tab === 'active' ? 'primary' : 'quiet'} aria-pressed={tab === 'active'} onClick={() => setSearch({})}>Active requests</Button><Button variant={tab === 'history' ? 'primary' : 'quiet'} aria-pressed={tab === 'history'} onClick={() => setSearch({view:'history'})}>History</Button></div>
    {selected.length ? <div className="request-list">{selected.map(item => <RequestCard key={item.id} request={item}/>)}</div> : <Empty title={tab === 'history' ? 'No past requests yet' : 'No open requests'} detail={tab === 'history' ? 'Completed and cancelled requests appear here.' : 'New requests will appear here when they’re available.'} action={role === 'gerald' && tab === 'active' && <ActionLink to="/request/new">Ask for help</ActionLink>}/>}
  </>
}

export function RequestPage() {
  const {id} = useParams()
  const {data,role} = useCare()
  const [action,setAction] = useState<Action>()
  const navigate = useNavigate()
  const request = data.requests.find(item => item.id === id)
  if (!request) return <Empty title="Request unavailable" detail="The request may have changed, or it may be outside your care circle." action={<ActionLink to="/requests">See your requests</ActionLink>}/>
  const carer = request.assignment && data.users[request.assignment.carer]
  const state = request.status
  const steps: RequestStatus[] = ['pending','matching','notified','accepted','arranged','completed']
  const current = steps.indexOf(state)
  return <div className="narrow"><Link to="/requests" className="back-link"><ArrowLeft size={19} aria-hidden="true"/>Requests</Link>
    <PageHeading title={titles[request.category]} detail={role === 'nikki' ? data.users[request.person]?.name + ' · ' + relations[request.person] : undefined}/>
    <div className="panel form-panel stack">
      <div><Status status={state}/><h2 className="status-heading">{state === 'accepted' && carer ? carer.name + ' can help' : statusLabels[state]}</h2><p>{state === 'accepted' && role === 'nikki' ? 'You’ll hear when your offer is confirmed.' : explanations[state]}</p></div>
      {carer && <div className="approved-profile"><Avatar user={carer}/><div><strong>{carer.name} · {relations[carer.id]}</strong><p>{carer.bio}</p><p><strong>{request.assignment?.proposedTime}</strong></p></div></div>}
      {request.reason && <p className="inline-note">{request.reason}</p>}
      {request.description && <p>{request.description}</p>}
      <RequestMeta request={request}/>
      <Speak text={statusLabels[state] + '. ' + (explanations[state] || '') + ' ' + (request.assignment?.proposedTime || '')}/>
      <div className="button-row">
        {state === 'notified' && role === 'nikki' && <><Button disabled={!data.capabilities?.available} onClick={() => setAction('accept')}>I can help</Button><Button variant="quiet" onClick={() => setAction('decline')}>Not this time</Button></>}
        {state === 'accepted' && role === 'gerald' && !request.reason?.startsWith('Gerald suggested ') && <Button onClick={() => setAction('arrange')}>Confirm this time</Button>}
        {(state === 'accepted' || state === 'arranged') && <><Button variant="secondary" onClick={() => setAction('another-time')}>{role === 'gerald' ? 'Request another time' : 'Suggest another time'}</Button>{request.person === 'gerald' && carer?.id === 'nikki' && <ActionLink to="/messages" variant="secondary"><MessageCircle size={20} aria-hidden="true"/>Send a message</ActionLink>}</>}
        {state === 'arranged' && <Button onClick={() => setAction('complete')}><Check aria-hidden="true" size={20}/>Mark as completed</Button>}
      </div>
      {!closedStates.includes(state) && (role === 'gerald' || request.assignment?.carer === role) && <div><Button variant="quiet" className="danger-text" onClick={() => setAction('cancel')}>{role === 'nikki' ? 'Cancel my offer' : 'Cancel request'}</Button></div>}
    </div>
    {role === 'gerald' && current >= 0 && <section className="panel timeline"><h2>Request progress</h2><ol>{steps.map((step,index) => <li key={step} className={index <= current ? 'reached' : ''} aria-current={index === current ? 'step' : undefined}><span className="step-indicator">{index < current ? <Check size={15} aria-hidden="true"/> : index + 1}</span><span>{statusLabels[step]}{index === current && <small>Current step</small>}</span></li>)}</ol></section>}
    {action && <RequestDialog request={request} action={action} onClose={() => setAction(undefined)} after={() => {if(action === 'decline' || (action === 'cancel' && role === 'nikki')) navigate('/requests')}}/>}
  </div>
}

const actionNames: Record<Action,{title:string;button:string;description:string}> = {
  accept:{title:'Offer to help',button:'Send my offer',description:'Enter a time that works for you. The person requesting support can confirm it or suggest a change.'},
  decline:{title:'Pass on this request?',button:'Not this time',description:'We’ll keep looking for someone suitable.'},
  arrange:{title:'Confirm your arrangement?',button:'Confirm arrangement',description:'Your carer will see that you agreed to this time.'},
  'another-time':{title:'Suggest another time',button:'Send suggested time',description:'Share a time that works for you.'},
  complete:{title:'Mark this interaction as completed?',button:'Mark as completed',description:'Both participants will see the completed interaction in their history.'},
  cancel:{title:'Cancel this arrangement or request?',button:'Yes, cancel',description:'We’ll let the other participant know about the cancellation.'},
}
function RequestDialog({request,action,onClose,after}:{request:CareRequest;action:Action;onClose:()=>void;after?:()=>void}) {
  const {change,announce} = useCare()
  const [time,setTime] = useState(action === 'accept' ? 'Today at 2:00 pm' : '')
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const needsTime = action === 'accept' || action === 'another-time'
  const info = actionNames[action]
  async function submit(event:FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true);setError('')
    try {
      await change('/requests/' + request.id + (action === 'accept' || action === 'decline' ? '/' + action : '/status'),action === 'accept' || action === 'decline' ? 'POST' : 'PATCH',
        action === 'accept' ? {time} : action === 'decline' ? undefined : {action,...needsTime ? {time} : {}})
      announce(action === 'accept' ? 'Your offer was sent.' : 'Request updated.')
      onClose();after?.()
    } catch(err) {setError(getError(err))}
    finally {setBusy(false)}
  }
  return <Dialog title={info.title} description={info.description} onClose={() => {if(!busy)onClose()}}><form className="stack" onSubmit={submit}>
    {needsTime && <label className="field">Proposed time <input required minLength={2} maxLength={80} value={time} onChange={event => setTime(event.target.value)} placeholder="For example, tomorrow at 11 am"/></label>}
    {action === 'arrange' && <p><strong>{request.assignment?.proposedTime}</strong></p>}
    <ErrorBox message={error}/><div className="button-row"><Button variant="secondary" disabled={busy} onClick={onClose}>Go back</Button><Button type="submit" disabled={busy} variant={action === 'cancel' ? 'danger' : 'primary'}>{busy ? 'Saving…' : info.button}</Button></div>
  </form></Dialog>
}
