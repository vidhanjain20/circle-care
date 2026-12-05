import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { AlertCircle, ArrowRight, CircleCheck, Heart, Headphones, X, Inbox, LoaderCircle, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { statusLabels, type RequestStatus, type User } from '../../../shared/domain'
import { useCare } from '../services'

export function Brand() {
  return <Link to="/" className="brand" aria-label="CareCircle home"><span className="brand-mark"><Heart size={23} strokeWidth={2.6}/></span><span>Care<span>Circle</span></span></Link>
}

export function Button({variant='primary',className='',...props}:ButtonHTMLAttributes<HTMLButtonElement> & {variant?:'primary'|'secondary'|'quiet'|'danger'}) {
  return <button type="button" {...props} className={`button button-${variant} ${className}`}/>
}
export function ActionLink({to,children,variant='primary',className=''}:{to:string;children:ReactNode;variant?:'primary'|'secondary'|'quiet';className?:string}) {
  return <Link to={to} className={`button button-${variant} ${className}`}>{children}</Link>
}
export function IconTile({icon:Icon,tone='mint'}:{icon:LucideIcon;tone?:string}) {
  return <span className={`icon-tile tone-${tone}`}><Icon aria-hidden="true" size={25} strokeWidth={1.9}/></span>
}
export function ActionCard({to,title,detail,icon,tone}:{to:string;title:string;detail:string;icon:LucideIcon;tone:string}) {
  return <Link to={to} className={`action-card action-${tone}`}><IconTile icon={icon} tone={tone}/><span className="action-content"><strong>{title}</strong><span>{detail}</span></span><ArrowRight aria-hidden="true" className="card-arrow" size={20}/></Link>
}
export function Avatar({user,size='normal'}:{user?:User;size?:'normal'|'small'|'large'}) {
  return <span className={`avatar avatar-${size} tone-${user?.tone || 'mint'}`} aria-hidden="true">{user?.initials || '?'}</span>
}
export function Status({status}:{status:RequestStatus}) {
  return <span className={`status status-${status}`}>{status === 'arranged' || status === 'completed' ? <CircleCheck size={15} aria-hidden="true"/> : <span aria-hidden="true" className="status-dot"/>}{statusLabels[status]}</span>
}
export function PageHeading({title,detail,action}:{title:string;detail?:string;action?:ReactNode}) {
  return <div className="page-heading"><div><h1>{title}</h1>{detail && <p>{detail}</p>}</div>{action}</div>
}
export function Empty({title,detail,action,icon=Inbox}:{title:string;detail:string;action?:ReactNode;icon?:LucideIcon}) {
  return <div className="empty-state"><IconTile icon={icon}/><h3>{title}</h3><p>{detail}</p>{action}</div>
}
export function ErrorBox({message}:{message:string}) {
  return message ? <div className="error-box" role="alert"><AlertCircle aria-hidden="true" size={22}/>{message}</div> : null
}
export function Loading() {return <div className="empty-state" role="status"><LoaderCircle size={29} className="spinner" aria-hidden="true"/>Loading CareCircle…</div>}
export function Dialog({title,description,onClose,children}:{title:string;description?:string;onClose:()=>void;children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  const label = useId()
  const desc = useId()
  useEffect(() => {
    const dialog = ref.current
    const previous = document.activeElement as HTMLElement | null
    dialog?.showModal()
    return () => {dialog?.close(); previous?.focus()}
  },[])
  return <dialog ref={ref} aria-labelledby={label} aria-describedby={description ? desc : undefined} onCancel={event => {event.preventDefault();onClose()}}>
    <div className="dialog-inner"><header><h2 id={label}>{title}</h2><button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><X aria-hidden="true"/></button></header>
    {description && <p id={desc}>{description}</p>}{children}</div>
  </dialog>
}
export function Switch({checked,onChange,label,detail,disabled}:{checked:boolean;onChange:()=>void;label:string;detail?:string;disabled?:boolean}) {
  const id = useId()
  return <div className="switch-row"><div><span id={id} className="switch-label">{label}</span>{detail && <p>{detail}</p>}</div><button type="button" className="switch" role="switch" aria-labelledby={id} aria-checked={checked} onClick={onChange} disabled={disabled}><span aria-hidden="true"/></button></div>
}
export function Speak({text,label='Read aloud',enabled,prominent}:{text:string;label?:string;enabled?:boolean;prominent?:boolean}) {
  const {accessibility,device} = useCare()
  const [speaking,setSpeaking] = useState(false)
  const active = useRef<SpeechSynthesisUtterance | null>(null)
  useEffect(() => () => {if (active.current) window.speechSynthesis.cancel()},[])
  if (!(enabled ?? accessibility.readAloud) || !device.speech) return null
  return <Button variant={(prominent ?? accessibility.prominentReadAloud) ? 'secondary' : 'quiet'} onClick={() => {
    if (speaking) {window.speechSynthesis.cancel(); active.current = null; setSpeaking(false);return}
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-GB'
    const stop = () => {active.current = null; setSpeaking(false)}
    utterance.onend = stop
    utterance.onerror = stop
    active.current = utterance
    setSpeaking(true)
    window.speechSynthesis.speak(utterance)
  }}><Headphones aria-hidden="true" size={19}/>{speaking ? 'Stop reading' : label}</Button>
}
export function formatTime(date:string) {
  return new Intl.DateTimeFormat('en-GB',{hour:'numeric',minute:'2-digit',timeZone:'Europe/London'}).format(new Date(date))
}
