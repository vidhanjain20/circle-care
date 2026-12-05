import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Bell, ChevronDown, CircleHelp, ClipboardList, House, MessageCircle, RefreshCw, Settings, Users, PanelTop, Check, HeartHandshake, SlidersHorizontal } from 'lucide-react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import type { Role } from '../../../shared/domain'
import { Avatar, Brand, Button, Dialog, ErrorBox } from './ui'
import { getError, useCare } from '../services'

export function Layout({children,onRole}:{children:ReactNode;onRole:(role:Role)=>void}) {
  const {role,data,accessibility,change,announce} = useCare()
  const location = useLocation()
  const main = useRef<HTMLElement>(null)
  const locationKey = useRef(location.key)
  const [choice,setChoice] = useState(false)
  const choiceRef = useRef<HTMLDetailsElement>(null)
  const [reset,setReset] = useState(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const receiving = role === 'gerald'
  const unread = data.notifications.filter(item => !item.read).length
  const messages = data.conversation.messages.filter(item => item.sender !== role && !item.read).length
  const primary = [
    {to:'/',title:receiving ? 'Home' : 'Dashboard',icon:receiving ? House : PanelTop},
    {to:'/messages',title:'Messages',icon:MessageCircle},
    {to:'/requests',title:receiving ? 'My requests' : 'Requests',icon:ClipboardList},
  ]
  const secondary = [
    {to:'/circle',title:'Care circle',icon:Users},
    ...receiving ? [] : [{to:'/profile',title:'Carer profile',icon:HeartHandshake}],
    {to:'/settings',title:'Settings',icon:Settings},
  ]
  useLayoutEffect(() => {
    if (locationKey.current === location.key) return
    locationKey.current = location.key
    if (location.hash) {
      const element = document.getElementById(location.hash.slice(1))
      if (element) {element.scrollIntoView(); element.focus(); return}
    }
    window.scrollTo(0,0)
    main.current?.focus()
  },[location.key,location.hash])
  const navItem = ({to,title,icon:Icon}:typeof primary[number],mobile=false) => <NavLink key={to} to={to} end={to === '/'} className={mobile ? 'bottom-link' : 'side-link'}><Icon aria-hidden="true" size={22}/><span>{title}</span>{(!mobile || accessibility.visualAlerts) && to === '/messages' && messages > 0 && <span className="mini-count" aria-label={messages + ' unread'}>{messages}</span>}</NavLink>
  return <div className={'app-shell ' + (receiving ? 'receiving' : 'providing')}>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <aside className="sidebar">
      <Brand/>
      <nav aria-label="Main navigation" className="side-nav">
        <div className="nav-label">Menu</div>
        {primary.map(item => navItem(item))}
        <div className="nav-divider"/>
        {secondary.map(item => navItem(item))}
      </nav>
      <div className="side-bottom">
        <Link to="/safety" className="side-link"><CircleHelp size={22} aria-hidden="true"/>Help &amp; safety</Link>
        <div className="sidebar-profile"><Avatar user={data.user}/><span><strong>{data.user.name}</strong><small>{receiving ? 'Receiving support' : 'Providing support'}</small></span></div>
      </div>
    </aside>
    <div className="workspace">
      <header className="toolbar">
        <div className="mobile-brand"><Brand/></div>
        <span className="toolbar-caption">{receiving ? 'Your care space' : 'Carer workspace'}</span>
        <div className="toolbar-actions">
          <details ref={choiceRef} className="role-picker" open={choice} onToggle={event => setChoice(event.currentTarget.open)} onKeyDown={event => {if(event.key === 'Escape' && choice){setChoice(false);choiceRef.current?.querySelector('summary')?.focus()}}}>
            <summary><span className="live-dot"/><span className="demo-word">Demo<span className="demo-colon">: </span></span><strong>{data.user.name}</strong><ChevronDown aria-hidden="true" size={16}/></summary>
            <div className="role-popover"><p className="nav-label">Switch demo role</p>
              {(['gerald','nikki'] as const).map(option => <button type="button" key={option} onClick={() => {setChoice(false);onRole(option)}}><span><strong>{option === 'gerald' ? 'Gerald' : 'Nikki'}</strong><small>{option === 'gerald' ? 'Receiving support' : 'Providing support'}</small></span>{role === option && <Check aria-hidden="true" size={18}/>}</button>)}
              {receiving && <Link className="role-menu-link" to="/demo/accessibility" onClick={() => setChoice(false)}><SlidersHorizontal aria-hidden="true" size={19}/>Demo accessibility profiles</Link>}
              <button type="button" className="reset-option" onClick={() => {setChoice(false);setError('');setReset(true)}}><RefreshCw aria-hidden="true" size={17}/>Reset demo</button>
            </div>
          </details>
          <Link to="/notifications" aria-label={'Notifications' + (unread ? ', ' + unread + ' unread' : '')} className="bell-button"><Bell aria-hidden="true" size={23}/>{unread > 0 && accessibility.visualAlerts && <span className="bell-dot"/>}</Link>
        </div>
      </header>
      <main ref={main} id="main-content" tabIndex={-1} className="main-content">{children}</main>
      <footer className="app-footer"><span>CareCircle · Community care</span><Link to="/safety">Help &amp; safety</Link></footer>
    </div>
    <nav className="bottom-nav" aria-label="Mobile navigation">{primary.map(item => navItem(item,true))}{navItem({to:'/settings',title:'Settings',icon:Settings},true)}</nav>
    {reset && <Dialog title="Reset the demo?" description="This restores the original fictional requests, messages and preferences for both roles." onClose={() => {if(!busy)setReset(false)}}><ErrorBox message={error}/><div className="button-row"><Button variant="secondary" disabled={busy} onClick={() => setReset(false)}>Keep demo data</Button><Button variant="danger" disabled={busy} onClick={async () => {setBusy(true);try {await change('/reset','POST');setReset(false);onRole('gerald');announce('Demo data restored.')}catch(err){setError(getError(err))}finally{setBusy(false)}}}>{busy ? 'Resetting…' : 'Reset demo'}</Button></div></Dialog>}
  </div>
}
