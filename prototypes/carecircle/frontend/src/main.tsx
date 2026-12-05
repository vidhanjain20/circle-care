import { StrictMode, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import '@fontsource/dm-serif-display/400.css'
import './styles/app.css'
import { defaultAccessibility, demoProfiles, recommendAccessibility, type DemoProfileId } from '../../shared/accessibility'
import type { Role, Snapshot } from '../../shared/domain'
import { Layout } from './components/Layout'
import { ActionLink, Brand, Button, Empty, ErrorBox, Loading } from './components/ui'
import { GeraldHome, NikkiHome } from './features/Home'
import { RequestsPage, RequestPage } from './features/Requests'
import { RequestFormPage } from './features/RequestForm'
import { MessagesPage } from './features/Messages'
import { SettingsPage } from './features/Settings'
import { CirclePage, NotificationsPage, SafetyPage } from './features/Community'
import { ProfilePage } from './features/Profile'
import { ElderProfilePage } from './features/ElderProfile'
import { AccessibilitySetup } from './features/accessibility/AccessibilitySetup'
import { DemoAccessibility } from './features/accessibility/DemoAccessibility'
import { accessibilityAttributes, getDeviceAccessibility } from './features/accessibility/presentation'
import { api, CareContext, getError } from './services'

function App() {
  const [role,setRole] = useState<Role>(() => localStorage.getItem('carecircle-role') === 'nikki' ? 'nikki' : 'gerald')
  const [demoProfile,setDemoProfile] = useState<DemoProfileId | null>(null)
  const [device,setDevice] = useState(getDeviceAccessibility)
  const [data,setData] = useState<Snapshot>()
  const [error,setError] = useState('')
  const [toast,setToast] = useState('')
  const revision = useRef(0)
  const selectedRole = useRef(role)
  const timer = useRef<number>(undefined)
  const navigate = useNavigate()
  const notifyIds = useRef<{role:Role;ids:Set<string>} | null>(null)
  const sound = useRef<AudioContext | undefined>(undefined)
  const demo = role === 'gerald' ? demoProfiles.find(profile => profile.id === demoProfile) : undefined
  const accessibility = demo ? recommendAccessibility(demo.needs) : data?.preferences || defaultAccessibility

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setDevice(getDeviceAccessibility())
    media.addEventListener('change',update)
    return () => media.removeEventListener('change',update)
  },[])
  useEffect(() => {
    for (const [name,value] of Object.entries(accessibilityAttributes(role,accessibility))) {
      document.documentElement.setAttribute(name,value)
    }
  },[role,accessibility])

  const refresh = useCallback(async () => {
    if (selectedRole.current !== role) return
    const current = ++revision.current
    try {
      const result = await api<Snapshot>(role,'/state')
      if (current === revision.current) {setData(result);setError('')}
    } catch (err) {
      if (current === revision.current) setError(getError(err))
    }
  },[role])
  const change = useCallback(async <T,>(path:string,method:string,body?:object) => {
    const result = await api<T>(role,path,method,body)
    await refresh()
    return result
  },[role,refresh])
  const announce = useCallback((message:string) => {
    setToast(message)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(''),5000)
  },[])
  useEffect(() => {
    const requestRevision = revision
    void refresh()
    const heartbeat = window.setInterval(() => void refresh(),4000)
    const foreground = () => {if(!document.hidden)void refresh()}
    document.addEventListener('visibilitychange',foreground)
    return () => {requestRevision.current++;clearInterval(heartbeat);document.removeEventListener('visibilitychange',foreground)}
  },[refresh])
  useEffect(() => {
    const unlock = () => {
      if (!('AudioContext' in window)) return
      sound.current ??= new AudioContext()
      void sound.current.resume().catch(() => undefined)
    }
    window.addEventListener('pointerdown',unlock,{once:true})
    window.addEventListener('keydown',unlock,{once:true})
    return () => {window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);clearTimeout(timer.current)}
  },[])
  useEffect(() => {
    if (!data || data.user.id !== role) return
    const preferences = data.preferences
    const previous = notifyIds.current
    notifyIds.current = {role,ids:new Set(data.notifications.map(item => item.id))}
    if (!previous || previous.role !== role || !preferences.notifications || !data.notifications.some(item => !previous.ids.has(item.id) && !item.read)) return
    const time = new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/London'}).format(new Date())
    const {quietStart,quietEnd} = preferences
    const quiet = quietStart < quietEnd ? time >= quietStart && time < quietEnd : quietStart > quietEnd && (time >= quietStart || time < quietEnd)
    if (quiet) return
    if (accessibility.vibration && device.vibration) navigator.vibrate(160)
    if (accessibility.sound && sound.current?.state === 'running') {
      const context = sound.current
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      gain.gain.setValueAtTime(.1,context.currentTime)
      gain.gain.exponentialRampToValueAtTime(.001,context.currentTime + .26)
      oscillator.frequency.value = 670
      oscillator.connect(gain).connect(context.destination)
      oscillator.start();oscillator.stop(context.currentTime + .27)
    }
  },[data,role,accessibility.sound,accessibility.vibration,device.vibration])
  function switchRole(next:Role) {
    if (next !== role) {selectedRole.current = next;revision.current++;setData(undefined);setToast('');setError('');setRole(next)}
    setDemoProfile(null)
    localStorage.setItem('carecircle-role',next)
    navigate('/')
  }
  return <><div className="sr-only" role="status" aria-live="polite">{toast}</div>
    {!data || data.user.id !== role ? <main className="startup"><Brand/>{error ? <><ErrorBox message={error}/><Button onClick={() => void refresh()}>Try again</Button></> : <Loading/>}</main> :
      <CareContext.Provider value={{role,data,accessibility,device,change,refresh,announce}}><Layout key={role} onRole={switchRole}>
        {demo && <div className="demo-accessibility-banner"><span><strong>Demo layout</strong> · {demo.label}</span><Button variant="quiet" onClick={() => setDemoProfile(null)}>Use saved settings</Button></div>}
        {error && <div className="connection-error"><ErrorBox message={error}/><Button variant="secondary" onClick={() => void refresh()}>Try again</Button></div>}
        <Routes>
          <Route path="/" element={role === 'gerald' ? <GeraldHome/> : <NikkiHome/>}/>
          <Route path="/request/new" element={role === 'gerald' ? <RequestFormPage/> : <Navigate to="/requests" replace/>}/>
          <Route path="/requests" element={<RequestsPage/>}/>
          <Route path="/requests/:id" element={<RequestPage/>}/>
          <Route path="/messages" element={<MessagesPage/>}/>
          <Route path="/notifications" element={<NotificationsPage/>}/>
          <Route path="/settings" element={<SettingsPage/>}/>
          <Route path="/accessibility" element={role === 'gerald' ? <AccessibilitySetup/> : <Navigate to="/settings" replace/>}/>
          <Route path="/demo/accessibility" element={role === 'gerald' ? <DemoAccessibility selected={demoProfile} onSelect={setDemoProfile}/> : <Navigate to="/settings" replace/>}/>
          <Route path="/circle" element={<CirclePage/>}/>
          <Route path="/profile" element={role === 'nikki' ? <ProfilePage/> : <ElderProfilePage/>}/>
          <Route path="/safety" element={<SafetyPage/>}/>
          <Route path="*" element={<Empty title="We couldn’t find that page" detail="You can return to your home screen." action={<ActionLink to="/">Go to home</ActionLink>}/>}/>
        </Routes>
      </Layout></CareContext.Provider>}
    {toast && <div className="toast" aria-hidden="true">{toast}<button type="button" className="toast-dismiss" tabIndex={-1} onClick={() => setToast('')}>×</button></div>}
  </>
}
createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><App/></BrowserRouter></StrictMode>)
