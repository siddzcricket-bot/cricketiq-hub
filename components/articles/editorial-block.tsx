import { Gamepad2, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { games, type EditorialBlock } from '@/features/articles/editorial-blocks'

export default function EditorialBlockView({ block }: { block: EditorialBlock }) {
  if (block.type === 'game') {
    const game = games[block.game]
    return <aside className="my-6 flex flex-wrap items-center gap-4 rounded-xl border border-blue-500/40 bg-navy-900 p-5">
      <Gamepad2 size={32} className="text-orange-500 shrink-0" />
      <div className="flex-1 min-w-40"><p className="text-xs font-semibold uppercase tracking-wide text-blue-400">Play on CricketIQ</p><h3 className="font-bold text-lg">{game.title}</h3><p className="text-sm text-ink-400">{game.description}</p></div>
      <Link prefetch={false} href={game.href} className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-400">Explore <ArrowRight size={16}/></Link>
    </aside>
  }
  if (block.type === 'image') return <figure className="space-y-2">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={block.url} alt={block.alt} loading="lazy" className="w-full rounded-lg object-contain"/>
    {(block.caption || block.credit) && <figcaption className="text-sm text-ink-400">{block.caption}{block.credit && <span> · Credit: {block.credit}</span>}</figcaption>}
  </figure>
  if (block.type === 'faq') return <details className="rounded-lg border border-navy-700 p-4"><summary className="cursor-pointer font-semibold">{block.question}</summary><p className="mt-3">{block.answer}</p></details>
  if (block.type === 'chart') {
    const max = Math.max(1, ...block.rows.map(r => r[1]))
    return <figure className="space-y-3 rounded-xl border border-navy-700 p-4"><figcaption className="font-semibold">{block.title}</figcaption>{block.rows.map(([label, value], i) => <div key={i}><div className="flex justify-between gap-2 text-sm"><span>{label}</span><strong>{value}</strong></div><div className="h-3 rounded bg-navy-800"><div className="h-full rounded bg-blue-500" style={{width: (value/max*100)+'%'}}/></div></div>)}</figure>
  }
  return <figure className="space-y-2"><figcaption className="font-semibold">{block.title}</figcaption><div className="overflow-x-auto rounded-lg border border-navy-700"><table className="w-full text-left text-sm"><thead className="bg-navy-800"><tr>{block.rows[0].map((cell,i)=><th key={i} scope="col" className="p-3">{cell}</th>)}</tr></thead><tbody>{block.rows.slice(1).map((row,i)=><tr key={i} className="border-t border-navy-700">{row.map((cell,j)=><td key={j} className="p-3">{cell}</td>)}</tr>)}</tbody></table></div></figure>
}
