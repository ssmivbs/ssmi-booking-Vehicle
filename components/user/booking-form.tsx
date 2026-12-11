'use client'

import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, CalendarRange, FileText, Info, MapPin, Save, Send, Users, Wrench, X } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { useBookingStore } from '@/components/booking-store'
import { VehiclePhoto } from '@/components/vehicle-photo'
import { StatusBadge } from '@/components/status-badge'
import { DateInput } from '@/components/date-input'
import { splitNames, useStaff } from '@/components/use-staff'
import { cn } from '@/lib/utils'
import {
  type Booking,
  DEPARTMENTS,
  branchOf,
  MAX_ATTACHMENT_BYTES,
  findConflicts,
  formatRange,
  toInputValue,
  isAdminRole,
  isAwaitingApproval,
  vehicleTypeLabel,
} from '@/lib/booking-data'

const departmentItems = DEPARTMENTS.map((d) => ({ value: d, label: d }))

export interface BookingPrefill {
  vehicleId: string
  start: Date
  end: Date
}

const THREE_HOURS = 3 * 60 * 60 * 1000

export function BookingForm({
  prefill,
  editing = null,
  onSubmitted,
  onCancelEdit,
  compact = false,
}: {
  prefill: BookingPrefill | null
  /** When set, the form edits this request instead of creating a new one. */
  editing?: Booking | null
  onSubmitted: () => void
  onCancelEdit?: () => void
  /** Form only, without the side panel and card frame (for use inside a dialog). */
  compact?: boolean
}) {
  const { vehicles, bookings, now, user, addBooking, updateBooking, openAttachment } = useBookingStore()

  const [department, setDepartment] = useState<string | null>(() => {
    const d = editing?.department ?? user.department
    return (DEPARTMENTS as readonly string[]).includes(d) ? d : null
  })
  const [vehicleId, setVehicleId] = useState<string | null>(editing?.vehicleId ?? prefill?.vehicleId ?? null)
  const [start, setStart] = useState(
    editing ? toInputValue(new Date(editing.start)) : prefill ? toInputValue(prefill.start) : '',
  )
  const [end, setEnd] = useState(
    editing
      ? toInputValue(new Date(editing.end))
      : prefill
        ? toInputValue(new Date(Math.min(prefill.end.getTime(), prefill.start.getTime() + THREE_HOURS)))
        : '',
  )
  const [destination, setDestination] = useState(editing?.destination ?? '')
  const [purpose, setPurpose] = useState(editing?.purpose ?? '')
  const [driver, setDriver] = useState(editing?.driver ?? '')
  const [companions, setCompanions] = useState(editing?.companions ?? '')
  // In edit mode the request already has a PDF; a new file is only needed to replace it.
  const hasSavedFile = !!editing?.attachmentName
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null
    e.target.value = ''
    if (!f) return
    const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      setFileError('ກະລຸນາເລືອກໄຟລ໌ PDF ເທົ່ານັ້ນ.')
      return
    }
    if (f.size > MAX_ATTACHMENT_BYTES) {
      setFileError(`ໄຟລ໌ໃຫຍ່ເກີນໄປ. ຂະໜາດສູງສຸດ ${Math.round(MAX_ATTACHMENT_BYTES / 1024)} KB.`)
      return
    }
    setFileError(null)
    setFile(f)
  }

  const minDateTime = toInputValue(now)
  const vehicle = vehicles.find((v) => v.id === vehicleId)
  const startDate = start ? new Date(start) : null
  const endDate = end ? new Date(end) : null

  const startInPast = !!startDate && startDate < now
  const endBeforeStart = !!startDate && !!endDate && endDate <= startDate
  const conflicts = useMemo(
    () =>
      vehicleId && startDate && endDate && !endBeforeStart
        ? findConflicts(bookings, vehicleId, startDate, endDate, editing?.id)
        : [],
    [bookings, vehicleId, startDate, endDate, endBeforeStart, editing?.id],
  )
  const inMaintenance = vehicle?.status === 'maintenance'

  const missing = {
    department: !department,
    vehicle: !vehicleId,
    start: !start,
    end: !end,
    destination: !destination.trim(),
    purpose: !purpose.trim(),
    driver: !driver.trim(),
  }
  const hasMissing = Object.values(missing).some(Boolean)
  const blocked = startInPast || endBeforeStart || conflicts.length > 0 || inMaintenance

  // Staff of the chosen department, in the province of the chosen vehicle (or the user's own).
  const staff = useStaff()
  const staffBranch = branchOf(vehicle ?? user)
  const deptStaff = useMemo(
    () =>
      (staff ?? []).filter(
        (s) => department && s.department === department && branchOf(s) === staffBranch && s.id !== user.id,
      ),
    [staff, department, staffBranch, user.id],
  )
  const companionNames = splitNames(companions)
  function toggleCompanion(name: string) {
    const next = companionNames.includes(name)
      ? companionNames.filter((n) => n !== name)
      : [...companionNames, name]
    setCompanions(next.join(', '))
  }

  const vehicleItems = vehicles.map((v) => ({
    value: v.id,
    label: `${v.model} · ${v.plate}`,
  }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitAttempted(true)
    if (hasMissing || blocked || !vehicleId || !department || submitting) return
    const fields = {
      vehicleId,
      department,
      start: new Date(start).toISOString(),
      end: new Date(end).toISOString(),
      destination: destination.trim(),
      purpose: purpose.trim(),
      driver: driver.trim(),
      companions: companions.trim(),
    }
    setSubmitting(true)
    try {
      if (editing) {
        await updateBooking(editing.id, { ...fields, attachment: file })
        toast.success('ບັນທຶກການແກ້ໄຂແລ້ວ', {
          description:
            isAwaitingApproval(editing.status) ? `${editing.id} ຍັງລໍຖ້າການອະນຸມັດ.` : `${editing.id} ອັບເດດແລ້ວ.`,
        })
      } else {
        const booking = await addBooking({ ...fields, attachment: file })
        toast.success('ສົ່ງຄຳຮ້ອງຂໍຈອງລົດແລ້ວ', { description: `${booking.id} ກຳລັງລໍຖ້າການອະນຸມັດ.` })
      }
    } catch (err) {
      console.error(err)
      toast.error(editing ? 'ບັນທຶກການແກ້ໄຂບໍ່ສຳເລັດ' : 'ສົ່ງຄຳຮ້ອງບໍ່ສຳເລັດ', {
        description: (err as Error)?.message ?? String(err),
      })
      return
    } finally {
      setSubmitting(false)
    }
    onSubmitted()
  }

  const showMissing = (key: keyof typeof missing) => submitAttempted && missing[key]

  return (
    <div className={compact ? undefined : 'grid gap-6 lg:grid-cols-3'}>
      <Card className={compact ? 'border-0 py-0 shadow-none ring-0' : 'lg:col-span-2'}>
        <CardHeader className="border-b">
          <CardTitle className="flex flex-wrap items-center gap-2">
            {editing ? (
              <>
                ແກ້ໄຂຄຳຮ້ອງ
                <span className="rounded border bg-muted px-1.5 py-px text-xs font-medium text-muted-foreground">
                  {editing.id}
                </span>
              </>
            ) : (
              'ຟອມຂໍຈອງລົດ'
            )}
          </CardTitle>
          <CardDescription>
            {editing
              ? isAdminRole(user.role)
                ? `ຜູ້ຂໍຈອງ: ${editing.requester}. ສະຖານະຂອງຄຳຮ້ອງຈະບໍ່ປ່ຽນ.`
                : 'ແກ້ໄຂໄດ້ສະເພາະຄຳຮ້ອງທີ່ຍັງລໍຖ້າອະນຸມັດ. ເມື່ອບັນທຶກແລ້ວ ຄຳຮ້ອງຈະຍັງລໍຖ້າການອະນຸມັດຄືເກົ່າ.'
              : 'ຄຳຮ້ອງຈະຖືກພິຈາລະນາໂດຍພະແນກບໍລິຫານ. ທ່ານສາມາດເບິ່ງສະຖານະໄດ້ທີ່ແຖບ "ຕິດຕາມສະຖານະ".'}
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="flex flex-col gap-6 pt-6">
            {conflicts.length > 0 && (
              <Alert variant="destructive" role="alert">
                <AlertTriangle />
                <AlertTitle>ພົບການຈອງຊ້ອນເວລາ</AlertTitle>
                <AlertDescription>
                  <p>
                    {vehicle?.model} ({vehicle?.plate}) ມີການຈອງຊ້ອນເວລາກັນ {conflicts.length} ລາຍການໃນຊ່ວງນີ້. ກະລຸນາເລືອກເວລາ ຫຼື ລົດຄັນອື່ນ.
                  </p>
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {conflicts.map((c) => (
                      <li key={c.id} className="flex flex-wrap items-center gap-2 text-foreground">
                        <StatusBadge status={c.status} branch={c} />
                        <span className="font-medium">{formatRange(c.start, c.end)}</span>
                        <span className="text-muted-foreground">
                          · {c.requester} → {c.destination}
                        </span>
                      </li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}

            {inMaintenance && (
              <Alert variant="destructive" role="alert">
                <Wrench />
                <AlertTitle>ລົດກຳລັງສ້ອມແປງ</AlertTitle>
                <AlertDescription>
                  ລົດຄັນນີ້ງົດໃຊ້ງານຊົ່ວຄາວ (ສ້ອມແປງ). ກະລຸນາເລືອກລົດຄັນອື່ນ.
                </AlertDescription>
              </Alert>
            )}

            <FieldGroup>
              <Field data-invalid={showMissing('department') || undefined}>
                <FieldLabel htmlFor="department">ພະແນກການ</FieldLabel>
                <Select
                  items={departmentItems}
                  value={department}
                  onValueChange={(v) => setDepartment(v as string | null)}
                >
                  <SelectTrigger id="department" className="w-full" aria-invalid={showMissing('department') || undefined}>
                    <SelectValue placeholder="ເລືອກພະແນກການ" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {DEPARTMENTS.map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {showMissing('department') && <FieldError>ກະລຸນາເລືອກພະແນກການ.</FieldError>}
              </Field>

              <Field data-invalid={showMissing('vehicle') || inMaintenance || undefined}>
                <FieldLabel htmlFor="vehicle">ເລືອກລົດ</FieldLabel>
                <Select items={vehicleItems} value={vehicleId} onValueChange={(v) => setVehicleId(v as string | null)}>
                  <SelectTrigger id="vehicle" className="w-full" aria-invalid={showMissing('vehicle') || inMaintenance || undefined}>
                    <SelectValue placeholder="ເລືອກລົດຂອງຫ້ອງການ" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {vehicles.map((v) => (
                        <SelectItem key={v.id} value={v.id} disabled={v.status === 'maintenance'}>
                          <span className="flex w-full items-center justify-between gap-3">
                            <span className="flex items-center gap-2">
                              <VehiclePhoto vehicle={v} className="h-7 w-10" zoomable={false} />
                              {v.model} · {v.plate}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {v.status === 'maintenance' ? 'ສ້ອມແປງ' : `${v.seats} ບ່ອນນັ່ງ`}
                            </span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {showMissing('vehicle') && <FieldError>ກະລຸນາເລືອກລົດ.</FieldError>}
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={startInPast || showMissing('start') || undefined}>
                  <FieldLabel htmlFor="start">ວັນທີ ແລະ ເວລາເລີ່ມ</FieldLabel>
                  <DateInput
                    id="start"
                    type="datetime-local"
                    min={minDateTime}
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                    aria-invalid={startInPast || showMissing('start') || undefined}
                  />
                  {startInPast ? (
                    <FieldError>ເວລາເລີ່ມຕ້ອງບໍ່ແມ່ນເວລາທີ່ຜ່ານມາແລ້ວ.</FieldError>
                  ) : showMissing('start') ? (
                    <FieldError>ກະລຸນາໃສ່ເວລາເລີ່ມ.</FieldError>
                  ) : null}
                </Field>
                <Field data-invalid={endBeforeStart || showMissing('end') || undefined}>
                  <FieldLabel htmlFor="end">ວັນທີ ແລະ ເວລາສິ້ນສຸດ</FieldLabel>
                  <DateInput
                    id="end"
                    type="datetime-local"
                    min={start || minDateTime}
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                    aria-invalid={endBeforeStart || showMissing('end') || undefined}
                  />
                  {endBeforeStart ? (
                    <FieldError>ເວລາສິ້ນສຸດຕ້ອງຫຼັງເວລາເລີ່ມ.</FieldError>
                  ) : showMissing('end') ? (
                    <FieldError>ກະລຸນາໃສ່ເວລາສິ້ນສຸດ.</FieldError>
                  ) : null}
                </Field>
              </div>
              <p className="-mt-3 flex items-start gap-2 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                <Info className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                ບໍ່ສາມາດເລືອກວັນທີທີ່ຜ່ານມາແລ້ວ. ເວລາສິ້ນສຸດຕ້ອງຫຼັງເວລາເລີ່ມ. ລະບົບຈະກວດການຈອງຊ້ອນເວລາທັນທີ.
              </p>

              <Field data-invalid={showMissing('destination') || undefined}>
                <FieldLabel htmlFor="destination">ຈຸດໝາຍປາຍທາງ</FieldLabel>
                <Input
                  id="destination"
                  placeholder="ເຊັ່ນ: ສາຂາວັງວຽງ"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  aria-invalid={showMissing('destination') || undefined}
                />
                {showMissing('destination') && <FieldError>ກະລຸນາໃສ່ຈຸດໝາຍປາຍທາງ.</FieldError>}
              </Field>

              <Field data-invalid={showMissing('purpose') || undefined}>
                <FieldLabel htmlFor="purpose">ຈຸດປະສົງການນຳໃຊ້</FieldLabel>
                <Textarea
                  id="purpose"
                  rows={3}
                  placeholder="ອະທິບາຍຈຸດປະສົງຂອງການເດີນທາງໂດຍຫຍໍ້"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  aria-invalid={showMissing('purpose') || undefined}
                />
                {showMissing('purpose') && <FieldError>ກະລຸນາໃສ່ຈຸດປະສົງ.</FieldError>}
              </Field>

              <Field data-invalid={showMissing('driver') || undefined}>
                <FieldLabel htmlFor="driver">ຊື່ຜູ້ຂັບ</FieldLabel>
                <Input
                  id="driver"
                  placeholder="ຊື່ ແລະ ນາມສະກຸນຂອງຜູ້ຂັບ"
                  value={driver}
                  onChange={(e) => setDriver(e.target.value)}
                  aria-invalid={showMissing('driver') || undefined}
                  list="driver-staff"
                  autoComplete="off"
                />
                <datalist id="driver-staff">
                  {[user, ...deptStaff].map((s) => (
                    <option key={s.id} value={s.name} />
                  ))}
                </datalist>
                <FieldDescription>
                  ຜູ້ຂັບຕ້ອງມີໃບຂັບຂີ່ທີ່ຖືກຕ້ອງສຳລັບປະເພດລົດທີ່ເລືອກ. ພິມຊື່ ຫຼື ເລືອກຈາກລາຍຊື່ພະນັກງານຂອງພະແນກ.
                </FieldDescription>
                {showMissing('driver') && <FieldError>ກະລຸນາໃສ່ຊື່ຜູ້ຂັບ.</FieldError>}
              </Field>

              <Field>
                <FieldLabel htmlFor="companions">ພະນັກງານທີ່ໄປວຽກນອກນຳ</FieldLabel>
                <Textarea
                  id="companions"
                  rows={2}
                  placeholder="ເຊັ່ນ: ທ້າວ ກ, ນາງ ຂ"
                  value={companions}
                  onChange={(e) => setCompanions(e.target.value)}
                />
                <FieldDescription>ໃສ່ຊື່ພະນັກງານທີ່ຮ່ວມເດີນທາງ, ແຍກດ້ວຍເຄື່ອງໝາຍຈຸດ (,). ປ່ອຍຫວ່າງໄດ້ຖ້າໄປຄົນດຽວ.</FieldDescription>
                <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Users className="size-3.5" aria-hidden="true" />
                    {department ? `ພະນັກງານໃນ${department} · ແຂວງ${staffBranch}` : 'ພະນັກງານໃນພະແນກ'}
                  </span>
                  {!department ? (
                    <p className="text-xs text-muted-foreground">ເລືອກພະແນກການກ່ອນ ເພື່ອສະແດງລາຍຊື່ພະນັກງານ.</p>
                  ) : staff === null ? (
                    <p className="text-xs text-muted-foreground">ກຳລັງໂຫຼດລາຍຊື່…</p>
                  ) : deptStaff.length === 0 ? (
                    <p className="text-xs text-muted-foreground">ບໍ່ພົບພະນັກງານຄົນອື່ນໃນພະແນກນີ້.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="ເລືອກພະນັກງານທີ່ໄປນຳ">
                      {deptStaff.map((s) => {
                        const on = companionNames.includes(s.name)
                        return (
                          <button
                            key={s.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleCompanion(s.name)}
                            className={cn(
                              'rounded-full border px-3 py-1 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                              on
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'bg-background hover:bg-muted',
                            )}
                          >
                            {s.name}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </Field>

              <Field data-invalid={!!fileError || undefined}>
                <FieldLabel htmlFor="attachment">
                  ເອກະສານຢັ້ງຢືນການອອກວຽກນອກ (PDF)
                  <span className="font-normal text-muted-foreground">(ບໍ່ບັງຄັບ)</span>
                </FieldLabel>
                <input
                  ref={fileInputRef}
                  id="attachment"
                  type="file"
                  accept="application/pdf,.pdf"
                  className="sr-only"
                  onChange={handleFileChange}
                  aria-invalid={!!fileError || undefined}
                />
                {file ? (
                  <div className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm">
                    <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{Math.ceil(file.size / 1024)} KB</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setFile(null)}
                      aria-label="ລຶບໄຟລ໌"
                    >
                      <X />
                    </Button>
                  </div>
                ) : hasSavedFile && editing ? (
                  <div className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm">
                    <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <button
                      type="button"
                      className="min-w-0 flex-1 truncate text-left font-medium text-primary underline-offset-4 hover:underline"
                      onClick={() => openAttachment(editing.id)}
                    >
                      {editing.attachmentName}
                    </button>
                    <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                      ປ່ຽນໄຟລ໌
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-start border-dashed font-normal text-muted-foreground"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FileText data-icon="inline-start" />
                    ເລືອກໄຟລ໌ PDF
                  </Button>
                )}
                <FieldDescription>
                  ຖ້າມີ, ອັບໂຫຼດໜັງສືສັ່ງການ ຫຼື ເອກະສານຢັ້ງຢືນການອອກວຽກນອກ. ໄຟລ໌ PDF ຂະໜາດບໍ່ເກີນ{' '}
                  {Math.round(MAX_ATTACHMENT_BYTES / 1024)} KB.
                </FieldDescription>
                {fileError && <FieldError>{fileError}</FieldError>}
              </Field>
            </FieldGroup>
          </CardContent>

          <CardFooter className="mt-6 flex flex-col-reverse gap-3 border-t sm:flex-row sm:justify-end">
            {editing && (
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                className="w-full sm:w-auto"
                onClick={onCancelEdit}
              >
                ຍົກເລີກການແກ້ໄຂ
              </Button>
            )}
            <Button type="submit" disabled={blocked || submitting} className="w-full sm:w-auto">
              {editing ? <Save data-icon="inline-start" /> : <Send data-icon="inline-start" />}
              {submitting ? (editing ? 'ກຳລັງບັນທຶກ...' : 'ກຳລັງສົ່ງ...') : editing ? 'ບັນທຶກການແກ້ໄຂ' : 'ສົ່ງຄຳຮ້ອງ'}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <aside className={compact ? 'hidden' : 'flex flex-col gap-6'}>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">ລົດທີ່ເລືອກ</CardTitle>
          </CardHeader>
          <CardContent>
            {vehicle ? (
              <div className="flex flex-col gap-3 text-sm">
                <VehiclePhoto vehicle={vehicle} className="aspect-video w-full" />
                <div className="flex flex-col gap-1">
                  <span className="font-semibold">{vehicle.model}</span>
                  <span className="w-fit rounded border bg-muted px-1.5 py-px text-xs font-medium">{vehicle.plate}</span>
                </div>
                <Separator />
                <dl className="grid grid-cols-2 gap-2 text-muted-foreground">
                  <dt className="flex items-center gap-1.5">
                    <Users className="size-3.5" aria-hidden="true" /> ບ່ອນນັ່ງ
                  </dt>
                  <dd className="text-right font-medium text-foreground">{vehicle.seats}</dd>
                  <dt>ປະເພດ</dt>
                  <dd className="text-right font-medium text-foreground">{vehicleTypeLabel(vehicle.type)}</dd>
                  <dt className="flex items-center gap-1.5">
                    <CalendarRange className="size-3.5" aria-hidden="true" /> ຊ່ວງເວລາ
                  </dt>
                  <dd className="text-right font-medium text-foreground">
                    {startDate && endDate && !endBeforeStart ? formatRange(start, end) : '—'}
                  </dd>
                </dl>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">ຍັງບໍ່ໄດ້ເລືອກລົດ.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">ຂໍ້ແນະນຳການຈອງ</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-4 text-base leading-relaxed text-foreground">
              <li className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <MapPin className="size-5" aria-hidden="true" />
                </span>
                <span>
                  ການເດີນທາງໄປ<strong className="font-semibold">ຕ່າງແຂວງ</strong>ຕ້ອງແຈ້ງລ່ວງໜ້າ{' '}
                  <strong className="font-semibold text-primary">2 ວັນລັດຖະການ</strong> ແລະ ມີໜັງສືສະເໜີ ຫຼື
                  ແຜນອອກວຽກນອກຕິດຄັດເປັນ <strong className="font-semibold text-primary">PDF</strong>.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <CalendarRange className="size-5" aria-hidden="true" />
                </span>
                <span>
                  ສົ່ງລົດຄືນ<strong className="font-semibold">ຕາມເວລາສິ້ນສຸດ</strong>ທີ່ຈອງໄວ້ ແລະ ນ້ຳມັນຕ້ອງ
                  <strong className="font-semibold text-primary">ເກີນ 50%</strong>.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Info className="size-5" aria-hidden="true" />
                </span>
                <span>
                  ຄຳຮ້ອງທີ່ລໍຖ້າອະນຸມັດ ສາມາດ<strong className="font-semibold">ຍົກເລີກໄດ້ທຸກເວລາ</strong>
                  ກ່ອນເລີ່ມເດີນທາງ.
                </span>
              </li>
            </ul>
          </CardContent>
        </Card>
      </aside>
    </div>
  )
}
