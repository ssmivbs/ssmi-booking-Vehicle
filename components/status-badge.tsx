import { Ban, CheckCircle2, Clock, UserCheck, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { type BookingStatus, statusLabel } from '@/lib/booking-data'

const STYLES: Record<BookingStatus, string> = {
  pending: 'border-warning/40 bg-warning/15 text-warning-foreground',
  head_approved: 'border-primary/30 bg-primary/10 text-primary',
  approved: 'border-success/30 bg-success/15 text-success',
  rejected: 'border-destructive/30 bg-destructive/10 text-destructive',
  cancelled: 'border-border bg-muted text-muted-foreground',
}

const ICONS = {
  pending: Clock,
  head_approved: UserCheck,
  approved: CheckCircle2,
  rejected: XCircle,
  cancelled: Ban,
}

export function StatusBadge({
  status,
  branch,
  className,
}: {
  status: BookingStatus
  /** The booking's province: a pending booking in a one-step province waits for the manager. */
  branch?: { branch?: string }
  className?: string
}) {
  const Icon = ICONS[status]
  return (
    <Badge variant="outline" className={cn(STYLES[status], className)}>
      <Icon data-icon="inline-start" aria-hidden="true" />
      {statusLabel(status, branch)}
    </Badge>
  )
}
