'use client'

import {
  Building2,
  CalendarClock,
  CarFront,
  Check,
  Clock,
  FileText,
  Hash,
  MapPin,
  Pencil,
  Target,
  Undo2,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useBookingStore } from '@/components/booking-store'
import { VehiclePhoto } from '@/components/vehicle-photo'
import { StatusBadge } from '@/components/status-badge'
import { cn } from '@/lib/utils'
import {
  type Booking,
  branchOf,
  formatDateTime,
  formatRange,
  isSingleStepBranch,
  vehicleTypeLabel,
} from '@/lib/booking-data'

/** Everything about one of the user's own bookings, with the actions still allowed on it. */
export function BookingDetailsDialog({
  booking,
  onClose,
  onEdit,
  onCancel,
  onReturn,
}: {
  booking: Booking | null
  onClose: () => void
  /** Each action is shown only when passed. */
  onEdit?: () => void
  onCancel?: () => void
  onReturn?: () => void
}) {
  const { vehicles, openAttachment } = useBookingStore()
  const b = booking
  const v = b ? vehicles.find((x) => x.id === b.vehicleId) : undefined

  return (
    <Dialog open={!!b} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        {b && (
          <>
            <DialogHeader>
              <DialogTitle>ລາຍລະອຽດການຈອງ</DialogTitle>
              <DialogDescription>
                {b.id}
                {b.updatedAt && ` · ອັບເດດລ່າສຸດ ${formatDateTime(b.updatedAt)}`}
              </DialogDescription>
            </DialogHeader>

            <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <VehiclePhoto vehicle={v} className="h-12 w-16" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold">{v?.model ?? 'ລົດຖືກລຶບແລ້ວ'}</span>
                {v && (
                  <span className="text-xs text-muted-foreground">
                    {v.plate} · {vehicleTypeLabel(v.type)} · {v.seats} ບ່ອນນັ່ງ
                  </span>
                )}
              </div>
              <StatusBadge status={b.status} branch={b} />
            </div>

            <ApprovalSteps booking={b} />

            {b.status === 'rejected' && b.rejectionReason && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <span className="font-semibold">ເຫດຜົນທີ່ຖືກປະຕິເສດ: </span>
                {b.rejectionReason}
              </p>
            )}

            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2.5 text-sm">
              <Row icon={Hash} label="ລະຫັດ">
                <span className="font-mono text-xs">{b.id}</span>
              </Row>
              <Row icon={CalendarClock} label="ວັນທີ / ເວລາ">
                {formatRange(b.start, b.end)}
              </Row>
              {b.returnedAt && (
                <Row icon={Undo2} label="ສົ່ງລົດຄືນ">
                  {formatDateTime(b.returnedAt)}
                </Row>
              )}
              <Row icon={MapPin} label="ຈຸດໝາຍປາຍທາງ">
                {b.destination}
              </Row>
              <Row icon={Target} label="ຈຸດປະສົງ">
                <span className="whitespace-pre-wrap">{b.purpose || '—'}</span>
              </Row>
              <Row icon={UserRound} label="ຜູ້ຂັບ">
                {b.driver}
              </Row>
              <Row icon={Users} label="ໄປນຳ">
                {b.companions || '—'}
              </Row>
              <Row icon={UserRound} label="ຜູ້ຂໍຈອງ">
                {b.requester}
              </Row>
              <Row icon={Building2} label="ພະແນກ / ແຂວງ">
                {b.department} · {branchOf(b)}
              </Row>
              <Row icon={CarFront} label="ລົດ">
                {v ? `${v.model} · ${v.plate}` : 'ລົດຖືກລຶບແລ້ວ'}
              </Row>
              <Row icon={FileText} label="ເອກະສານຄັດຕິດ">
                {b.attachmentName ? (
                  <button
                    type="button"
                    onClick={() => openAttachment(b.id)}
                    className="max-w-full truncate text-left text-primary underline-offset-2 hover:underline"
                  >
                    {b.attachmentName}
                  </button>
                ) : (
                  '—'
                )}
              </Row>
            </dl>

            {(onEdit || onCancel || onReturn) && (
              <DialogFooter>
                {onEdit && (
                  <Button variant="outline" onClick={onEdit}>
                    <Pencil data-icon="inline-start" />
                    ແກ້ໄຂ
                  </Button>
                )}
                {onCancel && (
                  <Button variant="outline" onClick={onCancel}>
                    <X data-icon="inline-start" />
                    ຍົກເລີກຄຳຮ້ອງ
                  </Button>
                )}
                {onReturn && (
                  <Button onClick={onReturn}>
                    <Undo2 data-icon="inline-start" />
                    ສົ່ງລົດຄືນ
                  </Button>
                )}
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Two-step approval progress: department head, then final approval. */
function ApprovalSteps({ booking: b }: { booking: Booking }) {
  if (b.status === 'cancelled') return null
  const rejected = b.status === 'rejected'
  if (isSingleStepBranch(b) && !b.headApprovedByName) {
    const steps = [
      { label: 'ສົ່ງຄຳຮ້ອງ', done: true, failed: false },
      { label: 'ຜູ້ຄຸ້ມຄອງແຂວງອະນຸມັດ', done: b.status === 'approved', failed: rejected },
    ]
    return (
      <ol className="grid grid-cols-2 gap-2" aria-label="ຂັ້ນຕອນການອະນຸມັດ">
        {steps.map((s, i) => (
          <StepItem key={s.label} index={i} {...s} />
        ))}
      </ol>
    )
  }
  const step1Done = b.status === 'head_approved' || b.status === 'approved' || !!b.headApprovedByName
  const step2Done = b.status === 'approved'
  const steps = [
    { label: 'ສົ່ງຄຳຮ້ອງ', done: true, failed: false, note: undefined as string | undefined },
    {
      label: 'ຫົວໜ້າພະແນກອະນຸມັດ',
      done: step1Done,
      failed: rejected && !step1Done,
      note: b.headApprovedByName,
    },
    { label: 'ອະນຸມັດສຸດທ້າຍ', done: step2Done, failed: rejected && step1Done, note: undefined },
  ]
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="ຂັ້ນຕອນການອະນຸມັດ">
      {steps.map((s, i) => (
        <StepItem key={s.label} index={i} {...s} />
      ))}
    </ol>
  )
}

function StepItem({
  index,
  label,
  done,
  failed,
  note,
}: {
  index: number
  label: string
  done: boolean
  failed: boolean
  note?: string
}) {
  return (
    <li className="flex flex-col items-center gap-1 text-center">
      <span
        className={cn(
          'flex size-7 items-center justify-center rounded-full border text-xs font-semibold',
          done && 'border-success bg-success text-white',
          failed && 'border-destructive bg-destructive text-white',
          !done && !failed && 'text-muted-foreground',
        )}
      >
        {done ? (
          <Check className="size-4" aria-hidden="true" />
        ) : failed ? (
          <X className="size-4" aria-hidden="true" />
        ) : (
          <Clock className="size-3.5" aria-hidden="true" />
        )}
        <span className="sr-only">{done ? 'ສຳເລັດ' : failed ? 'ຖືກປະຕິເສດ' : 'ລໍຖ້າ'}</span>
      </span>
      <span className={cn('text-xs', done ? 'font-medium' : 'text-muted-foreground')}>
        {index + 1}. {label}
      </span>
      {note && <span className="text-[11px] text-muted-foreground">{note}</span>}
    </li>
  )
}

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  children: React.ReactNode
}) {
  return (
    <>
      <dt className="flex items-center gap-1.5 whitespace-nowrap text-muted-foreground">
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        {label}
      </dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  )
}
