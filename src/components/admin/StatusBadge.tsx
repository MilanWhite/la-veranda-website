import { hasAdminReply } from '@/lib/eventRequests/summary'

const LABELS: Record<string, string> = {
  new: 'New',
  pending: 'Pending',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Cancelled',
}

// A pending request shows as "New" until a reply is sent from the admin (see hasAdminReply)
// Coloured status pill used in the requests list, the dashboard and the request's top bar.
export function StatusBadge({ status, activity }: { status?: string | null; activity?: unknown }) {
  if (!status) return null
  const shown =
    status === 'pending' && Array.isArray(activity) && !hasAdminReply(activity) ? 'new' : status
  return <span className={`lv-badge lv-badge-${shown}`}>{LABELS[shown] ?? shown}</span>
}
