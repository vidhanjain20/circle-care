import { useState } from 'react'
import { CircleCheck, HandHeart, MessageCircle, Type } from 'lucide-react'
import type { AccessibilitySettings } from '../../../../shared/accessibility'
import type { Role } from '../../../../shared/domain'
import { Button, IconTile, Speak, Switch } from '../../components/ui'
import { accessibilityAttributes } from './presentation'

export function AppearanceControls({value,onChange,disabled}:{value:AccessibilitySettings;onChange:(patch:Partial<AccessibilitySettings>)=>void;disabled?:boolean}) {
  return <div className="stack">
    <label className="field">Text size<select disabled={disabled} value={value.text} onChange={event => onChange({text:event.target.value as AccessibilitySettings['text']})}>
      <option value="standard">Standard text</option><option value="large">Large text</option><option value="extra">Extra-large text</option>
    </select></label>
    <label className="field">Button size<select disabled={disabled} value={value.buttons} onChange={event => onChange({buttons:event.target.value as AccessibilitySettings['buttons']})}>
      <option value="standard">Standard buttons</option><option value="large">Larger buttons</option>
    </select></label>
    <label className="field">Space between controls<select disabled={disabled} value={value.spacing} onChange={event => onChange({spacing:event.target.value as AccessibilitySettings['spacing']})}>
      <option value="standard">Standard spacing</option><option value="roomy">More space</option>
    </select></label>
    <Switch disabled={disabled} checked={value.contrast} label="High contrast" detail="Make boundaries and text easier to see." onChange={() => onChange({contrast:!value.contrast})}/>
  </div>
}

export function AppearancePreview({role,name,value}:{role:Role;name:string;value:AccessibilitySettings}) {
  const [tried,setTried] = useState(false)
  return <section className="adaptive-preview panel" {...accessibilityAttributes(role,value)} aria-label="Live appearance preview">
    <div className="section-icon"><IconTile icon={Type}/><h2>Live preview</h2></div>
    <div className="preview-home">
      <h3>Hello, {name}!</h3><p>{value.guided ? 'Choose the help button to see how it feels.' : 'We’re here for you.'}</p>
      <Button onClick={() => setTried(true)}><HandHeart aria-hidden="true"/>{role === 'gerald' ? 'Try the help button' : 'Try the request button'}</Button>
      <div className="preview-result" role="status">{tried && <><CircleCheck size={19} aria-hidden="true"/> You tried the button. Your requests stay as they are.</>}</div>
      {!value.simple && <span className="preview-secondary"><MessageCircle aria-hidden="true" size={21}/>{value.voiceFirst ? 'Record a voice message' : 'My messages'}</span>}
    </div>
    <Speak enabled={value.readAloud} prominent={value.prominentReadAloud} text={'Hello, ' + name + '. Choose the help button when you would like someone to help.'} label="Listen to a sample instruction"/>
  </section>
}
