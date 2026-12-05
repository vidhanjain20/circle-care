import { useState, type FormEvent } from 'react'
import { ArrowRight, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, ErrorBox, IconTile, PageHeading } from '../components/ui'
import { getError, useCare } from '../services'

export function ElderProfilePage() {
  const {data,change,announce} = useCare()
  const navigate = useNavigate()
  const [name,setName] = useState(data.user.name)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const pending = data.accessibility.status === 'pending'

  async function save(event:FormEvent) {
    event.preventDefault()
    if (busy || !name.trim()) return
    setBusy(true)
    setError('')
    try {
      await change('/elder-profile','PUT',{name})
      announce('Your demo profile was saved.')
      navigate(pending ? '/accessibility' : '/settings')
    } catch (err) {
      setError(getError(err))
    } finally {
      setBusy(false)
    }
  }

  return <div className="adaptive-flow">
    <PageHeading title="Your demo profile" detail="Choose a fictional display name for this demo. Your care circle can see it."/>
    <form className="panel form-panel" onSubmit={save}>
      <div className="section-icon"><IconTile icon={UserRound}/><h2>About you</h2></div>
      <label className="field">Display name<input required maxLength={48} value={name} onChange={event => setName(event.target.value)} disabled={busy}/></label>
      <ErrorBox message={error}/>
      <div className="button-row">
        <Button type="submit" disabled={busy || !name.trim()}>{pending ? 'Save profile and continue' : 'Save profile'}<ArrowRight aria-hidden="true" size={19}/></Button>
        <Link className="button button-secondary" to={pending ? '/' : '/settings'}>Cancel</Link>
      </div>
    </form>
  </div>
}
