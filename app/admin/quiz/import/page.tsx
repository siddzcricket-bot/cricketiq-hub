import { Suspense } from 'react'
import { requireAdmin } from '@/features/admin/auth'
import ImportForm from './import-form'
async function Content(){await requireAdmin();return <ImportForm/>}
export default function Page(){return <div className="mx-auto max-w-6xl space-y-4 p-5"><a href="/admin/quiz">← Quiz management</a><h1 className="text-2xl font-bold">Bulk quiz import</h1><Suspense fallback="Loading…"><Content/></Suspense></div>}
