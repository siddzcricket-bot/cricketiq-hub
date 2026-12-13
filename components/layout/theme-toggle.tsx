'use client'
import { useSyncExternalStore } from 'react'
import { Moon, Sun } from 'lucide-react'
const subscribe = (fn:()=>void) => { window.addEventListener('cricketiq-theme',fn); return ()=>window.removeEventListener('cricketiq-theme',fn) }
export default function ThemeToggle(){
 const light=useSyncExternalStore(subscribe,()=>document.documentElement.dataset.theme==='light',()=>false)
 return <button type="button" aria-label={light?'Switch to dark mode':'Switch to light mode'} className="rounded-md border border-navy-700 p-2" onClick={()=>{const theme=light?'dark':'light';document.documentElement.dataset.theme=theme;try{localStorage.setItem('cricketiq-theme',theme)}catch{}window.dispatchEvent(new Event('cricketiq-theme'))}}>{light?<Moon size={18}/>:<Sun size={18}/>}</button>
}
