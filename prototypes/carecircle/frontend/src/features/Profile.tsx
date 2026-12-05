import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Check, Footprints, HandHeart, HeartHandshake, House, Laptop, MessageCircle, Mic, Phone, UserRound } from 'lucide-react'
import { activities, weekdays, type CarerCapabilities } from '../../../shared/domain'
import { Button, ErrorBox, IconTile, PageHeading, Switch } from '../components/ui'
import { getError, useCare } from '../services'
const icons = [Phone,MessageCircle,Mic,HeartHandshake,House,Laptop,Footprints,HandHeart]
const steps = ['About you','How you help','When you’re free']
const times = {start:'09:00',end:'17:00'}

export function ProfilePage() {
  const {data,change,announce} = useCare()
  const [draft,setDraft] = useState<CarerCapabilities>(() => data.capabilities!)
  const [notifications,setNotifications] = useState(data.preferences.notifications)
  const [step,setStep] = useState(0)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [saved,setSaved] = useState(false)
  function set<K extends keyof CarerCapabilities>(key:K,value:CarerCapabilities[K]) {setDraft(previous => ({...previous,[key]:value}));setSaved(false)}
  async function submit(event:FormEvent) {
    event.preventDefault();setError('')
    if (step < 2) {setStep(step+1);return}
    if (draft.slots.some(slot => slot.start >= slot.end)) {setError('End times need to follow start times.');return}
    setBusy(true)
    try {await change('/onboarding','PUT',{profile:{...draft,onboarded:true},notifications});setSaved(true);announce('Carer profile saved.')}
    catch(err){setError(getError(err))}
    finally{setBusy(false)}
  }
  return <div className="narrow"><PageHeading title={data.capabilities?.onboarded ? 'Carer profile' : 'Set up your carer profile'} detail="Tell your circle a little about yourself and choose how you’d like to help."/>
    <ol className="profile-steps" aria-label="Profile setup progress">{steps.map((label,index) => <li aria-current={index === step ? 'step' : undefined} className={index === step ? 'current' : ''} key={label}><span>{index+1}</span>{label}</li>)}</ol>
    <form className="panel form-panel stack" onSubmit={submit}>
      {step === 0 && <><div className="section-icon"><IconTile icon={UserRound}/><h2>About you</h2></div><label className="field">Display name<input required maxLength={60} value={draft.name} onChange={event => set('name',event.target.value)}/></label>
        <label className="field">Short introduction <small>Shared with your approved connections</small><textarea maxLength={250} rows={3} value={draft.bio} onChange={event => set('bio',event.target.value)}/></label>
        <label className="field">Relationships to people you support<input maxLength={120} value={draft.relationship} onChange={event => set('relationship',event.target.value)}/></label>
        <label className="field">Existing care circle connections <small>Your notes about the people you already know</small><input maxLength={160} value={draft.connections} onChange={event => set('connections',event.target.value)}/></label>
        <label className="field">Languages spoken<input maxLength={120} value={draft.languages} onChange={event => set('languages',event.target.value)}/></label>
        <label className="field">Professional qualifications <small>Optional · Self-reported and unverified</small><input maxLength={250} value={draft.qualifications} onChange={event => set('qualifications',event.target.value)}/></label>
      </>}
      {step === 1 && <><div className="section-icon"><IconTile icon={HeartHandshake} tone="peach"/><h2>How you help</h2></div><fieldset><legend>Activities you’d enjoy</legend><div className="option-grid">{activities.map((activity,index) => <label className={'radio-card ' + (draft.activities.includes(activity) ? 'selected' : '')} key={activity}><input type="checkbox" checked={draft.activities.includes(activity)} onChange={event => set('activities',event.target.checked ? [...draft.activities,activity] : draft.activities.filter(name => name !== activity))}/><IconTile icon={icons[index]}/>{activity}</label>)}</div></fieldset>
        <fieldset><legend>How you prefer to help</legend><label className="check-row"><input type="checkbox" checked={draft.remote} onChange={event => set('remote',event.target.checked)}/>Remote support</label><label className="check-row"><input type="checkbox" checked={draft.inPerson} onChange={event => set('inPerson',event.target.checked)}/>In-person support</label></fieldset>
        <label className="field">Preferred travel radius (miles)<input type="number" min={0} max={50} required value={draft.radius} onChange={event => set('radius',Number(event.target.value))}/></label>
      </>}
      {step === 2 && <><div className="section-icon"><IconTile icon={CalendarDays} tone="sky"/><h2>When you’re free</h2></div><fieldset><legend>Typical days and times</legend>
        {weekdays.map(day => {
          const slot = draft.slots.find(value => value.day === day)
          const other = draft.slots.filter(value => value.day !== day)
          return <div className="weekday" key={day}><label className="check-row"><input type="checkbox" checked={!!slot} onChange={event => set('slots',event.target.checked ? [...other,{day,...times}] : other)}/>{day}</label>{slot && <div className="two-fields"><label className="field">Start <span className="sr-only">{day}</span><input type="time" value={slot.start} required onChange={event => set('slots',[...other,{...slot,start:event.target.value}])}/></label><label className="field">End <span className="sr-only">{day}</span><input type="time" value={slot.end} required onChange={event => set('slots',[...other,{...slot,end:event.target.value}])}/></label></div>}</div>
        })}
        </fieldset><Switch checked={notifications} label="In-app notifications" detail="Receive updates about requests and messages." onChange={() => {setNotifications(!notifications);setSaved(false)}}/><p>You can manage alert categories and quiet hours in <a href="/settings">Settings</a>.</p>
      </>}
      {saved && <p className="inline-note" role="status"><Check aria-hidden="true" size={20}/>Your profile is saved.</p>}
      <ErrorBox message={error}/>
      <div className="button-row">{step > 0 && <Button variant="secondary" disabled={busy} onClick={() => {setStep(step-1);setError('')}}><ArrowLeft size={18} aria-hidden="true"/>Back</Button>}<Button type="submit" disabled={busy}>{busy ? 'Saving…' : step === 2 ? 'Save carer profile' : 'Continue'}{step < 2 && <ArrowRight size={18} aria-hidden="true"/>}</Button></div>
    </form>
  </div>
}
