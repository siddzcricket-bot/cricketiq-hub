'use client'

import { useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { safeArticleUrl } from '@/features/articles/editorial-blocks'

const tool = 'rounded border border-navy-700 px-3 py-2 text-xs font-semibold hover:border-blue-500'

// A visual editor for an individual paragraph or simple Markdown block. Advanced
// blocks remain untouched. Only the selected block is converted back to Markdown.
function toMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/[\\*_`\[\]<>]/g, '\\$&')
  if (!(node instanceof HTMLElement)) return ''
  const children = [...node.childNodes].map(toMarkdown).join('')
  switch (node.tagName) {
    case 'B': case 'STRONG': return '**' + children + '**'
    case 'I': case 'EM': return '*' + children + '*'
    case 'H1': case 'H2': return '## ' + children + '\n\n'
    case 'H3': return '### ' + children + '\n\n'
    case 'BLOCKQUOTE': return children.trim().split('\n').map(l=>'> '+l).join('\n')+'\n\n'
    case 'P': case 'DIV': return children+'\n\n'
    case 'BR': return '\n'
    case 'OL': case 'UL': return [...node.children].map((li,i)=>(node.tagName==='OL'?(i+1)+'. ':'- ')+[...li.childNodes].map(toMarkdown).join('').trim()).join('\n')+'\n\n'
    case 'A': {
      const url=safeArticleUrl(node.getAttribute('href')??'')
      return url?'['+children+'](<'+url+'>)':children
    }
    default: return children
  }
}

export default function VisualEditor({value,onChange,close}:{value:string;onChange:(value:string)=>void;close:()=>void}) {
  const [parts,setParts]=useState(()=>value.split(/(\r?\n[ \t]*\r?\n)/))
  const [index,setIndex]=useState<number|null>(null)
  const [initial,setInitial]=useState('')
  const [url,setUrl]=useState('')
  const [error,setError]=useState('')
  const editable=useRef<HTMLDivElement>(null)
  const range=useRef<Range|null>(null)
  function remember(){const selection=window.getSelection();if(selection?.rangeCount&&editable.current?.contains(selection.anchorNode))range.current=selection.getRangeAt(0).cloneRange()}
  function command(name:string,arg?:string){editable.current?.focus();if(range.current){const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(range.current)}document.execCommand(name,false,arg);remember();persist()}
  function persist(){
    if(index===null||!editable.current)return
    const next=[...parts];next[index]=[...editable.current.childNodes].map(toMarkdown).join('').trim()
    if(next.join('').length>100000){setError('Article is too long. Shorten this block.');return}
    setParts(next);onChange(next.join(''));setError('')
  }
  function canEdit(part:string){return !/^(?: {0,3})(?:`{3,}|~{3,})/m.test(value) && !/\[\[|^\s*(?:`{3,}|~{3,}|!\[|\||---|#{4,}| {4}|<)|\n\s*[-*+]\s+.*\n\s{2,}/m.test(part)}
  return <div className="space-y-3 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Visual Paragraph Editor</h3><button type="button" className={tool} onClick={close}>Return to Markdown Editor</button></div>
    <p className="text-xs text-ink-400">Select a paragraph to edit it with formatting. Embedded content, advanced Markdown and code remain in the source editor.</p>
    {parts.map((part,i)=>i%2===1?null:index===i?<div key={i} className="space-y-2 rounded-lg border border-blue-500 p-3">
      <div className="flex flex-wrap gap-2">
        {([['Bold','bold'],['Italic','italic'],['Heading','formatBlock','h2'],['Mini title','formatBlock','h3'],['Quote','formatBlock','blockquote'],['Bullets','insertUnorderedList'],['Numbered list','insertOrderedList'],['Undo','undo'],['Redo','redo']] as const).map(([label,cmd,arg])=><button key={label} type="button" className={tool} onMouseDown={e=>e.preventDefault()} onClick={()=>command(cmd,arg)}>{label}</button>)}
      </div>
      <div className="flex flex-wrap gap-2"><input value={url} onChange={e=>setUrl(e.target.value)} placeholder="Link URL" className="min-w-0 flex-1 rounded border border-navy-700 bg-navy-950 p-2 text-sm"/><button type="button" className={tool} onClick={()=>{const safe=safeArticleUrl(url);if(!safe){setError('Enter a valid destination URL.');return}if(!range.current||range.current.collapsed){setError('Select the words to link first.');return}command('createLink',safe);setUrl('')}}>Link Selected Words</button></div>
      <div ref={editable} role="textbox" aria-label="Edit Paragraph" aria-multiline contentEditable suppressContentEditableWarning onMouseUp={remember} onKeyUp={remember} onInput={persist} onPaste={e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));persist()}} className="cricket-visual-editor min-h-24 rounded border border-navy-700 p-3 outline-none focus:border-blue-500"><ReactMarkdown>{initial}</ReactMarkdown></div>
      {error&&<p role="alert" className="text-sm text-red-400">{error}</p>}
      <button type="button" className={tool} onClick={()=>{setIndex(null);range.current=null}}>Done</button>
    </div>:<div key={i} className="rounded-lg border border-navy-700 p-3"><div className="cricket-visual-editor break-words">{canEdit(part)?<ReactMarkdown>{part}</ReactMarkdown>:<p className="text-sm text-ink-400">Advanced content block — edit in Markdown mode</p>}</div>{canEdit(part)&&<button type="button" className={tool+' mt-2'} onClick={()=>{setInitial(part);setIndex(i);range.current=null}}>Edit Paragraph</button>}</div>)}
    <button type="button" className={tool} onClick={()=>{const next=[...parts,'\n\n','New paragraph'];setParts(next);setInitial('New paragraph');setIndex(next.length-1);onChange(next.join(''))}}>+ Add Paragraph</button>
  </div>
}
