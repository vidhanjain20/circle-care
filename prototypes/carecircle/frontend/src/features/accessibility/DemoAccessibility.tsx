import { ArrowRight, Check, SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { demoProfiles, type DemoProfileId } from '../../../../shared/accessibility'
import { ActionLink, Button, IconTile, PageHeading } from '../../components/ui'
import { useCare } from '../../services'
import { AppearancePreview } from './PreferenceControls'

export function DemoAccessibility({selected,onSelect}:{selected:DemoProfileId | null;onSelect:(id:DemoProfileId | null)=>void}) {
  const {data,accessibility,announce} = useCare()
  return <>
    <PageHeading title="Demo accessibility profiles" detail="Try how the same app adapts using sample preferences. Your saved choices, messages and requests stay as they are."/>
    <div className="adaptive-columns">
      <section className="panel form-panel">
        <div className="section-icon"><IconTile icon={SlidersHorizontal}/><h2>Choose a demo profile</h2></div>
        <div className="demo-profile-list">{demoProfiles.map(profile => <button key={profile.id} type="button"
          className={'demo-profile-option ' + (selected === profile.id ? 'selected' : '')} aria-pressed={selected === profile.id}
          onClick={() => {onSelect(profile.id);announce(profile.label + ' demo profile applied.')}}>
          <span><strong>{profile.label}</strong><span>{profile.detail}</span></span>{selected === profile.id && <Check size={24} aria-hidden="true"/>}
        </button>)}</div>
        <div className="button-row"><ActionLink to="/">See Gerald’s home <ArrowRight aria-hidden="true" size={19}/></ActionLink>
          {selected && <Button variant="secondary" onClick={() => {onSelect(null);announce('Your saved settings are active.')}}>Return to saved settings</Button>}</div>
        <Link className="text-link" to="/settings">Open personal settings</Link>
      </section>
      <AppearancePreview role="gerald" name={data.user.name} value={accessibility}/>
    </div>
  </>
}
