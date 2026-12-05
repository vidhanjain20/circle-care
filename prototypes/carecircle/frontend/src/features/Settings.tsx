import { useState } from 'react'
import { ArrowRight, Bell, Eye, Heart, Moon, ShieldCheck, SlidersHorizontal, Type, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { notificationKinds, type UserPreferences } from '../../../shared/domain'
import { Button, Dialog, ErrorBox, IconTile, PageHeading, Switch } from '../components/ui'
import { getError, useCare } from '../services'
import { AppearanceControls, AppearancePreview } from './accessibility/PreferenceControls'

const kindNames = {request:'New requests', message:'Messages', arrangement:'Arrangement updates', reminder:'Reminders'}
const toggles = [
  {key:'motion',label:'Reduce motion',detail:'Keep transitions and movement to a minimum.'},
  {key:'simple',label:'Simplified home',detail:'Keep the main action easy to find.'},
  {key:'guided',label:'Extra guidance',detail:'Show short instructions and next steps.'},
  {key:'readAloud',label:'Show Read aloud actions',detail:'Listen to important text when you choose.'},
  {key:'prominentReadAloud',label:'Make Read aloud easier to find',detail:'Show a larger control and a home summary.'},
  {key:'voiceFirst',label:'Voice messages first',detail:'Show the recording button above the text box.'},
  {key:'showTranscripts',label:'Show transcripts where available',detail:'Open written alternatives automatically when supplied.'},
  {key:'visualAlerts',label:'Visual alerts',detail:'Show a visible badge when you have unread updates.'},
  {key:'sound',label:'Notification sounds',detail:'Play a short sound for new in-app alerts.'},
  {key:'vibration',label:'Vibration',detail:'Vibrate for alerts on supported devices.'},
] as const

export function SettingsPage() {
  const {data,role,device,change,announce} = useCare()
  const [draft,setDraft] = useState<Partial<UserPreferences>>({})
  const [busy,setBusy] = useState(false)
  const [reset,setReset] = useState(false)
  const [error,setError] = useState('')
  const prefs = {...data.preferences,...draft}
  const dirty = Object.keys(draft).length > 0
  function edit(patch:Partial<UserPreferences>) {
    setDraft(previous => ({...previous,...patch}))
  }
  async function save(resetDefaults=false) {
    if (busy) return
    setBusy(true);setError('')
    try {
      if (resetDefaults) await change('/accessibility','PUT',{action:'reset'})
      else await change('/preferences','PATCH',draft)
      setDraft({});setReset(false);announce(resetDefaults ? 'Accessible defaults restored.' : 'Preferences saved.')
    } catch (err) {setError(getError(err))}
    finally {setBusy(false)}
  }
  return <><PageHeading title="Settings & accessibility" detail={'Make CareCircle comfortable for ' + data.user.name + '.'}
    action={role === 'gerald' && <Link to="/accessibility" className="button button-secondary"><SlidersHorizontal aria-hidden="true" size={20}/>Review accessibility choices</Link>}/>
    <ErrorBox message={error}/>
    <div className="settings-layout">
      <form className="stack settings-controls" onSubmit={event => {event.preventDefault();void save()}}>
        <section className="panel form-panel"><div className="section-icon"><IconTile icon={Type}/><h2>Text and appearance</h2></div>
          <AppearanceControls value={prefs} onChange={edit} disabled={busy}/>
          {toggles.slice(0,3).map(({key,label,detail}) => <Switch key={key} checked={prefs[key]} disabled={busy} label={label} detail={key === 'motion' && device.reducedMotion ? 'Your device already requests less motion.' : detail} onChange={() => edit({[key]:!prefs[key]})}/>)}
        </section>
        <section className="panel form-panel"><div className="section-icon"><IconTile icon={Eye} tone="lavender"/><h2>Listening, messages and alerts</h2></div>
          {toggles.slice(3).map(({key,label,detail}) => <Switch key={key} checked={prefs[key]} disabled={busy} label={label}
            detail={key === 'vibration' && !device.vibration ? 'Your current browser cannot vibrate.' : detail} onChange={() => edit({[key]:!prefs[key]})}/>)}
        </section>
        <section className="panel form-panel"><div className="section-icon"><IconTile icon={Bell} tone="peach"/><h2>Notifications</h2></div>
          <Switch checked={prefs.notifications} disabled={busy} label="In-app notifications" detail="Keep new alerts in your notification centre." onChange={() => edit({notifications:!prefs.notifications})}/>
          <fieldset><legend>Alert categories</legend><div className="checks">{notificationKinds.map(kind => <label className="check-row" key={kind}><input type="checkbox" checked={prefs.categories.includes(kind)} disabled={busy || !prefs.notifications} onChange={event => edit({categories:event.target.checked ? [...prefs.categories,kind] : prefs.categories.filter(value => value !== kind)})}/>{kindNames[kind]}</label>)}</div></fieldset>
          <div className="quiet-form"><div className="section-icon"><Moon size={20} aria-hidden="true"/><h3>Quiet hours</h3></div><p>Sounds and vibration are silent during these UK times.</p><div className="two-fields"><label className="field">From<input type="time" required value={prefs.quietStart} onChange={event => edit({quietStart:event.target.value})}/></label><label className="field">Until<input type="time" required value={prefs.quietEnd} onChange={event => edit({quietEnd:event.target.value})}/></label></div></div>
        </section>
        {role === 'gerald' && <section className="panel form-panel"><div className="section-icon"><IconTile icon={Heart}/><h2>Daily check-ins</h2></div><Switch checked={prefs.checkIns} disabled={busy} label="Show daily check-ins" detail="Answer a quick question about how you’re feeling, whenever you wish." onChange={() => edit({checkIns:!prefs.checkIns})}/></section>}
        <div className="panel form-panel">
          <ErrorBox message={error}/>
          <div className="button-row"><Button type="submit" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save changes'}</Button><Button variant="secondary" disabled={busy || !dirty} onClick={() => {setDraft({});setError('');announce('Unsaved changes cancelled.')}}>Cancel</Button><Button variant="quiet" disabled={busy} onClick={() => setReset(true)}>Reset to defaults</Button></div>
        </div>
      </form>
      <aside className="settings-side">
        <AppearancePreview role={role} name={data.user.name} value={prefs}/>
        <Link to="/circle" className="panel compact-item"><IconTile icon={Users}/><span><strong>Care circle</strong><span>See your agreed connections.</span></span><ArrowRight aria-hidden="true" size={18}/></Link>
        <Link to="/profile" className="panel compact-item"><IconTile icon={Heart} tone="peach"/><span><strong>{role === 'nikki' ? 'Carer profile' : 'Your demo profile'}</strong><span>{role === 'nikki' ? 'Update how and when you help.' : 'Choose the name your care circle sees.'}</span></span><ArrowRight aria-hidden="true" size={18}/></Link>
        <Link to="/safety" className="panel compact-item"><IconTile icon={ShieldCheck} tone="sky"/><span><strong>Help &amp; safety</strong><span>Manage contact and reporting.</span></span><ArrowRight aria-hidden="true" size={18}/></Link>
      </aside>
    </div>
    {reset && <Dialog title="Reset accessibility settings?" description="This restores the standard accessible layout and clears your accessibility choices." onClose={() => {if(!busy)setReset(false)}}>
      <ErrorBox message={error}/><div className="button-row"><Button disabled={busy} onClick={() => void save(true)}>Restore defaults</Button><Button variant="secondary" disabled={busy} onClick={() => setReset(false)}>Keep my settings</Button></div>
    </Dialog>}
  </>
}
