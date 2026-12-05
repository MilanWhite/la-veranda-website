const LABELS: Record<string, string> = {
  new: 'New',
  pending: 'Pending',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Cancelled',
}

// A pending request shows as "New" until a reply is sent from the admin, then as "Pending".
// Display only, read from the History (the reply line written by sendCustomerReply): the
// saved status is "pending" either way, so filters, sorting and the buttons don't change.
// Replies sent straight from Gmail aren't recorded in the History, so they don't count.
const isUnanswered = (activity: unknown) =>
  Array.isArray(activity) &&
  !activity.some((a) => String(a?.message ?? '').startsWith('Reply emailed to customer'))

// Coloured status pill used in the requests list, the dashboard and the request's top bar.
export function StatusBadge({ status, activity }: { status?: string | null; activity?: unknown }) {
  if (!status) return null
  const shown = status === 'pending' && isUnanswered(activity) ? 'new' : status
  return <span className={`lv-badge lv-badge-${shown}`}>{LABELS[shown] ?? shown}</span>
}
