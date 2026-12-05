'use client'

import { StatusBadge } from './StatusBadge'

// Status column in the Event Requests list.
export function StatusCell({
  cellData,
  rowData,
}: {
  cellData?: unknown
  rowData?: { activity?: unknown }
}) {
  return (
    <StatusBadge
      status={typeof cellData === 'string' ? cellData : null}
      activity={rowData?.activity}
    />
  )
}
