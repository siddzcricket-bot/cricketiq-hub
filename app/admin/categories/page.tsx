// Protected taxonomy management view.
import { Suspense } from 'react'
import { requireAdmin } from '@/features/admin/auth'
import { saveCategory } from '@/features/admin/actions'
async function Categories() {
  const { supabase } = await requireAdmin()
  const groups = await Promise.all(
    ['article_categories', 'quiz_categories', 'tags'].map((t) =>
      supabase.from(t).select('*').order('name'),
    ),
  )
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {groups.map((g, i) => (
        <section key={i} className="space-y-3">
          <h2 className="font-bold">{['Article categories', 'Quiz categories', 'Tags'][i]}</h2>
          {g.error ? <p>Unable to load</p> : g.data?.map((x) => <p key={x.id}>{x.name}</p>)}
          <form action={saveCategory} className="space-y-2">
            <input type="hidden" name="kind" value={['article', 'quiz', 'tag'][i]} />
            <input
              name="name"
              required
              placeholder="Name"
              className="w-full border border-navy-700 p-2"
            />
            <input
              name="slug"
              required
              placeholder="url-slug"
              className="w-full border border-navy-700 p-2"
            />
            {i === 1 && (
              <select name="type">
                {['era', 'format', 'subject', 'difficulty'].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            )}
            {i !== 2 && (
              <label>
                <input type="checkbox" name="active" defaultChecked /> Active
              </label>
            )}
            <button className="block rounded bg-blue-500 p-2 text-white">Add</button>
          </form>
        </section>
      ))}
    </div>
  )
}
export default function Page() {
  return (
    <div className="mx-auto max-w-6xl p-5">
      <a href="/admin">← Dashboard</a>
      <h1 className="text-2xl font-bold">Categories and tags</h1>
      <Suspense fallback="Loading categories and tags…">
        <Categories />
      </Suspense>
    </div>
  )
}
