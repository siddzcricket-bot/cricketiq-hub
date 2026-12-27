'use client'
import { useActionState } from 'react'
import { manageContent } from '@/features/content-admin/actions'
import { filters, FILTER_KEYS, type Kind } from '@/features/content-admin/model'
import ConfirmButton from '@/components/admin/confirm-button'
import { button, Notice } from '@/components/auction/ui'

export default function BatchControls({
  kind,
  batch,
  count,
}: {
  kind: Kind
  batch: number
  count: number
}) {
  const [state, action, pending] = useActionState(manageContent.bind(null, kind), {})
  const f = filters({ batch: String(batch) })
  return (
    <form action={action} className="space-y-2">
      {FILTER_KEYS.map((k) => (
        <input key={k} type="hidden" name={k} value={f[k]} />
      ))}
      <input type="hidden" name="scope" value="matching" />
      <input type="hidden" name="expected" value={count} />
      <div className="flex flex-wrap gap-2">
        {[
          ['publish', 'Publish batch'],
          ['unpublish', 'Unpublish batch'],
          ['trash', 'Move batch to Trash'],
        ].map(([a, l]) => (
          <ConfirmButton
            key={a}
            className={button + (a === 'trash' ? ' text-status-error' : '')}
            name="action"
            value={a}
            message={l + ' (' + count + ' active records)?'}
            disabled={pending || !count}
          >
            {l}
          </ConfirmButton>
        ))}
      </div>
      {state.error && <Notice error>{state.error}</Notice>}
      {state.message && <Notice>{state.message}</Notice>}
    </form>
  )
}
