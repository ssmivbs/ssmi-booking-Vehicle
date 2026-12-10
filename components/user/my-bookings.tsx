'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { CalendarClock, ClipboardList, Info, KeyRound, MapPin, Pencil, Plus, Undo2, UserRound, X } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useBookingStore } from '@/components/booking-store'
import { StatusBadge } from '@/components/status-badge'
import { BookingDetailsDialog } from './booking-details-dialog'
import { type Booking, canReturnEarly, formatDateTime, formatRange, isAwaitingApproval } from '@/lib/booking-data'

type Filter = 'all' | 'upcoming' | 'past'

export function MyBookings({
  onNewRequest,
  onEdit,
}: {
  onNewRequest: () => void
  onEdit: (booking: Booking) => void
}) {
  const { bookings, vehicles, user, cancelBooking, returnEarly } = useBookingStore()
  const [filter, setFilter] = useState<Filter>('all')
  const [toCancel, setToCancel] = useState<Booking | null>(null)
  const [toReturn, setToReturn] = useState<Booking | null>(null)
  const [returning, setReturning] = useState(false)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  // Ticks so the "return early" button appears once a trip starts, without a reload.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])

  async function confirmReturn() {
    if (!toReturn) return
    setReturning(true)
    try {
      await returnEarly(toReturn.id)
      toast.success('ສົ່ງລົດຄືນແລ້ວ', {
        description: `${toReturn.id} · ກະລຸນາສົ່ງກະແຈຄືນໃຫ້ຜູ້ຮັບຜິດຊອບ. ລົດຄັນນີ້ເປີດໃຫ້ຄົນອື່ນຈອງໄດ້ແລ້ວ.`,
      })
      setToReturn(null)
    } catch (err) {
      console.error(err)
      toast.error('ສົ່ງລົດຄືນບໍ່ສຳເລັດ', { description: (err as Error)?.message ?? String(err) })
    } finally {
      setReturning(false)
    }
  }

  const mine = bookings
    .filter((b) => b.requesterId === user.id)
    .filter((b) =>
      filter === 'upcoming' ? new Date(b.end) > now : filter === 'past' ? new Date(b.end) <= now : true,
    )
    .sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime())

  const vehicleOf = (id: string) => vehicles.find((v) => v.id === id)
  const canCancel = (b: Booking) =>
    (isAwaitingApproval(b.status) || b.status === 'approved') && new Date(b.start) > now
  // Only requests the admin has not acted on yet can be changed.
  const canEdit = (b: Booking) => b.status === 'pending' && new Date(b.start) > now
  // Looked up live so the dialog follows status changes while open.
  const details = detailsId ? (bookings.find((b) => b.id === detailsId) ?? null) : null
  const openDetails = (b: Booking) => setDetailsId(b.id)
  const onRowKey = (e: React.KeyboardEvent, b: Booking) => {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openDetails(b)
    }
  }
  const stop = (e: React.SyntheticEvent) => e.stopPropagation()

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex flex-wrap items-center gap-2">
          ຕິດຕາມສະຖານະການຈອງ
        </CardTitle>
        <CardDescription>ຕິດຕາມສະຖານະການອະນຸມັດຄຳຮ້ອງຂໍຈອງລົດຂອງທ່ານ. ກົດທີ່ລາຍການເພື່ອເບິ່ງລາຍລະອຽດທັງໝົດ.</CardDescription>
        <CardAction className="hidden sm:block">
          <Button onClick={onNewRequest}>
            <Plus data-icon="inline-start" />
            ຂໍຈອງໃໝ່
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ToggleGroup
          aria-label="ກັ່ນຕອງການຈອງ"
          variant="outline"
          size="sm"
          value={[filter]}
          onValueChange={(v) => v[0] && setFilter(v[0] as Filter)}
        >
          <ToggleGroupItem value="all">ທັງໝົດ</ToggleGroupItem>
          <ToggleGroupItem value="upcoming">ທີ່ຈະມາເຖິງ</ToggleGroupItem>
          <ToggleGroupItem value="past">ທີ່ຜ່ານມາ</ToggleGroupItem>
        </ToggleGroup>

        {mine.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ClipboardList />
              </EmptyMedia>
              <EmptyTitle>ບໍ່ມີການຈອງ</EmptyTitle>
              <EmptyDescription>ບໍ່ມີການຈອງທີ່ກົງກັບຕົວກັ່ນຕອງນີ້.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={onNewRequest}>ຂໍຈອງລົດ</Button>
            </EmptyContent>
          </Empty>
        ) : (
          <>
            <div className="hidden overflow-hidden rounded-lg border md:block">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>ລົດ</TableHead>
                    <TableHead>ວັນທີ / ເວລາ</TableHead>
                    <TableHead>ຈຸດໝາຍປາຍທາງ</TableHead>
                    <TableHead>ຜູ້ຂັບ</TableHead>
                    <TableHead>ສະຖານະ</TableHead>
                    <TableHead className="text-right">
                      <span className="sr-only">ຈັດການ</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mine.map((b) => {
                    const v = vehicleOf(b.vehicleId)
                    return (
                      <TableRow
                        key={b.id}
                        tabIndex={0}
                        aria-label={`ເບິ່ງລາຍລະອຽດ ${b.id}`}
                        onClick={() => openDetails(b)}
                        onKeyDown={(e) => onRowKey(e, b)}
                        className="cursor-pointer focus-visible:bg-muted/50 focus-visible:outline-none"
                      >
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">{v?.model ?? 'ລົດຖືກລຶບແລ້ວ'}</span>
                            <span className="text-xs text-muted-foreground">
                              {v?.plate} · {b.id}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{formatRange(b.start, b.end)}</TableCell>
                        <TableCell className="max-w-48 truncate">{b.destination}</TableCell>
                        <TableCell>{b.driver}</TableCell>
                        <TableCell>
                          <StatusCell booking={b} now={now} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2" onClick={stop} onKeyDown={stop}>
                            {canEdit(b) && (
                              <Button variant="outline" size="sm" onClick={() => onEdit(b)}>
                                <Pencil data-icon="inline-start" />
                                ແກ້ໄຂ
                              </Button>
                            )}
                            {canCancel(b) && (
                              <Button variant="outline" size="sm" onClick={() => setToCancel(b)}>
                                <X data-icon="inline-start" />
                                ຍົກເລີກຄຳຮ້ອງ
                              </Button>
                            )}
                            {canReturnEarly(b, now) && (
                              <Button size="sm" onClick={() => setToReturn(b)}>
                                <Undo2 data-icon="inline-start" />
                                ສົ່ງລົດຄືນ
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            <ul className="flex flex-col gap-3 md:hidden">
              {mine.map((b) => {
                const v = vehicleOf(b.vehicleId)
                return (
                  <li
                    key={b.id}
                    tabIndex={0}
                    aria-label={`ເບິ່ງລາຍລະອຽດ ${b.id}`}
                    onClick={() => openDetails(b)}
                    onKeyDown={(e) => onRowKey(e, b)}
                    className="flex cursor-pointer flex-col gap-3 rounded-lg border p-4 transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-col">
                        <span className="font-medium">{v?.model ?? 'ລົດຖືກລຶບແລ້ວ'}</span>
                        <span className="text-xs text-muted-foreground">
                          {v?.plate} · {b.id}
                        </span>
                      </div>
                      <StatusBadge status={b.status} branch={b} />
                    </div>
                    <dl className="flex flex-col gap-1.5 text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
                        <dt className="sr-only">ວັນທີ ແລະ ເວລາ</dt>
                        <dd className="text-foreground">{formatRange(b.start, b.end)}</dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="size-4 shrink-0" aria-hidden="true" />
                        <dt className="sr-only">ຈຸດໝາຍປາຍທາງ</dt>
                        <dd>{b.destination}</dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <UserRound className="size-4 shrink-0" aria-hidden="true" />
                        <dt className="sr-only">ຜູ້ຂັບ</dt>
                        <dd>{b.driver}</dd>
                      </div>
                    </dl>
                    {b.status === 'rejected' && b.rejectionReason && (
                      <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                        <span className="font-semibold">ເຫດຜົນ: </span>
                        {b.rejectionReason}
                      </p>
                    )}
                    {b.status === 'approved' && <TripNote booking={b} now={now} />}
                    {canReturnEarly(b, now) && (
                      <Button size="sm" onClick={(e) => { e.stopPropagation(); setToReturn(b) }}>
                        <Undo2 data-icon="inline-start" />
                        ສົ່ງລົດຄືນກ່ອນກຳນົດ
                      </Button>
                    )}
                    {(canEdit(b) || canCancel(b)) && (
                      <div className="grid grid-cols-2 gap-2 empty:hidden" onClick={stop} onKeyDown={stop}>
                        {canEdit(b) && (
                          <Button variant="outline" size="sm" onClick={() => onEdit(b)}>
                            <Pencil data-icon="inline-start" />
                            ແກ້ໄຂ
                          </Button>
                        )}
                        {canCancel(b) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className={canEdit(b) ? undefined : 'col-span-2'}
                            onClick={() => setToCancel(b)}
                          >
                            <X data-icon="inline-start" />
                            ຍົກເລີກຄຳຮ້ອງ
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </CardContent>

      <BookingDetailsDialog
        booking={details}
        onClose={() => setDetailsId(null)}
        onEdit={
          details && canEdit(details)
            ? () => {
                setDetailsId(null)
                onEdit(details)
              }
            : undefined
        }
        onCancel={
          details && canCancel(details)
            ? () => {
                setDetailsId(null)
                setToCancel(details)
              }
            : undefined
        }
        onReturn={
          details && canReturnEarly(details, now)
            ? () => {
                setDetailsId(null)
                setToReturn(details)
              }
            : undefined
        }
      />

      <AlertDialog open={!!toCancel} onOpenChange={(open) => !open && setToCancel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ຍົກເລີກຄຳຮ້ອງຂໍຈອງນີ້ບໍ?</AlertDialogTitle>
            <AlertDialogDescription>
              {toCancel &&
                `${toCancel.id} · ${vehicleOf(toCancel.vehicleId)?.model ?? ''} ວັນທີ ${formatRange(toCancel.start, toCancel.end)}. ຊ່ວງເວລານີ້ຈະເປີດໃຫ້ຄົນອື່ນຈອງໄດ້.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ບໍ່ຍົກເລີກ</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (toCancel) {
                  cancelBooking(toCancel.id)
                  toast('ຍົກເລີກການຈອງແລ້ວ', { description: `${toCancel.id} ຖືກຍົກເລີກແລ້ວ.` })
                }
                setToCancel(null)
              }}
            >
              ຢືນຢັນຍົກເລີກ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toReturn} onOpenChange={(open) => !open && !returning && setToReturn(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ສົ່ງລົດຄືນກ່ອນກຳນົດບໍ?</AlertDialogTitle>
            <AlertDialogDescription>
              {toReturn &&
                `${toReturn.id} · ${vehicleOf(toReturn.vehicleId)?.model ?? ''}. ກຳນົດສົ່ງຄືນ ${formatDateTime(toReturn.end)} — ການຈອງຈະສິ້ນສຸດຕອນນີ້ (${formatDateTime(now)}) ແລະ ເວລາທີ່ເຫຼືອຈະເປີດໃຫ້ຄົນອື່ນຈອງໄດ້.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={returning}>ບໍ່ແມ່ນ</AlertDialogCancel>
            <AlertDialogAction
              disabled={returning}
              onClick={(e) => {
                e.preventDefault()
                confirmReturn()
              }}
            >
              {returning ? 'ກຳລັງບັນທຶກ…' : 'ຢືນຢັນສົ່ງລົດຄືນ'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

/** For approved trips: tells the requester they may collect the key, or that the car was returned. */
function TripNote({ booking, now }: { booking: Booking; now: Date }) {
  if (booking.returnedAt) {
    return (
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        <Undo2 className="size-3.5" aria-hidden="true" />
        ສົ່ງຄືນແລ້ວ {formatDateTime(booking.returnedAt)}
      </span>
    )
  }
  if (new Date(booking.end) <= now) return null
  return (
    <span className="flex items-center gap-1 text-xs text-success">
      <KeyRound className="size-3.5" aria-hidden="true" />
      ຮັບກະແຈລົດໄດ້
    </span>
  )
}

function StatusCell({ booking, now }: { booking: Booking; now: Date }) {
  if (booking.status === 'approved') {
    return (
      <div className="flex flex-col items-start gap-1">
        <StatusBadge status="approved" />
        <TripNote booking={booking} now={now} />
      </div>
    )
  }
  if (booking.status === 'head_approved' && booking.headApprovedByName) {
    return (
      <div className="flex flex-col items-start gap-1">
        <StatusBadge status="head_approved" />
        <span className="text-xs text-muted-foreground">ຫົວໜ້າພະແນກອະນຸມັດແລ້ວ: {booking.headApprovedByName}</span>
      </div>
    )
  }
  if (booking.status !== 'rejected' || !booking.rejectionReason) {
    return <StatusBadge status={booking.status} branch={booking} />
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <Tooltip>
        <TooltipTrigger
          render={<button type="button" className="flex items-center gap-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring" />}
          aria-label={`ຖືກປະຕິເສດ. ເຫດຜົນ: ${booking.rejectionReason}`}
        >
          <StatusBadge status="rejected" />
          <Info className="size-3.5 text-destructive" aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent className="max-w-64">{booking.rejectionReason}</TooltipContent>
      </Tooltip>
      <span className="max-w-48 truncate text-xs text-destructive">{booking.rejectionReason}</span>
    </div>
  )
}
