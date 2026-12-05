import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, Ear, Eye, Hand, HeartHandshake, LayoutGrid, Mic, SlidersHorizontal, Sparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { defaultAccessibility, recommendAccessibility, resolveAccessibilityPreferences, type AccessibilitySettings, type AccessibilityUpdate, type FunctionalNeed } from '../../../../shared/accessibility'
import { Button, ErrorBox, IconTile, Speak } from '../../components/ui'
import { getError, useCare } from '../../services'
import { AppearanceControls, AppearancePreview } from './PreferenceControls'

const options = [
  {id:'motor',icon:Hand,tone:'mint',title:'I sometimes find it difficult to tap small buttons.',detail:'Larger buttons with more room between them.'},
  {id:'vision',icon:Eye,tone:'sky',title:'I sometimes find it difficult to see or read text.',detail:'Larger text, stronger contrast and Read aloud.'},
  {id:'hearing',icon:Ear,tone:'lavender',title:'I sometimes find it difficult to hear.',detail:'Visible alerts and written alternatives where available.'},
  {id:'simple',icon:LayoutGrid,tone:'peach',title:'I prefer simple screens with fewer choices.',detail:'A clearer main action and shorter steps.'},
  {id:'typing',icon:Mic,tone:'mint',title:'I find typing difficult.',detail:'Voice recording stays easy to find.'},
  {id:'guidance',icon:BookOpen,tone:'sky',title:'I’m not very confident using technology.',detail:'A little guidance about what to do next.'},
  {id:'standard',icon:Check,tone:'mint',title:'I’m comfortable with the standard layout.',detail:'Keep the usual CareCircle layout.'},
] as const

export function AccessibilitySetup() {
  const {data,change,announce} = useCare()
  const navigate = useNavigate()
  const [step,setStep] = useState<'needs'|'preview'>('needs')
  const [needs,setNeeds] = useState<FunctionalNeed[]>(data.accessibility.needs)
  const [overrides,setOverrides] = useState<Partial<AccessibilitySettings>>({})
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const revisiting = data.accessibility.status === 'confirmed'
  const recommendations = recommendAccessibility(needs)
  const preview = resolveAccessibilityPreferences(needs,data.accessibility.overrides,overrides)

  useEffect(() => {heading.current?.focus()},[step])
  function toggle(need:FunctionalNeed) {
    setNeeds(previous => {
      if (previous.includes(need)) return previous.filter(item => item !== need)
      if (need === 'standard') return ['standard']
      return [...previous.filter(item => item !== 'standard'),need]
    })
  }
  async function finish(input:AccessibilityUpdate) {
    if (busy) return
    setBusy(true);setError('')
    try {
      await change('/accessibility','PUT',input)
      announce(input.action === 'skip' ? 'Your settings are unchanged.' : 'Your accessibility settings were saved.')
      navigate(revisiting ? '/settings' : '/')
    } catch (err) {setError(getError(err))}
    finally {setBusy(false)}
  }
  const suggested = [
    recommendations.buttons === 'large' && 'Larger buttons',
    recommendations.spacing === 'roomy' && 'Extra space between controls',
    recommendations.text === 'extra' && 'Extra-large text',
    recommendations.contrast && 'High contrast',
    recommendations.prominentReadAloud && 'Prominent Read aloud',
    recommendations.showTranscripts && 'Transcripts where available',
    recommendations.vibration && 'Vibration where supported',
    recommendations.simple && 'Simplified home and shorter steps',
    recommendations.guided && !recommendations.simple && 'Extra guidance',
    recommendations.voiceFirst && 'Voice-first messages',
  ].filter(Boolean)

  return <div className="adaptive-flow">
    {step === 'preview' ? <Button variant="quiet" className="back-link" disabled={busy} onClick={() => setStep('needs')}><ArrowLeft aria-hidden="true" size={19}/>Back to choices</Button> :
      <Link to={revisiting ? '/settings' : '/'} className="back-link"><ArrowLeft aria-hidden="true" size={19}/>Back</Link>}
    <div className="adaptive-header">
      <div className="adaptive-step"><span aria-hidden="true">{step === 'needs' ? '1' : '2'}</span> Step {step === 'needs' ? '1' : '2'} of 2</div>
      <h1 tabIndex={-1} ref={heading}>{step === 'needs' ? 'Let’s make the app comfortable for you' : 'Your app, your way'}</h1>
      <p>{step === 'needs' ? 'Everyone is different. Tell us what would make using the app easier for you. You can change these choices at any time.' : 'We’ve suggested a few changes to make the app easier for you to use.'}</p>
    </div>
    <ErrorBox message={error}/>
    {step === 'needs' ? <div className="adaptive-columns">
      <form className="panel form-panel" onSubmit={event => {event.preventDefault();setStep('preview')}}>
        <fieldset><legend>Choose anything that would help</legend><div className="need-options">{options.map(option => (
          <label key={option.id} className={'need-option ' + (needs.includes(option.id) ? 'selected' : '')}>
            <IconTile icon={option.icon} tone={option.tone}/>
            <span className="need-copy"><strong>{option.title}</strong><span id={'need-' + option.id}>{option.detail}</span></span>
            <input type="checkbox" aria-label={option.title} aria-describedby={'need-' + option.id} checked={needs.includes(option.id)} disabled={busy} onChange={() => toggle(option.id)}/>
          </label>
        ))}</div></fieldset>
        <div className="button-row"><Button type="submit" disabled={busy}>Continue <ArrowRight aria-hidden="true" size={20}/></Button><Button variant="quiet" disabled={busy} onClick={() => void finish({action:'skip'})}>Skip for now</Button></div>
      </form>
      <aside className="panel adaptive-aside"><IconTile icon={HeartHandshake}/><h2>Make it yours</h2><p>Choose as many options as you need. You’ll see a preview before anything is saved.</p><p>Your choices stay in your profile.</p><Speak enabled text={'Choose anything that would make CareCircle easier for you to use. ' + options.map(option => option.title).join(' ') + ' Then choose Continue or Skip for now.'} label="Listen to the choices"/></aside>
    </div> : <div className="adaptive-columns">
      <section className="panel form-panel">
        <div className="section-icon"><IconTile icon={Sparkles} tone="peach"/><h2>Suggested for you</h2></div>
        <ul className="adaptation-list">{(suggested.length ? suggested : ['Standard accessible layout']).map(label => <li key={String(label)}><Check aria-hidden="true" size={18}/>{label}</li>)}</ul>
        {Object.keys(data.accessibility.overrides).length > 0 && <p className="inline-note">Your existing manual choices take priority over these suggestions.</p>}
        <details className="adaptive-details" open><summary><SlidersHorizontal size={20} aria-hidden="true"/> Make adjustments</summary><AppearanceControls value={preview} disabled={busy} onChange={patch => setOverrides(previous => ({...previous,...patch}))}/></details>
        <div className="button-row"><Button disabled={busy} onClick={() => void finish({action:'confirm',needs,overrides})}>{busy ? 'Saving…' : 'Use these settings'}</Button>
          <Button variant="secondary" disabled={busy} onClick={() => void finish({action:'confirm',needs:['standard'],overrides:defaultAccessibility,useDefaults:true})}>Keep the standard layout</Button></div>
      </section>
      <AppearancePreview role="gerald" name={data.user.name} value={preview}/>
    </div>}
  </div>
}
