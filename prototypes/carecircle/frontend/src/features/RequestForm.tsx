import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CircleCheck, HandHeart, Laptop, MessageCircle, Footprints, HeartHandshake, Sparkles } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { categories, type CareRequest, type Category, type RequestInput } from '../../../shared/domain'
import { ActionLink, Button, ErrorBox, IconTile, PageHeading, Speak } from '../components/ui'
import { getError, newId, useCare } from '../services'
const icons = {chat:MessageCircle,tech:Laptop,company:Footprints,everyday:HandHeart,other:Sparkles}
const options = Object.keys(categories) as Category[]

/** Temporary request form. The only write dependency is submit(RequestInput). */
export function RequestForm({initialCategory,submit}:{initialCategory?:Category;submit:(input:RequestInput)=>Promise<CareRequest>}) {
  const {accessibility} = useCare()
  const [picked,setPicked] = useState<Category | ''>(initialCategory || '')
  const [description,setDescription] = useState('')
  const [requestId] = useState(newId)
  const [sent,setSent] = useState<CareRequest>()
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  async function handleSubmit(event:FormEvent) {
    event.preventDefault()
    if (!picked || busy) return
    setBusy(true);setError('')
    try {setSent(await submit({category:picked,description,clientId:requestId}))}
    catch(err) {setError(getError(err))}
    finally{setBusy(false)}
  }
  if (sent) return <section className="narrow panel confirmation" aria-live="polite"><IconTile icon={CircleCheck}/><h1>Your request was received</h1><p>{sent.status === 'unresolved' ? 'We haven’t found someone yet. You can leave the request open and check back later.' : 'We’ll let you know when someone can help.'}</p><Speak text="Your request was received. We’ll let you know when there is an update."/><div className="button-row"><ActionLink to={'/requests/' + sent.id}>View my request <ArrowRight size={19} aria-hidden="true"/></ActionLink><ActionLink to="/" variant="secondary">Go to home</ActionLink></div></section>
  return <div className="narrow"><Link to="/" className="back-link"><ArrowLeft aria-hidden="true" size={19}/>Home</Link><PageHeading title={initialCategory === 'chat' ? 'Ask for a friendly chat' : 'What would help today?'} detail="Choose what you’d like a hand with. You can add a note if you want."/>
    <form className="panel form-panel" onSubmit={handleSubmit}>
      {accessibility.guided && <p className="inline-note">Choose one kind of help. Then select Send my request when you’re ready.</p>}
      {(accessibility.guided || accessibility.prominentReadAloud) && <Speak text="Choose one kind of help. You can leave the note blank. Select Send my request when you’re ready." label="Listen to the instructions"/>}
      <fieldset><legend>Choose one</legend><div className="option-grid">
        {options.map(category => <label key={category} className={'radio-card ' + (picked === category ? 'selected' : '')}><input type="radio" name="category" required checked={picked === category} onChange={() => setPicked(category)}/><IconTile icon={icons[category]}/><span>{categories[category]}</span></label>)}
      </div></fieldset>
      {accessibility.simple ? <details className="adaptive-details"><summary>Add a note (optional)</summary>
        <label className="field">Anything else? <small>Optional · Keep personal details private.</small><textarea maxLength={400} value={description} rows={3} onChange={event => setDescription(event.target.value)} placeholder="For example, I’m free this afternoon."/></label>
      </details> : <label className="field">Anything else? <small>Optional · Keep personal details private.</small><textarea maxLength={400} value={description} rows={3} onChange={event => setDescription(event.target.value)} placeholder="For example, I’m free this afternoon."/></label>}
      <ErrorBox message={error}/>
      <div className="button-row"><Button type="submit" disabled={busy}><HeartHandshake aria-hidden="true" size={22}/>{busy ? 'Sending…' : 'Send my request'}</Button><ActionLink to="/" variant="secondary">Cancel</ActionLink></div>
    </form>
  </div>
}
export function RequestFormPage() {
  const [search] = useSearchParams()
  const {change} = useCare()
  return <RequestForm initialCategory={search.get('category') === 'chat' ? 'chat' : undefined} submit={input => change('/requests','POST',input)}/>
}
