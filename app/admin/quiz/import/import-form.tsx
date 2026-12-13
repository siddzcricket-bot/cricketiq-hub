'use client'
import { useState } from 'react'
import { importQuiz } from '@/features/admin/import-quiz'
const headers=['question','option_a','option_b','option_c','option_d','correct','explanation','era','format','difficulty','category_id']
function parse(s:string){
 const out:string[][]=[];let row:string[]=[],cell='',quoted=false
 s=s.replace(/^\uFEFF/,'')
 for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){cell+='"';i++}else quoted=!quoted}else if(!quoted&&c===','){row.push(cell);cell=''}else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&s[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))out.push(row);row=[];cell=''}else cell+=c}
 if(quoted)throw new Error('Unclosed CSV quote')
 row.push(cell);if(row.some(v=>v.trim()))out.push(row)
 const keys=out.shift()?.map(x=>x.trim().toLowerCase())??[]
 if(headers.slice(0,7).some(k=>!keys.includes(k))||new Set(keys).size!==keys.length)throw new Error('Missing or duplicate headers')
 if(out.length>5000)throw new Error('Maximum 5000 rows per file')
 return out.map((r,i)=>{if(r.length!==keys.length)throw new Error('Column mismatch at data row '+(i+1));return Object.fromEntries(keys.map((k,j)=>[k,r[j].trim()]))})
}
function validate(r:Record<string,string>){const o=[r.option_a,r.option_b,r.option_c,r.option_d];return !!r.question&&!!r.explanation&&['A','B','C','D'].includes(r.correct?.toUpperCase())&&o.every(Boolean)&&new Set(o.map(x=>x.toLowerCase())).size===4&&(!r.era||['1970s','1980s','1990s','2000s','2010s','2020s'].includes(r.era))&&(!r.format||['test','odi','t20i','t20_league','other'].includes(r.format))&&(!r.difficulty||['beginner','intermediate','advanced','expert','legend'].includes(r.difficulty))}
export default function ImportForm(){
 const [rows,setRows]=useState<Record<string,string>[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[publish,setPublish]=useState(false),[results,setResults]=useState<{row:number;ok:boolean;message:string}[]>([])
 const seen=new Set<string>();const checked=rows.map((r,i)=>{const key=r.question?.toLowerCase();const valid=validate(r)&&!seen.has(key);seen.add(key);return {r,i,valid}})
 async function run(){setBusy(true);setError('');setResults([]);try{const valid=checked.filter(x=>x.valid);for(let i=0;i<valid.length;i+=50){const batch=valid.slice(i,i+50);const res=await importQuiz(batch.map(x=>x.r),publish);setResults(old=>[...old,...res.map((x,j)=>({...x,row:batch[j].i+2}))])}}catch(e){setError(String(e))}finally{setBusy(false)}}
 return <div className="space-y-4"><p>Save your Excel sheet as UTF-8 CSV. Maximum 5000 rows. Existing questions are checked during import.</p><button className="rounded border border-navy-700 p-2" onClick={()=>{const a=document.createElement('a');a.href='data:text/csv;charset=utf-8,'+encodeURIComponent(headers.join(',')+'\n');a.download='cricketiq-quiz-template.csv';a.click()}}>Download CSV template</button><input type="file" accept=".csv,text/csv" disabled={busy} onChange={async e=>{setRows([]);setResults([]);setError('');try{const f=e.target.files?.[0];if(f){if(f.size>5_000_000)throw new Error('File exceeds 5 MB');setRows(parse(await f.text()))}}catch(err){setError(String(err))}}}/>{error&&<p role="alert">{error}</p>}<p>{rows.length} rows · {checked.filter(x=>x.valid).length} valid · {checked.filter(x=>!x.valid).length} invalid or duplicate</p><div className="max-h-96 overflow-auto">{checked.map(x=><div key={x.i} className="border-b border-navy-700 p-2">{x.i+2}. {x.r.question} — {x.valid?'Ready':'Invalid or duplicate'}</div>)}</div><label><input type="checkbox" checked={publish} disabled={busy} onChange={e=>setPublish(e.target.checked)}/> Publish immediately</label><button disabled={busy||!checked.some(x=>x.valid)||results.length>0} onClick={run} className="block rounded bg-blue-500 p-3 text-white disabled:opacity-50">{busy?'Importing…':'Import valid questions'}</button><p>{results.filter(x=>x.ok).length} imported · {results.filter(x=>!x.ok).length} failed</p>{results.filter(x=>!x.ok).map(x=><p key={x.row}>Row {x.row}: {x.message}</p>)}</div>
}
