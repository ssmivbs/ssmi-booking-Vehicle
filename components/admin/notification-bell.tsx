'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CarFront,
  Check,
  ChevronRight,
  FileText,
  Inbox,
  MapPin,
  Target,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Textarea } from '@/components/ui/textarea'
import { useBookingStore } from '@/components/booking-store'
import { StatusBadge } from '@/components/status-badge'
import {
  BrowserNotificationPrompt,
  MyRequestUpdatesList,
  useFreshOnOpen,
  useMyRequestUpdates,
  useOpenMyBookings,
} from '@/components/request-notifications'
import {
  type Booking,
  canFinalApprove,
  canHeadApprove,
  findConflicts,
  formatRange,
  initialsOf,
} from '@/lib/booking-data'

/**
 * Admin bell: lists the requests waiting for this user's approval (step 1 or step 2).
 * Clicking one opens its details, where it can be approved or rejected.
 */
export function NotificationBell() {
  const { bookings, user } = useBookingStore()
  const [open, setOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const waiting = bookings
    .filter((b) => canHeadApprove(user, b) || canFinalApprove(user, b))
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
  // Looked up live, so the dialog closes itself once the booking leaves this user's queue.
  const selected = waiting.find((b) => b.id === selectedId) ?? null

  // Admins book vehicles too: updates on their own requests.
  const { updates, unread, markAllSeen } = useMyRequestUpdates()
  const { fresh, onOpenChange } = useFreshOnOpen(unread, markAllSeen)
  const openMyBookings = useOpenMyBookings()
  const count = waiting.length + unread.length

  return (
    <>
      <Popover
        open={open}
        onOpenChange={(o) => {
          setOpen(o)
          onOpenChange(o)
        }}
      >
        <PopoverTrigger
          render={<Button variant="ghost" size="icon" className="relative" />}
          aria-label={`ມີ ${waiting.length} ຄຳຮ້ອງລໍຖ້າອະນຸມັດ${unread.length > 0 ? `, ${unread.length} ການແຈ້ງເຕືອນໃໝ່` : ''}`}
        >
          <Bell />
          {count > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-white">
              {count > 9 ? '9+' : count}
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1rem))] gap-0 p-0">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <span className="font-semibold">ການແຈ້ງເຕືອນ</span>
            <span className="text-xs text-muted-foreground">ລໍຖ້າທ່ານອະນຸມັດ {waiting.length} ລາຍການ</span>
          </div>
          <div className="max-h-[60svh] overflow-y-auto">
            {waiting.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-muted-foreground">
                <Inbox className="size-8" aria-hidden="true" />
                <span>ບໍ່ມີຄຳຮ້ອງທີ່ລໍຖ້າທ່ານອະນຸມັດ</span>
              </div>
            ) : (
              <ul className="py-1">
                {waiting.map((b) => (
                  <li key={b.id}>
                    <NotificationItem
                      booking={b}
                      onOpen={() => {
                        setOpen(false)
                        setSelectedId(b.id)
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
            {updates.length > 0 && (
              <>
                <div className="border-y bg-muted/50 px-4 py-2 text-xs font-medium text-muted-foreground">
                  ສະຖານະຄຳຂໍຂອງທ່ານ
                </div>
                <MyRequestUpdatesList
                  updates={updates}
                  fresh={fresh}
                  onPick={() => {
                    setOpen(false)
                    openMyBookings()
                  }}
                />
              </>
            )}
          </div>
          <BrowserNotificationPrompt />
        </PopoverContent>
      </Popover>

      <BookingReviewDialog booking={selected} onClose={() => setSelectedId(null)} />
    </>
  )
}

function NotificationItem({ booking: b, onOpen }: { booking: Booking; onOpen: () => void }) {
  const { vehicles } = useBookingStore()
  const v = vehicles.find((x) => x.id === b.vehicleId)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-start gap-3 px-4 py-3 text-left outline-none hover:bg-muted focus-visible:bg-muted"
    >
      <Avatar className="mt-0.5 size-9">
        <AvatarFallback className="text-xs">{initialsOf(b.requester)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-sm leading-snug">
          <span className="font-semibold">{b.requester}</span>
          <span className="text-muted-foreground"> ({b.department}) </span>
          {b.status === 'pending' ? 'ຂໍຈອງ' : 'ຫົວໜ້າພະແນກອະນຸມັດແລ້ວ · ລໍຢືນຢັນ'}{' '}
          <span className="font-medium">
            {v?.model ?? 'ລົດ'} {v?.plate}
          </span>
        </p>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
          {formatRange(b.start, b.end)}
        </span>
        <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          {b.destination}
        </span>
        <StatusBadge status={b.status} branch={b} className="mt-0.5" />
      </div>
      <ChevronRight className="mt-2 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  )
}

/** Full details of one request, with approve / reject for the current approval step. */
function BookingReviewDialog({ booking, onClose }: { booking: Booking | null; onClose: () => void }) {
  const { bookings, vehicles, approveBooking, rejectBooking, openAttachment } = useBookingStore()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)

  const close = () => {
    setRejecting(false)
    setReason('')
    setTouched(false)
    onClose()
  }

  const b = booking
  const v = b ? vehicles.find((x) => x.id === b.vehicleId) : undefined
  const conflicts = b
    ? findConflicts(bookings, b.vehicleId, new Date(b.start), new Date(b.end), b.id).filter(
        (c) => c.status === 'approved',
      )
    : []
  const reasonInvalid = touched && !reason.trim()

  function approve() {
    if (!b) return
    approveBooking(b)
    if (b.status === 'pending') {
      toast.success(`ອະນຸມັດ ${b.id} ແລ້ວ (ຂັ້ນຕອນທີ 1)`, { description: 'ສົ່ງຕໍ່ໃຫ້ຜູ້ດູແລລະບົບຢືນຢັນແລ້ວ.' })
    } else {
      toast.success(`ອະນຸມັດ ${b.id} ແລ້ວ`, { description: `${b.requester} ສາມາດຮັບກະແຈລົດໄດ້.` })
    }
    close()
  }

  function reject() {
    setTouched(true)
    if (!b || !reason.trim()) return
    rejectBooking(b.id, reason.trim())
    toast(`ປະຕິເສດ ${b.id} ແລ້ວ`, { description: 'ຜູ້ຂໍຈອງຈະເຫັນເຫດຜົນຂອງທ່ານ.' })
    close()
  }

  return (
    <Dialog open={!!b} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        {b && (
          <>
            <DialogHeader>
              <DialogTitle>ລາຍລະອຽດຄຳຮ້ອງຂໍຈອງ</DialogTitle>
              <DialogDescription>
                {b.id} ·{' '}
                {b.status === 'pending'
                  ? 'ຂັ້ນຕອນທີ 1: ຫົວໜ້າພະແນກອະນຸມັດ'
                  : 'ຂັ້ນຕອນທີ 2: ຢືນຢັນສຸດທ້າຍ ກ່ອນມອບກະແຈລົດ'}
              </DialogDescription>
            </DialogHeader>

            <div className="flex items-center gap-3 rounded-lg border p-3">
              <Avatar className="size-10">
                <AvatarFallback>{initialsOf(b.requester)}</AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{b.requester}</span>
                <span className="text-xs text-muted-foreground">{b.department}</span>
              </div>
              <StatusBadge status={b.status} branch={b} />
            </div>

            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2.5 text-sm">
              <Row icon={CarFront} label="ລົດ">
                <span className="font-medium">{v ? `${v.model} · ${v.plate}` : 'ລົດຖືກລຶບແລ້ວ'}</span>
              </Row>
              <Row icon={CalendarClock} label="ວັນທີ / ເວລາ">
                {formatRange(b.start, b.end)}
              </Row>
              <Row icon={MapPin} label="ຈຸດໝາຍປາຍທາງ">
                {b.destination}
              </Row>
              <Row icon={Target} label="ຈຸດປະສົງ">
                <span className="whitespace-pre-wrap">{b.purpose}</span>
              </Row>
              <Row icon={UserRound} label="ຜູ້ຂັບ">
                {b.driver}
              </Row>
              {b.companions && (
                <Row icon={Users} label="ໄປນຳ">
                  {b.companions}
                </Row>
              )}
              {b.headApprovedByName && (
                <Row icon={Check} label="ຫົວໜ້າພະແນກ">
                  ອະນຸມັດແລ້ວໂດຍ {b.headApprovedByName}
                </Row>
              )}
            </dl>

            {conflicts.length > 0 && (
              <p className="flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                ຊ້ອນເວລາກັບ {conflicts.length} ການຈອງທີ່ອະນຸມັດແລ້ວ. ຖ້າອະນຸມັດ, ລົດຄັນນີ້ຈະຖືກຈອງຊ້ອນກັນ.
              </p>
            )}

            {b.attachmentName && (
              <Button variant="outline" onClick={() => openAttachment(b.id)}>
                <FileText data-icon="inline-start" />
                <span className="truncate">{b.attachmentName}</span>
              </Button>
            )}

            {rejecting && (
              <Field data-invalid={reasonInvalid || undefined}>
                <FieldLabel htmlFor="bell-reject-reason">ເຫດຜົນການປະຕິເສດ</FieldLabel>
                <Textarea
                  id="bell-reject-reason"
                  rows={3}
                  autoFocus
                  placeholder="ເຊັ່ນ: ລົດຖືກຈອງໄວ້ແລ້ວ. ກະລຸນາເລືອກວັນອື່ນ."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  aria-invalid={reasonInvalid || undefined}
                />
                {reasonInvalid ? (
                  <FieldError>ກະລຸນາໃສ່ເຫດຜົນການປະຕິເສດ.</FieldError>
                ) : (
                  <FieldDescription>ເຫດຜົນນີ້ຈະສະແດງໃຫ້ຜູ້ຂໍຈອງເຫັນ.</FieldDescription>
                )}
              </Field>
            )}

            <DialogFooter>
              {rejecting ? (
                <>
                  <Button variant="outline" onClick={() => setRejecting(false)}>
                    ກັບຄືນ
                  </Button>
                  <Button variant="destructive" onClick={reject} disabled={reasonInvalid}>
                    ຢືນຢັນການປະຕິເສດ
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="destructive" onClick={() => setRejecting(true)}>
                    <X data-icon="inline-start" />
                    ປະຕິເສດ
                  </Button>
                  <Button className="bg-success text-success-foreground hover:bg-success/85" onClick={approve}>
                    <Check data-icon="inline-start" />
                    {b.status === 'pending' ? 'ອະນຸມັດ' : 'ຢືນຢັນ · ມອບກະແຈ'}
                  </Button>
                </>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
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
      <dt className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        {label}
      </dt>
      <dd className="min-w-0">{children}</dd>
    </>
  )
}
