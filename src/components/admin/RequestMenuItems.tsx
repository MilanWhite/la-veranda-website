'use client'

import { PopupList, useDocumentInfo, useFormFields } from '@payloadcms/ui'

import { hasAdminReply } from '@/lib/eventRequests/summary'
import { requestAction } from './RequestActions'

// Rarely needed request actions, tucked into the ⋯ menu next to Save.
export function RequestMenuItems() {
  const { id, savedDocumentData } = useDocumentInfo()
  const status = useFormFields(([fields]) => fields.status?.value as string | undefined)
  if (!id) return null

  const run = async (confirm: string | null, path: string, body?: object) => {
    if (confirm && !window.confirm(confirm)) return
    try {
      await requestAction(id, path, body)
    } catch (e) {
      window.alert((e as Error).message)
    }
  }

  return (
    <>
      <PopupList.Button
        onClick={() => run('Send the confirmation and notification emails again?', 'resend-emails')}
      >
        Resend emails
      </PopupList.Button>
      {/* New ↔ Pending (both are "pending"): e.g. after replying from Gmail */}
      {status === 'pending' &&
        (hasAdminReply(savedDocumentData?.activity) ? (
          <PopupList.Button onClick={() => run(null, 'mark', { as: 'new' })}>
            Mark as New
          </PopupList.Button>
        ) : (
          <PopupList.Button onClick={() => run(null, 'mark', { as: 'pending' })}>
            Mark as Pending (answered)
          </PopupList.Button>
        ))}
      {(status === 'approved' || status === 'cancelled') && (
        <PopupList.Button onClick={() => run(null, 'calendar-sync')}>
          Sync Google Calendar again
        </PopupList.Button>
      )}
    </>
  )
}
