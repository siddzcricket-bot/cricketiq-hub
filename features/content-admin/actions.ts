'use server'

import { requireAdmin } from '@/features/admin/auth'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  base,
  filters,
  FILTER_KEYS,
  inputRecord,
  isKind,
  rpcFilters,
  validateRecord,
  type Kind,
  type CmsCsvRow,
  type Receipt,
} from './model'
type State = { error?: string; message?: string; values?: Record<string, string> }
function refresh(kind: Kind) {
  revalidatePath('/admin')
  revalidatePath(base(kind))
  for (const section of ['imports', 'activity', 'duplicates', 'quality'])
    revalidatePath(base(kind) + '/' + section)
  revalidatePath('/admin/content-quality')
  revalidatePath(kind === 'history' ? '/history' : '/games/guess')
  if (kind === 'history') revalidatePath('/')
}
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e))
export async function saveContent(kind: Kind, _state: State, form: FormData): Promise<State> {
  const { supabase } = await requireAdmin()
  if (!isKind(kind)) return { error: 'Invalid module' }
  const values = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])),
    record = inputRecord(kind, values)
  const issues = validateRecord(kind, record)
  const id = String(form.get('id') ?? '')
  if (id && !/^[1-9]\d{0,14}$/.test(id)) issues.push('Invalid record ID.')
  if (issues.length) return { error: issues.join(' '), values }
  const { error } = await supabase.rpc('admin_cms_save', {
    k: kind,
    p_id: id ? Number(id) : null,
    p: record,
  })
  if (error) return { error: error.message, values }
  refresh(kind)
  redirect(base(kind) + '?notice=saved')
}
export async function manageContent(kind: Kind, _state: State, form: FormData): Promise<State> {
  const { supabase } = await requireAdmin()
  if (!isKind(kind)) return { error: 'Invalid module' }
  try {
    // Send the same complete, canonical filter set that was used for the list.
    const raw = Object.fromEntries(FILTER_KEYS.map((key) => [key, String(form.get(key) ?? '')]))
    const f = filters(raw)
    if (FILTER_KEYS.some((key) => f[key] !== raw[key]))
      throw Error('Filters changed. Refresh the list.')
    const row = String(form.get('rowAction') ?? '').match(
      /^(publish|unpublish|trash|restore|purge):([1-9]\d*)$/,
    )
    const action = row?.[1] ?? String(form.get('action') ?? '')
    const scope = row ? 'selected' : String(form.get('scope') ?? '')
    const ids = row ? [Number(row[2])] : [...new Set(form.getAll('record_id').map(Number))]
    const expected = scope === 'selected' ? ids.length : Number(form.get('expected'))
    if (
      !['selected', 'matching'].includes(scope) ||
      !['publish', 'unpublish', 'trash', 'restore', 'purge', 'edit'].includes(action) ||
      !Number.isSafeInteger(expected) ||
      expected < 1 ||
      ids.some((id) => !Number.isSafeInteger(id) || id < 1)
    )
      throw Error('Choose a valid selection and action.')
    if (action === 'purge' && form.get('purge_confirmation') !== 'DELETE')
      throw Error('Type DELETE to confirm permanent deletion.')
    const changes = Object.fromEntries(
      (kind === 'guess' ? ['era', 'role', 'difficulty'] : ['category'])
        .map((k) => [k, String(form.get('edit_' + k) ?? '')])
        .filter(([, v]) => v),
    )
    const { data, error } = await supabase.rpc('admin_cms_manage', {
      k: kind,
      p: rpcFilters(f),
      p_action: action,
      p_scope: scope,
      p_ids: scope === 'selected' ? ids : [],
      p_expected: expected,
      p_changes: changes,
    })
    if (error) throw Error(error.message)
    refresh(kind)
    return { message: `${data} record(s) updated.` }
  } catch (e) {
    return { error: errorText(e) }
  }
}
export async function checkContentDuplicates(
  kind: Kind,
  rows: Pick<CmsCsvRow, 'line' | 'record'>[],
) {
  const { supabase } = await requireAdmin()
  if (
    !isKind(kind) ||
    rows.length > 50 ||
    new TextEncoder().encode(JSON.stringify(rows)).length > 300000
  )
    throw Error('Invalid preview batch.')
  const { data, error } = await supabase.rpc('admin_cms_duplicates', { k: kind, p: rows })
  if (error) throw Error(error.message)
  return data as { line: number; id: number; trash: boolean }[]
}
// Create a persistent import batch before writing chunks so receipts can be reviewed later.
export async function beginContentImport(
  kind: Kind,
  session: string,
  file: string,
  total: number,
  publish: boolean,
) {
  const { supabase } = await requireAdmin()
  if (!isKind(kind)) throw Error('Invalid module.')
  const { data, error } = await supabase.rpc('admin_cms_import_start', {
    k: kind,
    p_session: session,
    p_file: file.slice(0, 255),
    p_total: total,
    p_publish: publish,
  })
  if (error) throw Error(error.message)
  return Number(data)
}
// Import bounded chunks using the database duplicate checks and receipt tracking.
export async function importContentChunk(
  kind: Kind,
  batch: number,
  rows: CmsCsvRow[],
): Promise<Receipt[]> {
  const { supabase } = await requireAdmin()
  if (!isKind(kind) || !Number.isSafeInteger(batch) || rows.length > 50)
    throw Error('Invalid batch.')
  // SQL repeats required-field and duplicate validation; row receipts are durable.
  const payload = rows.map((row) => ({
    line: row.line,
    record: row.record,
    issue: [...row.issues, ...validateRecord(kind, row.record)].join(' '),
  }))
  const { data, error } = await supabase.rpc('admin_cms_import_chunk', {
    p_batch: batch,
    p_rows: payload,
  })
  if (error) throw Error(error.message)
  refresh(kind)
  return data as Receipt[]
}
