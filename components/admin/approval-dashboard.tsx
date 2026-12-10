'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, Check, FileText, Inbox, Pencil, X } from 'lucide-react'
import { EditBookingDialog, adminCanEdit } from './edit-booking-dialog'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useBookingStore } from '@/components/booking-store'
import { StatusBadge } from '@/components/status-badge'
import {
  type Booking,
  canFinalApprove,
  canHeadApprove,
  findConflicts,
  formatRange,
  isSuperAdmin,
} from '@/lib/booking-data'

const initials = (name: string) =>
  name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

export function ApprovalDashboard() {
  const { bookings, vehicles, now, user, approveBooking, rejectBooking, openAttachment } = useBookingStore()
  const [rejecting, setRejecting] = useState<Booking | null>(null)
  const [editing, setEditing] = useState<Booking | null>(null)
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)

  // Only the requests this user may act on: department heads see step 1 for their own
  // department, province managers see step 2, the superadmin sees both.
  const pending = bookings
    .filter((b) => canHeadApprove(user, b) || canFinalApprove(user, b))
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
  const waitingElsewhere = bookings.filter(
    (b) => (b.status === 'pending' || b.status === 'head_approved') && !pending.includes(b),
  ).length
  const scopeHint = isSuperAdmin(user.role)
    ? 'ທ່ານອະນຸມັດໄດ້ທັງຂັ້ນຕອນທີ 1 (ແທນຫົວໜ້າພະແນກ) ແລະ ຂັ້ນຕອນທີ 2 (ຢືນຢັນສຸດທ້າຍ).'
    : user.role === 'manager'
      ? 'ຄຳຮ້ອງທີ່ຫົວໜ້າພະແນກອະນຸມັດແລ້ວ ລໍຖ້າທ່ານຢືນຢັນສຸດທ້າຍ ກ່ອນມອບກະແຈລົດ.'
      : `ຄຳຮ້ອງຂອງ${user.department || 'ພະແນກທ່ານ'} ລໍຖ້າທ່ານອະນຸມັດ (ຂັ້ນຕອນທີ 1). ຈາກນັ້ນຈະສົ່ງໃຫ້ຜູ້ດູແລລະບົບຢືນຢັນ.`

  const vehicleOf = (id: string) => vehicles.find((v) => v.id === id)
  const approvedConflicts = (b: Booking) =>
    findConflicts(bookings, b.vehicleId, new Date(b.start), new Date(b.end), b.id).filter(
      (c) => c.status === 'approved',
    )

  function approve(b: Booking) {
    approveBooking(b)
    if (b.status === 'pending') {
      toast.success(`ອະນຸມັດ ${b.id} ແລ້ວ (ຂັ້ນຕອນທີ 1)`, { description: 'ສົ່ງຕໍ່ໃຫ້ຜູ້ດູແລລະບົບຢືນຢັນແລ້ວ.' })
    } else {
      toast.success(`ອະນຸມັດ ${b.id} ແລ້ວ`, { description: `${b.requester} ສາມາດຮັບກະແຈລົດໄດ້.` })
    }
  }

  function openReject(b: Booking) {
    setRejecting(b)
    setReason('')
    setTouched(false)
  }

  function confirmReject() {
    setTouched(true)
    if (!rejecting || !reason.trim()) return
    rejectBooking(rejecting.id, reason.trim())
    toast(`ປະຕິເສດ ${rejecting.id} ແລ້ວ`, { description: 'ຜູ້ຂໍຈອງຈະເຫັນເຫດຜົນຂອງທ່ານ.' })
    setRejecting(null)
  }

  const reasonInvalid = touched && !reason.trim()

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex flex-wrap items-center gap-2">
          ຄຳຮ້ອງລໍຖ້າອະນຸມັດ
          <Badge variant="secondary">{pending.length}</Badge>
        </CardTitle>
        <CardDescription>
          {scopeHint} ລຽງຕາມເວລາເລີ່ມເດີນທາງ. ຄຳຮ້ອງທີ່ຊ້ອນເວລາກັບການເດີນທາງທີ່ອະນຸມັດແລ້ວຈະຖືກໝາຍໄວ້.
          {waitingElsewhere > 0 && ` ມີອີກ ${waitingElsewhere} ຄຳຮ້ອງທີ່ລໍຜູ້ອະນຸມັດຄົນອື່ນ.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {pending.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Inbox />
              </EmptyMedia>
              <EmptyTitle>ພິຈາລະນາຄົບແລ້ວ</EmptyTitle>
              <EmptyDescription>ບໍ່ມີຄຳຮ້ອງຂໍຈອງທີ່ລໍຖ້າພິຈາລະນາ.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <div className="hidden overflow-hidden rounded-lg border xl:block">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>ຜູ້ຂໍຈອງ</TableHead>
                    <TableHead>ລົດ</TableHead>
                    <TableHead>ວັນທີ / ເວລາ</TableHead>
                    <TableHead>ຈຸດໝາຍປາຍທາງ</TableHead>
                    <TableHead>ຈຸດປະສົງ</TableHead>
                    <TableHead>ຜູ້ຂັບ</TableHead>
                    <TableHead>ຂັ້ນຕອນ</TableHead>
                    <TableHead className="text-right">ຈັດການ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pending.map((b) => {
                    const v = vehicleOf(b.vehicleId)
                    const conflicts = approvedConflicts(b)
                    return (
                      <TableRow key={b.id}>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Avatar className="size-8">
                              <AvatarFallback className="text-xs">{initials(b.requester)}</AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col">
                              <span className="font-medium">{b.requester}</span>
                              <span className="text-xs text-muted-foreground">{b.department}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">{v?.model}</span>
                            <span className="text-xs text-muted-foreground">{v?.plate}</span>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            {formatRange(b.start, b.end)}
                            {conflicts.length > 0 && <ConflictFlag count={conflicts.length} />}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-40 truncate">{b.destination}</TableCell>
                        <TableCell className="max-w-48">
                          <span className="line-clamp-2 whitespace-normal text-muted-foreground">{b.purpose}</span>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            {b.driver}
                            {b.companions && (
                              <span className="text-xs text-muted-foreground">ໄປນຳ: {b.companions}</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <StepCell booking={b} />
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            {b.attachmentName && (
                              <Button
                                size="sm"
                                variant="outline"
                                title={b.attachmentName}
                                onClick={() => openAttachment(b.id)}
                              >
                                <FileText data-icon="inline-start" />
                                PDF
                              </Button>
                            )}
                            {adminCanEdit(b, now) && (
                              <Button size="sm" variant="outline" onClick={() => setEditing(b)}>
                                <Pencil data-icon="inline-start" />
                                ແກ້ໄຂ
                              </Button>
                            )}
                            <Button size="sm" className="bg-success text-success-foreground hover:bg-success/85" onClick={() => approve(b)}>
                              <Check data-icon="inline-start" />
                              {approveLabel(b)}
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => openReject(b)}>
                              <X data-icon="inline-start" />
                              ປະຕິເສດ
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
              {pending.map((b) => {
                const v = vehicleOf(b.vehicleId)
                const conflicts = approvedConflicts(b)
                return (
                  <li key={b.id} className="flex flex-col gap-3 rounded-lg border p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-9">
                          <AvatarFallback className="text-xs">{initials(b.requester)}</AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col">
                          <span className="font-medium">{b.requester}</span>
                          <span className="text-xs text-muted-foreground">{b.department}</span>
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground">{b.id}</span>
                    </div>
                    <StepCell booking={b} />
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
                      <dt className="text-muted-foreground">ລົດ</dt>
                      <dd className="font-medium">
                        {v?.model} · {v?.plate}
                      </dd>
                      <dt className="text-muted-foreground">ເວລາ</dt>
                      <dd>{formatRange(b.start, b.end)}</dd>
                      <dt className="text-muted-foreground">ໄປ</dt>
                      <dd>{b.destination}</dd>
                      <dt className="text-muted-foreground">ຈຸດປະສົງ</dt>
                      <dd>{b.purpose}</dd>
                      <dt className="text-muted-foreground">ຜູ້ຂັບ</dt>
                      <dd>{b.driver}</dd>
                      {b.companions && (
                        <>
                          <dt className="text-muted-foreground">ໄປນຳ</dt>
                          <dd>{b.companions}</dd>
                        </>
                      )}
                    </dl>
                    {conflicts.length > 0 && <ConflictFlag count={conflicts.length} />}
                    {b.attachmentName && (
                      <Button variant="outline" onClick={() => openAttachment(b.id)}>
                        <FileText data-icon="inline-start" />
                        <span className="truncate">{b.attachmentName}</span>
                      </Button>
                    )}
                    {adminCanEdit(b, now) && (
                      <Button variant="outline" onClick={() => setEditing(b)}>
                        <Pencil data-icon="inline-start" />
                        ແກ້ໄຂຄຳຮ້ອງ
                      </Button>
                    )}
                    <div className="mt-auto grid grid-cols-2 gap-2">
                      <Button className="bg-success text-success-foreground hover:bg-success/85" onClick={() => approve(b)}>
                        <Check data-icon="inline-start" />
                        {approveLabel(b)}
                      </Button>
                      <Button variant="destructive" onClick={() => openReject(b)}>
                        <X data-icon="inline-start" />
                        ປະຕິເສດ
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </CardContent>

      <Dialog open={!!rejecting} onOpenChange={(open) => !open && setRejecting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>ປະຕິເສດຄຳຮ້ອງຂໍຈອງ</DialogTitle>
            <DialogDescription>
              {rejecting &&
                `${rejecting.id} · ${rejecting.requester} (${rejecting.department}) — ${vehicleOf(rejecting.vehicleId)?.model}, ${formatRange(rejecting.start, rejecting.end)}`}
            </DialogDescription>
          </DialogHeader>
          <Field data-invalid={reasonInvalid || undefined}>
            <FieldLabel htmlFor="reject-reason">ເຫດຜົນການປະຕິເສດ</FieldLabel>
            <Textarea
              id="reject-reason"
              rows={4}
              autoFocus
              placeholder="ເຊັ່ນ: ລົດຖືກຈອງໄວ້ສຳລັບການຢ້ຽມຢາມຂອງຜູ້ບໍລິຫານ. ກະລຸນາເລືອກວັນອື່ນ."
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
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>ຍົກເລີກ</DialogClose>
            <Button variant="destructive" onClick={confirmReject} disabled={touched && !reason.trim()}>
              ຢືນຢັນການປະຕິເສດ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <EditBookingDialog booking={editing} onClose={() => setEditing(null)} />
    </Card>
  )
}

const approveLabel = (b: Booking) => (b.status === 'pending' ? 'ອະນຸມັດ' : 'ຢືນຢັນ · ມອບກະແຈ')

function StepCell({ booking }: { booking: Booking }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <StatusBadge status={booking.status} branch={booking} />
      {booking.status === 'head_approved' && booking.headApprovedByName && (
        <span className="text-xs text-muted-foreground">ຫົວໜ້າພະແນກ: {booking.headApprovedByName}</span>
      )}
    </div>
  )
}

function ConflictFlag({ count }: { count: number }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            className="flex w-fit items-center gap-1 rounded-md bg-destructive/10 px-1.5 py-0.5 text-xs font-medium text-destructive outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        }
      >
        <AlertTriangle className="size-3" aria-hidden="true" />
        ຊ້ອນກັບ {count} ລາຍການທີ່ອະນຸມັດແລ້ວ
      </TooltipTrigger>
      <TooltipContent>ຖ້າອະນຸມັດ, ລົດຄັນນີ້ຈະຖືກຈອງຊ້ອນກັນ.</TooltipContent>
    </Tooltip>
  )
}
