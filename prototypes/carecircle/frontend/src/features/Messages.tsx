import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChevronRight, CircleCheck, Clock3, Headphones, MessageCircle, Mic, Pause, Phone, Play, Send, ShieldCheck, Square, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ActionLink, Avatar, Button, Dialog, Empty, ErrorBox, PageHeading, Speak, formatTime } from '../components/ui'
import { getError, newId, useCare } from '../services'
import { getDeviceAccessibility } from './accessibility/presentation'

const audioTime = (duration:number) => Math.floor(duration / 60) + ':' + String(Math.floor(duration % 60)).padStart(2,'0')

export function VoicePlayer({src,duration,transcript}:{src:string;duration:number;transcript?:string}) {
  const {accessibility} = useCare()
  const ref = useRef<HTMLAudioElement>(null)
  const [error,setError] = useState('')
  const [playing,setPlaying] = useState(false)
  const [position,setPosition] = useState(0)
  const [speed,setSpeed] = useState('1')
  const [volume,setVolume] = useState('1')
  const [length,setLength] = useState(duration)
  async function play() {
    const audio = ref.current
    if (!audio) return
    if (!audio.paused) {audio.pause();return}
    document.querySelectorAll('audio').forEach(item => {if(item !== audio)item.pause()})
    setError('')
    try {await audio.play()}
    catch {setError('Playback couldn’t start. Try playing the voice message again.')}
  }
  return <div className="voice-player">
    <span className="voice-duration"><Headphones size={19} aria-hidden="true"/> Voice message · {audioTime(length)}</span>
    <audio ref={ref} preload="metadata" src={src}
      onLoadedMetadata={event => {if(Number.isFinite(event.currentTarget.duration))setLength(event.currentTarget.duration)}}
      onTimeUpdate={event => setPosition(Math.min(event.currentTarget.currentTime,length))}
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
      onError={() => setError('This recording could not be loaded. Try opening the conversation again.')}/>
    <div className="voice-controls"><Button variant="secondary" onClick={() => void play()}>{playing ? <Pause size={19} aria-hidden="true"/> : <Play size={19} aria-hidden="true"/>}{playing ? 'Pause' : 'Play voice message'}</Button>
      <label className="voice-progress"><span className="sr-only">Playback position</span><input type="range" min="0" max={length || 1} step="0.1" value={position} aria-valuetext={audioTime(position) + ' of ' + audioTime(length)} onChange={event => {const next = Number(event.target.value);setPosition(next);if(ref.current)ref.current.currentTime = next}}/><span aria-hidden="true">{audioTime(position)} / {audioTime(length)}</span></label>
    </div>
    <div className="voice-options"><label className="playback-speed">Playback speed <select value={speed} onChange={event => {setSpeed(event.target.value);if(ref.current)ref.current.playbackRate=Number(event.target.value)}}><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option></select></label>
      <label className="playback-speed">Volume <select value={volume} onChange={event => {setVolume(event.target.value);if(ref.current)ref.current.volume=Number(event.target.value)}}><option value="1">100%</option><option value="0.75">75%</option><option value="0.5">50%</option><option value="0.25">25%</option><option value="0">Mute</option></select></label>
    </div>
    {transcript ? <details className="transcript" open={accessibility.showTranscripts || undefined}><summary>Demo transcript</summary><p>{transcript}</p></details> : <small>Transcript unavailable</small>}
    <ErrorBox message={error}/>
  </div>
}

function Recorder({recipient,onClose}:{recipient:string;onClose:()=>void}) {
  const {change,announce} = useCare()
  const media = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const started = useRef(0)
  const requested = useRef(false)
  const mounted = useRef(false)
  const [status,setStatus] = useState<'idle'|'asking'|'recording'|'review'>('idle')
  const [file,setFile] = useState<{src:string;blob:Blob;duration:number;id:string}>()
  const [elapsed,setElapsed] = useState(0)
  const [consent,setConsent] = useState(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const supported = getDeviceAccessibility().recording
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (media.current?.state === 'recording') media.current.stop()
      stream.current?.getTracks().forEach(track => track.stop())
    }
  },[])
  useEffect(() => () => {if(file)URL.revokeObjectURL(file.src)},[file])
  useEffect(() => {
    if (status !== 'recording') return
    const ticker = window.setInterval(() => {
      const seconds = (Date.now() - started.current)/1000
      setElapsed(seconds)
      if (seconds >= 175 && media.current?.state === 'recording') media.current.stop()
    },200)
    return () => clearInterval(ticker)
  },[status])
  async function record() {
    if (!supported || requested.current) return
    requested.current = true
    setError('');setStatus('asking');setElapsed(0);setConsent(false)
    try {
      const input = await navigator.mediaDevices.getUserMedia({audio:true})
      if (!mounted.current) {input.getTracks().forEach(track => track.stop());return}
      stream.current = input
      const format = ['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(type => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(input,format ? {mimeType:format} : undefined)
      const chunks: Blob[] = []
      media.current = recorder
      recorder.ondataavailable = event => {if(event.data.size)chunks.push(event.data)}
      recorder.onerror = () => {input.getTracks().forEach(track => track.stop());setStatus('idle');setError('Recording stopped unexpectedly. Try again or use text.')}
      recorder.onstop = () => {
        input.getTracks().forEach(track => track.stop())
        if (!mounted.current) return
        const duration = (Date.now() - started.current)/1000
        const blob = new Blob(chunks,{type:recorder.mimeType || chunks[0]?.type})
        if (!blob.size || duration < .3) {setStatus('idle');setError('That recording was empty. Try again and give yourself a moment to speak.');return}
        setFile({src:URL.createObjectURL(blob),blob,duration,id:newId()})
        setStatus('review')
      }
      started.current = Date.now()
      recorder.start()
      setStatus('recording')
    } catch (err) {
      stream.current?.getTracks().forEach(track => track.stop())
      if (!mounted.current) return
      setStatus('idle')
      setError(err instanceof DOMException && err.name === 'NotAllowedError' ? 'Microphone access was denied. Allow it in your browser settings or send a text message.' : 'We couldn’t use your microphone. Check it’s connected or send a text message.')
    } finally {requested.current = false}
  }
  async function send() {
    if (!file || !consent || busy) return
    setBusy(true);setError('')
    const body = new FormData()
    body.set('audio',file.blob,'voice-message')
    body.set('duration',String(file.duration))
    body.set('clientId',file.id)
    body.set('consent','yes')
    try {await change('/messages/voice','POST',body);announce('Voice message sent.');onClose()}
    catch(err){setError(getError(err))}
    finally{setBusy(false)}
  }
  return <Dialog title="Record a voice message" description={'For ' + recipient + '. You can listen before you share it.'} onClose={() => {if(!busy)onClose()}}>
    <div className="stack">
      {!supported && <ErrorBox message="This browser can’t record here. Open CareCircle over HTTPS or send a text message."/>}
      {status === 'idle' && supported && <><p>Your browser may ask for microphone access.</p><Button onClick={() => void record()}><Mic size={24} aria-hidden="true"/>Start recording</Button></>}
      {status === 'asking' && <p role="status">Waiting for microphone permission…</p>}
      {status === 'recording' && <div className="recording"><p role="status"><span aria-hidden="true"/>Recording</p><time aria-label="Elapsed recording time">{audioTime(elapsed)}</time><Button onClick={() => media.current?.stop()}><Square size={20} aria-hidden="true"/>Stop recording</Button></div>}
      {status === 'review' && file && <><VoicePlayer src={file.src} duration={file.duration}/><Button variant="secondary" disabled={busy} onClick={() => {setFile(undefined);setStatus('idle');setConsent(false)}}><Trash2 size={20} aria-hidden="true"/>Delete and record again</Button><label className="check-row"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)}/>I agree to share this recording with {recipient}.</label><Button disabled={!consent || busy} onClick={() => void send()}><Send size={19} aria-hidden="true"/>{busy ? 'Sending recording…' : 'Send voice message'}</Button></>}
      <ErrorBox message={error}/>
    </div>
  </Dialog>
}

export function MessagesPage() {
  const {role,data,accessibility,change,announce} = useCare()
  const [text,setText] = useState('')
  const [id,setId] = useState(newId)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [recorder,setRecorder] = useState(false)
  const [call,setCall] = useState(false)
  const conversation = data.conversation
  const person = conversation.participant
  const unread = conversation.messages.some(item => !item.read && item.sender !== role)
  useEffect(() => {
    if (unread) void change('/messages/read','PATCH').catch(() => undefined)
  },[change,unread])
  async function send(event:FormEvent) {
    event.preventDefault()
    if (busy || !text.trim()) return
    setBusy(true);setError('')
    try {await change('/messages/text','POST',{text,clientId:id});setText('');setId(newId());announce('Message sent.')}
    catch(err){setError('Message wasn’t sent. ' + getError(err))}
    finally{setBusy(false)}
  }
  const recordButton = <Button variant={accessibility.voiceFirst ? 'primary' : 'secondary'} onClick={() => setRecorder(true)}><Mic size={accessibility.voiceFirst ? 27 : 21} aria-hidden="true"/>Record a voice message</Button>
  return <><PageHeading title="Messages" detail={accessibility.guided ? 'Choose a voice message or write a message. You can review it before you send.' : 'Stay in touch with people in your care circle.'}/>
    <div className="conversation-layout">
      <aside className="panel conversation-list" aria-label="Conversations"><h2>Conversations</h2><div className="conversation-selected"><Avatar user={person}/><span><strong>{person.name}</strong><small>Your neighbour</small></span><ChevronRight size={19} aria-hidden="true"/></div></aside>
      <section className="panel conversation" aria-labelledby="conversation-title">
        <header><div className="person-inline"><Avatar user={person}/><div><h2 id="conversation-title">{person.name}</h2><span className="muted">Your neighbour</span></div></div><Button variant="secondary" disabled={conversation.blocked} onClick={() => setCall(true)}><Phone size={19} aria-hidden="true"/>Arrange a call</Button></header>
        <div className="conversation-history" tabIndex={0} role="log" aria-label="Message history">
          {!conversation.messages.length && <Empty title="No messages yet" detail="Send a friendly hello when you’re ready." icon={MessageCircle}/>}
          {conversation.messages.map(message => <article className={'message-bubble ' + (message.sender === role ? 'sent' : 'received')} key={message.id}>
            <div className="message-byline"><strong>{message.sender === role ? 'You' : person.name}</strong><time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time></div>
            {message.text && <p>{message.text}</p>}
            {message.voice && <VoicePlayer src={'/api/voice/' + message.id + '?as=' + role} duration={message.voice.duration} transcript={message.voice.transcript}/>}
            {message.sender !== role && message.text && <Speak text={message.text}/>}
            {message.sender === role && <small className="delivery"><CircleCheck aria-hidden="true" size={15}/>Sent</small>}
          </article>)}
        </div>
        {conversation.blocked ? <div className="composer"><ErrorBox message="Messaging is paused for this connection."/><ActionLink to="/safety" variant="secondary">Manage connection</ActionLink></div> : <form className={'composer' + (accessibility.voiceFirst ? ' voice-first' : '')} onSubmit={send}>
          {accessibility.voiceFirst && <>{recordButton}<p className="muted">You can also write a message or use a quick reply.</p></>}
          <label className="field">Message to {person.name}<textarea rows={2} maxLength={2000} value={text} onChange={event => {setText(event.target.value);if(error)setId(newId())}} placeholder="Write a message…" disabled={busy}/></label>
          {accessibility.voiceFirst && !text.trim() && <div className="button-row" role="group" aria-label="Quick replies">{['Thank you!','Can we talk later?'].map(reply => <Button variant="quiet" key={reply} disabled={busy} onClick={() => {setText(reply);setId(newId())}}>{reply}</Button>)}</div>}
          <ErrorBox message={error}/>
          <div className="button-row">{!accessibility.voiceFirst && recordButton}<Button variant={accessibility.voiceFirst ? 'secondary' : 'primary'} type="submit" disabled={!text.trim() || busy}><Send size={19} aria-hidden="true"/>{busy ? 'Sending…' : 'Send message'}</Button></div>
        </form>}
        <Link to="/safety" className="conversation-safety"><ShieldCheck size={17} aria-hidden="true"/>Safety and connection controls</Link>
      </section>
    </div>
    {recorder && <Recorder recipient={person.name} onClose={() => setRecorder(false)}/>}
    {call && <Dialog title={'Arrange a call with ' + person.name} description="Use a message to agree on a time and how to talk. Calls are a demo feature in CareCircle." onClose={() => setCall(false)}><div className="button-row"><Button onClick={() => {setCall(false);setText('When would be a good time for us to talk?')}}><Clock3 size={19} aria-hidden="true"/>Draft a message</Button><Button variant="secondary" onClick={() => setCall(false)}>Close</Button></div></Dialog>}
  </>
}
