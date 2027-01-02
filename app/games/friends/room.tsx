'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { guestOptionLabel } from '@/lib/ui-label'
import { guestAuthMessage } from '@/lib/guest-auth'
import { createBrowserSupabase } from '@/lib/supabase/browser'

type Question = { id: number; text: string; options: { id: number; text: string }[] }
type Result = { score: number; total: number; answers: { question: string; selected: number | null; correct: number; options: Question['options']; explanation: string }[] }
type Room = { id: string; host: boolean; started: boolean; startsAt?: string; filters: Record<string, unknown>; members: { id: string; name: string; me: boolean; host: boolean; muted: boolean; finished: boolean }[]; round: { questions: Question[]; result: Result | null; board: { name: string; score: number; total: number; me: boolean }[] } | null; rematchCode?: string }
type Message = { id: number; name: string; body: string; me: boolean; kind: string }
const reactions = ['👏','🔥','🏏','😂','😮','💪','Good luck!','Great shot!','Well played!']
const names = ['Aarav','Vivaan','Ananya','Diya','Kabir','Riya','Arjun','Meera','Aditya','Kavya','Ishaan','Saanvi']
const panel = 'space-y-5 rounded-2xl border border-navy-700 bg-navy-900 p-4 sm:p-6'
const primary = 'rounded-xl bg-orange-500 px-4 py-3 font-bold text-white disabled:opacity-50'
const secondary = 'rounded-xl border border-navy-700 px-3 py-2 font-semibold hover:border-blue-400 disabled:opacity-50'
const field = 'w-full rounded-xl border border-navy-700 bg-navy-950 p-3 text-ink-100'
export default function FriendRoom() {
  const [websiteClient] = useState(createBrowserSupabase)
  const [client,setClient] = useState(websiteClient)
  const [ready,setReady] = useState(false)
  const [room, setRoom] = useState<Room | null>(null)
  const [code, setCode] = useState('')
  const [nickname, setNickname] = useState('')
  const [guest, setGuest] = useState(true)
  const [game, setGame] = useState('quiz')
  const [pack, setPack] = useState('')
  const [country, setCountry] = useState('')
  const [era, setEra] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [count, setCount] = useState(10)
  const [subjects,setSubjects] = useState<{id:number;name:string}[]>([])
  const [subject,setSubject] = useState('')
  const [guessFilters,setGuessFilters] = useState<{countries:string[];eras:string[]}>({countries:[],eras:[]})
  const [picks,setPicks] = useState<number[]>([])
  const [selected,setSelected] = useState<number|null>(null)
  const [messages,setMessages] = useState<Message[]>([])
  const [open,setOpen] = useState(false)
  const [lastRead,setLastRead] = useState(0)
  const [body,setBody] = useState('')
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [copied,setCopied] = useState('')
  const lock=useRef(false)
  const rpc=useCallback(async <T,>(functionName:string,args:Record<string,unknown>={}):Promise<T>=>{
    const {data,error}=await client.rpc(functionName,args)
    if(error) throw Error(error.message)
    return data as T
  },[client])
  useEffect(()=>{
    setCode((new URLSearchParams(window.location.search).get('code')||'').toUpperCase().slice(0,6))
    const saved=localStorage.getItem('cricketiq-guest-name')||names[Math.floor(Math.random()*names.length)]+' '+(100+Math.floor(Math.random()*900))
    setNickname(saved);localStorage.setItem('cricketiq-guest-name',saved)
    // Room guests must not turn the main website's cookie session into a registered account.
    void websiteClient.auth.getSession().then(({data})=>{
      const isGuest=!data.session||!!data.session.user.is_anonymous
      setGuest(isGuest)
      if(isGuest)setClient(createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{auth:{storageKey:'cricketiq-friend-guest',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}}))
      setReady(true)
    }).catch(()=>setError('Unable to initialise the room session.'))
  },[websiteClient])
  useEffect(()=>{
    if(!ready)return
    void client.from('quiz_categories').select('id,name').eq('type','subject').eq('is_active',true).order('name').then(({data})=>setSubjects(data||[]))
    void rpc<typeof guessFilters>('mobile_guess_filters').then(setGuessFilters).catch(()=>{})
  },[client,rpc,ready])
  async function run(task:()=>Promise<void>) {
    if(lock.current)return
    lock.current=true;setBusy(true);setError('')
    try{await task()}catch(e){setError(e instanceof Error?e.message:'Unable to connect. Try again.')}finally{lock.current=false;setBusy(false)}
  }
  async function ensureGuest(){
    const {data,error}=await client.auth.getSession()
    if(error) throw Error(guestAuthMessage(error))
    let session=data.session
    if(!session){
      const result=await client.auth.signInAnonymously({options:{data:{display_name:nickname.trim()}}})
      if(result.error) throw Error(guestAuthMessage(result.error))
      session=result.data.session
    }
    if(!session) throw Error('Unable to start a guest session. Please try again.')
    if(session.user.is_anonymous){await rpc('friend_set_guest_name',{p_name:nickname.trim()});localStorage.setItem('cricketiq-guest-name',nickname.trim())}
  }
  function join(value?:string){
    void run(async()=>{
      if(guest&&nickname.trim().length<2)throw Error('Enter a nickname with at least two characters.')
      await ensureGuest()
      const id=value||await rpc<string>('friend_lobby_create',{p_filters:{game,pack,country,era,difficulty,count,subject,time:0}})
      const next=await rpc<Room>('friend_lobby_join',{p_code:id})
      setRoom(next);setCode(id);setCopied('');setMessages([]);setLastRead(0);setSelected(null)
      try{const saved=JSON.parse(localStorage.getItem('cricketiq-friend-'+id)||'[]');setPicks(Array.isArray(saved)?saved:[])}catch{setPicks([])}
    })
  }
  useEffect(()=>{
    if(!room?.id)return
    const id=room.id;let active=true
    const refresh=async()=>{
      try{const next=await rpc<Room>('friend_lobby_state',{p_code:id});if(active)setRoom(next)
        const chat=await rpc<Message[]>('friend_chat_list',{p_code:id});if(active)setMessages(chat)
      }catch(e){if(active&&e instanceof Error&&/unavailable|removed/.test(e.message)){setRoom(null);setError(e.message)}}
    }
    void refresh();const timer=setInterval(refresh,2000)
    return()=>{active=false;clearInterval(timer)}
  },[room?.id,rpc])
  useEffect(()=>{if(open&&messages.length)setLastRead(messages[messages.length-1].id)},[open,messages])
  async function next(){
    if(!room?.round||selected===null)return
    const answers=[...picks,selected]
    if(answers.length>=room.round.questions.length){await rpc<Result>('mobile_friend_short_finish',{p_code:room.id,p_answers:answers});setRoom(await rpc<Room>('friend_lobby_state',{p_code:room.id}));localStorage.removeItem('cricketiq-friend-'+room.id)}
    else{setPicks(answers);localStorage.setItem('cricketiq-friend-'+room.id,JSON.stringify(answers));setSelected(null)}
  }
  const send=(text:string,kind:string)=>void run(async()=>{if(!room)return;await rpc('friend_chat_send',{p_code:room.id,p_body:text,p_kind:kind});if(kind==='text')setBody('');setMessages(await rpc<Message[]>('friend_chat_list',{p_code:room.id}))})
  const q=room?.round?.questions[picks.length]
  const result=room?.round?.result
  const me=room?.members.find(m=>m.me)
  const unread=messages.filter(m=>!m.me&&m.id>lastRead).length
  const select=(label:string,value:string,onChange:(v:string)=>void,options:{id:string;name:string}[])=><label className="block space-y-1"><span className="text-sm font-medium">{label}</span><select className={field} value={value} onChange={e=>onChange(e.target.value)}><option value="">Any / Random</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
  const choices=(list:string[])=>list.map(id=>({id,name: guestOptionLabel(id)}))
  return <div className="space-y-4">
    {error&&<p role="alert" className="rounded-xl border border-red-400 p-3 text-red-400">{error}</p>}
    {!room?<><section className={panel}>
      {guest&&<label className="block space-y-1"><span className="font-bold">Guest Nickname</span><input className={field} value={nickname} maxLength={30} onChange={e=>setNickname(e.target.value)}/><span className="text-sm text-ink-400">No account registration required for private matches.</span></label>}
      <h2 className="text-xl font-bold">Create a Challenge</h2>
      <label className="block">Game<select className={field} value={game} onChange={e=>{setGame(e.target.value);setCountry('');setEra('');setDifficulty('');setPack('');setSubject('')}}><option value="quiz">Cricket Quiz</option><option value="guess">Guess the Player</option></select></label>
      {game==='quiz'&&<>{select('Collection',pack,setPack,choices(['ipl','world-cup','women','eras','matches','records','laws','grounds']))}{select('Category',subject,setSubject,subjects.map(s=>({id:String(s.id),name:s.name})))}</>}
      {select('Country',country,setCountry,game==='guess'?choices(guessFilters.countries):[{id:'IN',name:'India'},{id:'AU',name:'Australia'},{id:'EN',name:'England'},{id:'PK',name:'Pakistan'},{id:'NZ',name:'New Zealand'},{id:'ZA',name:'South Africa'},{id:'WI',name:'West Indies'},{id:'LK',name:'Sri Lanka'},{id:'BD',name:'Bangladesh'},{id:'AF',name:'Afghanistan'}])}
      {select('Era',era,setEra,choices(game==='guess'?guessFilters.eras:['1970s','1980s','1990s','2000s','2010s','2020s']))}
      {select('Difficulty',difficulty,setDifficulty,choices(game==='guess'?['Easy','Medium','Hard']:['beginner','intermediate','advanced','expert','legend']))}
      <label className="block">Questions<select className={field} value={count} onChange={e=>setCount(Number(e.target.value))}>{[5,10,15,20].map(n=><option key={n}>{n}</option>)}</select></label>
      <button className={primary} disabled={busy||!ready} onClick={()=>join()}>Create Lobby</button>
      </section><section className={panel + " friendly-join"}><h2 className="text-xl font-bold">Join a Challenge</h2><input aria-label="Room Code" className={field} value={code} maxLength={6} placeholder="6-character code" onChange={e=>setCode(e.target.value.toUpperCase())}/><button className={primary} disabled={busy||!ready||code.length!==6} onClick={()=>join(code)}>Join Lobby</button></section></>:<>
      <section className={panel + " friendly-lobby"}>
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-ink-400">Room Code</p><p className="select-all text-4xl font-black tracking-widest text-orange-400">{room.id}</p></div><button className={secondary} onClick={()=>void run(async()=>{await navigator.clipboard.writeText(room.id);setCopied(room.id)})}>{copied===room.id?'Code Copied':'Copy Code'}</button><button className={secondary} onClick={()=>void run(async()=>{await navigator.clipboard.writeText(location.origin+'/games/friends?code='+room.id)})}>Copy Invite Link</button></div>
        <p>{room.members.length}/12 players · {room.started?(room.round?'In progress':'Starting shortly…'):'Waiting for the host'}</p>
        {room.members.map(m=><div key={m.id} className="flex flex-wrap items-center gap-2"><span className="flex-1">{m.name}{m.host?' · Host':''}{m.me?' · You':''}{m.finished?' · Finished':''}</span>{room.host&&!m.me&&<><button className={secondary} onClick={()=>void run(()=>rpc('friend_lobby_moderate',{p_code:room.id,p_user:m.id,p_action:m.muted?'unmute':'mute'}))}>{m.muted?'Unmute':'Mute'}</button><button className={secondary} onClick={()=>void run(()=>rpc('friend_lobby_moderate',{p_code:room.id,p_user:m.id,p_action:'remove'}))}>Remove</button></>}</div>)}
        {!room.started&&room.host&&<button disabled={busy||room.members.length<2} className={primary} onClick={()=>void run(()=>rpc('friend_lobby_start',{p_code:room.id}))}>Start Challenge</button>}
        <button className={secondary} onClick={()=>void run(async()=>{await rpc('friend_lobby_leave',{p_code:room.id});setRoom(null);setPicks([]);setMessages([])})}>Leave Room</button>
      </section>
      {q&&!result&&<section className={panel}><p className="text-sm text-ink-400">Question {picks.length+1} / {room.round?.questions.length}</p><div className="h-2 overflow-hidden rounded-full bg-navy-700"><div className="h-full bg-orange-500 transition-all" style={{width:100*picks.length/(room.round?.questions.length||1)+'%'}}/></div><h2 className="text-xl font-bold">{q.text}</h2>{q.options.map(o=><button key={o.id} aria-pressed={selected===o.id} className={secondary+' block w-full text-left '+(selected===o.id?'border-orange-500 bg-orange-500/10':'')} onClick={()=>setSelected(o.id)}>{o.text}</button>)}<button className={primary} disabled={selected===null||busy} onClick={()=>void run(next)}>{picks.length+1===room.round?.questions.length?'Submit':'Next Question'}</button></section>}
      {result&&<section className={panel + " game-result"}><h2 className="text-3xl font-black">{result.score}/{result.total} · Innings Complete</h2><h3 className="font-bold">Standings</h3>{room.round?.board.map((r,i)=><div key={i} className="flex justify-between"><span>{i+1}. {r.name}{r.me?' (you)':''}</span><b>{r.score}/{r.total}</b></div>)}{room.host&&<button className={primary} onClick={()=>void run(async()=>{const id=await rpc<string>('friend_lobby_rematch',{p_code:room.id});setRoom(await rpc<Room>('friend_lobby_join',{p_code:id}));setPicks([]);setSelected(null);setMessages([])})}>Offer Rematch</button>}{room.rematchCode&&<button className={primary} onClick={()=>join(room.rematchCode)}>Join Rematch</button>}{result.answers.map((a,i)=><details key={i}><summary>{a.selected===a.correct?'✓':'✕'} {a.question}</summary><p className="text-green-500">{a.options.find(o=>o.id===a.correct)?.text}</p><p>{a.explanation}</p></details>)}</section>}
      <section className={panel}><button className="flex w-full justify-between text-left text-lg font-bold" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>Room Chat {unread&&!open?'· '+unread+' new':''}<span>{open?'−':'+'}</span></button>
      {open&&<><div className="max-h-64 space-y-2 overflow-y-auto" aria-live="polite">{messages.map(m=><div key={m.id} className={'rounded-lg bg-navy-800 p-2 '+(m.me?'text-right':'')}><p className="text-xs font-bold text-blue-400">{m.me?'You':m.name}</p><p className="break-words">{m.body}</p>{!m.me&&<button className="text-xs text-ink-400" onClick={()=>void run(async()=>{await rpc('friend_chat_report',{p_code:room.id,p_message:m.id});setError('Message reported.')})}>Report</button>}</div>)}</div><div className="flex flex-wrap gap-2">{reactions.map(r=><button disabled={busy||me?.muted} className={secondary} key={r} onClick={()=>send(r,'reaction')}>{r}</button>)}</div>{me?.muted?<p>The host has muted your chat.</p>:<form className="flex gap-2" onSubmit={e=>{e.preventDefault();send(body,'text')}}><input aria-label="Chat Message" className={field} value={body} maxLength={250} onChange={e=>setBody(e.target.value)} placeholder="Message your friends"/><button className={primary} disabled={busy||!body.trim()}>Send</button></form>}</>}
      </section>
    </>}
  </div>
}
