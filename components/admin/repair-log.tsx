'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'
import { CheckCircle2, FileSpreadsheet, FilterX, Pencil, Plus, Trash2, Wrench } from 'lucide-react'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { DateInput } from '@/components/date-input'
import { useBookingStore } from '@/components/booking-store'
import { db } from '@/lib/firebase'
import {
  ALL_BRANCHES,
  branchOf,
  canManageRepairs,
  formatDate,
  formatDateTime,
  toDateInputValue,
  type VehicleRepair,
} from '@/lib/booking-data'

type Draft = {
  id?: string
  vehicleId: string
  issue: string
  location: string
  startDate: string
  endDate: string
  /** Also switch the vehicle to "maintenance" when saving. */
  markMaintenance: boolean
}

const showDate = (d: string) => (d ? formatDate(`${d}T00:00:00`) : '')

/** Whole days from start to end, counting both days. */
function repairDays(r: Pick<VehicleRepair, 'startDate' | 'endDate'>) {
  if (!r.startDate || !r.endDate) return null
  const ms = new Date(`${r.endDate}T00:00:00`).getTime() - new Date(`${r.startDate}T00:00:00`).getTime()
  return Math.round(ms / 86_400_000) + 1
}

function isOngoing(r: VehicleRepair, today: string) {
  return !r.completed && r.startDate <= today && (!r.endDate || r.endDate >= today)
}

export function RepairLog({
  requestedVehicleId,
  onRequestHandled,
}: {
  /** Set by the vehicle table's wrench button to open the form for that vehicle. */
  requestedVehicleId: string | null
  onRequestHandled: () => void
}) {
  const { vehicles, user, branch, updateVehicle } = useBookingStore()
  const canEdit = canManageRepairs(user)
  const today = toDateInputValue(new Date())

  const [repairs, setRepairs] = useState<VehicleRepair[] | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toDelete, setToDelete] = useState<VehicleRepair | null>(null)
  const [toComplete, setToComplete] = useState<VehicleRepair | null>(null)
  const [restoreAvailable, setRestoreAvailable] = useState(true)
  const [completing, setCompleting] = useState(false)
  const [exporting, setExporting] = useState(false)

  const [vehicleFilter, setVehicleFilter] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  useEffect(() => {
    return onSnapshot(
      query(collection(db, 'vehicleRepairs'), orderBy('startDate', 'desc')),
      (snap) =>
        setRepairs(
          snap.docs.map((d) => {
            const x = d.data()
            return {
              id: d.id,
              vehicleId: x.vehicleId ?? '',
              plate: x.plate ?? '',
              model: x.model ?? '',
              issue: x.issue ?? '',
              location: x.location ?? '',
              startDate: x.startDate ?? '',
              endDate: x.endDate ?? '',
              createdBy: x.createdBy ?? '',
              createdByName: x.createdByName ?? '',
              ...(x.branch !== undefined ? { branch: x.branch } : {}),
              completed: x.completed === true,
            }
          }),
        ),
      (err) => {
        console.error(err)
        toast.error('ໂຫຼດຂໍ້ມູນການສ້ອມແປງບໍ່ສຳເລັດ', { description: err.message })
        setRepairs([])
      },
    )
  }, [])

  function openForm(r?: VehicleRepair, vehicleId?: string) {
    setDraft(
      r
        ? {
            id: r.id,
            vehicleId: r.vehicleId,
            issue: r.issue,
            location: r.location,
            startDate: r.startDate,
            endDate: r.endDate,
            markMaintenance: false,
          }
        : {
            vehicleId: vehicleId ?? '',
            issue: '',
            location: '',
            startDate: today,
            endDate: '',
            markMaintenance: true,
          },
    )
    setTouched(false)
  }

  useEffect(() => {
    if (!requestedVehicleId) return
    if (canEdit) openForm(undefined, requestedVehicleId)
    onRequestHandled()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedVehicleId])

  const vehicleItems = vehicles.map((v) => ({
    value: v.id,
    label: `${v.plate} · ${v.model}`,
  }))
  const filterItems = [{ value: 'all', label: 'ລົດທຸກຄັນ' }, ...vehicleItems]

  const errors = draft && {
    vehicle: !draft.vehicleId,
    issue: !draft.issue.trim(),
    location: !draft.location.trim(),
    startDate: !draft.startDate,
    endDate: !!draft.endDate && !!draft.startDate && draft.endDate < draft.startDate,
  }
  const hasErrors = !!errors && Object.values(errors).some(Boolean)

  async function save() {
    setTouched(true)
    if (!draft || hasErrors) return
    const v = vehicles.find((x) => x.id === draft.vehicleId)
    if (!v) return
    const data = {
      vehicleId: v.id,
      branch: branchOf(v),
      plate: v.plate,
      model: v.model,
      issue: draft.issue.trim(),
      location: draft.location.trim(),
      startDate: draft.startDate,
      endDate: draft.endDate,
    }
    setSaving(true)
    try {
      if (draft.id) {
        await updateDoc(doc(db, 'vehicleRepairs', draft.id), {
          ...data,
          updatedAt: serverTimestamp(),
        })
        toast.success('ອັບເດດຂໍ້ມູນການສ້ອມແປງແລ້ວ', {
          description: `${v.model} · ${v.plate}`,
        })
      } else {
        await addDoc(collection(db, 'vehicleRepairs'), {
          ...data,
          createdBy: user.id,
          createdByName: user.name,
          createdAt: serverTimestamp(),
        })
        toast.success('ບັນທຶກການສ້ອມແປງແລ້ວ', {
          description: `${v.model} · ${v.plate}`,
        })
      }
      if (draft.markMaintenance && v.status !== 'maintenance') updateVehicle({ ...v, status: 'maintenance' })
      setDraft(null)
    } catch (err) {
      console.error(err)
      toast.error('ບັນທຶກບໍ່ສຳເລັດ', {
        description: (err as Error)?.message ?? String(err),
      })
    } finally {
      setSaving(false)
    }
  }

  function askComplete(r: VehicleRepair) {
    setRestoreAvailable(true)
    setToComplete(r)
  }

  /** Ends the repair today, also when that is earlier than the planned end date. */
  async function complete() {
    if (!toComplete) return
    const r = toComplete
    setCompleting(true)
    try {
      await updateDoc(doc(db, 'vehicleRepairs', r.id), {
        endDate: today,
        completed: true,
        completedBy: user.id,
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      const v = vehicles.find((x) => x.id === r.vehicleId)
      if (restoreAvailable && v && v.status !== 'available') updateVehicle({ ...v, status: 'available' })
      toast.success('ສ້ອມແປງສຳເລັດແລ້ວ', {
        description: `${r.model} · ${r.plate}${restoreAvailable && v ? ' — ພ້ອມໃຊ້ງານ' : ''}`,
      })
      setToComplete(null)
    } catch (err) {
      console.error(err)
      toast.error('ບັນທຶກບໍ່ສຳເລັດ', { description: (err as Error)?.message ?? String(err) })
    } finally {
      setCompleting(false)
    }
  }

  async function remove() {
    if (!toDelete) return
    try {
      await deleteDoc(doc(db, 'vehicleRepairs', toDelete.id))
      toast(`ລຶບລາຍການສ້ອມແປງ ${toDelete.plate} ແລ້ວ`)
    } catch (err) {
      console.error(err)
      toast.error('ລຶບບໍ່ສຳເລັດ', {
        description: (err as Error)?.message ?? String(err),
      })
    }
    setToDelete(null)
  }

  const rangeInvalid = !!from && !!to && to < from
  const rows = (repairs ?? [])
    .filter((r) => branch === ALL_BRANCHES || branchOf(r) === branch)
    .filter((r) => vehicleFilter === 'all' || r.vehicleId === vehicleFilter)
    // A repair is in range if it overlaps it; one without an end date is still open.
    .filter((r) => rangeInvalid || !from || !r.endDate || r.endDate >= from)
    .filter((r) => rangeInvalid || !to || r.startDate <= to)
  const hasFilters = vehicleFilter !== 'all' || !!from || !!to

  async function exportExcel() {
    setExporting(true)
    try {
      const ExcelJS = (await import('exceljs')).default
      const wb = new ExcelJS.Workbook()
      wb.created = new Date()
      const ws = wb.addWorksheet('ການສ້ອມແປງລົດ', {
        views: [{ state: 'frozen', ySplit: 4 }],
        pageSetup: {
          orientation: 'landscape',
          paperSize: 9,
          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 0,
        },
      })
      const FONT = 'Phetsarath OT'
      const columns: { header: string; width: number; center?: boolean }[] = [
        { header: 'ລຳດັບ', width: 7, center: true },
        { header: 'ທະບຽນລົດ', width: 14, center: true },
        { header: 'ຊື່ລົດ', width: 24 },
        { header: 'ແຂວງ', width: 18, center: true },
        { header: 'ລົດເປັນຫຍັງ', width: 40 },
        { header: 'ສະຖານທີ່ສ້ອມແປງ', width: 30 },
        { header: 'ວັນທີສ້ອມແປງ', width: 15, center: true },
        { header: 'ວັນທີສິ້ນສຸດ', width: 15, center: true },
        { header: 'ຈຳນວນວັນ', width: 11, center: true },
        { header: 'ສະຖານະ', width: 16, center: true },
        { header: 'ຜູ້ບັນທຶກ', width: 22 },
      ]
      ws.columns = columns.map((c) => ({ width: c.width }))
      const last = columns.length

      ws.mergeCells(1, 1, 1, last)
      const title = ws.getCell(1, 1)
      title.value = 'ລາຍງານການສ້ອມແປງລົດ'
      title.font = {
        name: FONT,
        size: 16,
        bold: true,
        color: { argb: 'FF1F3864' },
      }
      title.alignment = { horizontal: 'center', vertical: 'middle' }
      ws.getRow(1).height = 30

      const vehicleLabel = filterItems.find((p) => p.value === vehicleFilter)?.label ?? ''
      const dateLabel = from || to ? `${from ? showDate(from) : '…'} – ${to ? showDate(to) : '…'}` : 'ທຸກວັນທີ'
      ws.mergeCells(2, 1, 2, last)
      const sub = ws.getCell(2, 1)
      sub.value = `ແຂວງ: ${branch === ALL_BRANCHES ? 'ທຸກແຂວງ' : branch}   |   ລົດ: ${vehicleLabel}   |   ວັນທີ: ${dateLabel}   |   ຈຳນວນ: ${rows.length} ລາຍການ   |   ສົ່ງອອກເມື່ອ: ${formatDateTime(new Date())}`
      sub.font = {
        name: FONT,
        size: 10,
        italic: true,
        color: { argb: 'FF595959' },
      }
      sub.alignment = { horizontal: 'center', vertical: 'middle' }

      const side = { style: 'thin' as const, color: { argb: 'FFBFBFBF' } }
      const border = { top: side, left: side, bottom: side, right: side }

      const header = ws.getRow(4)
      columns.forEach((c, i) => {
        const cell = header.getCell(i + 1)
        cell.value = c.header
        cell.font = {
          name: FONT,
          size: 11,
          bold: true,
          color: { argb: 'FFFFFFFF' },
        }
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF1F4E78' },
        }
        cell.alignment = {
          horizontal: 'center',
          vertical: 'middle',
          wrapText: true,
        }
        cell.border = border
      })
      header.height = 28

      rows.forEach((r, idx) => {
        const row = ws.getRow(5 + idx)
        const values = [
          idx + 1,
          r.plate,
          r.model,
          branchOf(r),
          r.issue,
          r.location,
          showDate(r.startDate),
          r.endDate ? showDate(r.endDate) : 'ຍັງບໍ່ສິ້ນສຸດ',
          repairDays(r) ?? '',
          r.completed || (r.endDate && r.endDate < today)
            ? 'ສຳເລັດແລ້ວ'
            : r.startDate > today
              ? 'ລໍຖ້າສ້ອມແປງ'
              : 'ກຳລັງສ້ອມແປງ',
          r.createdByName,
        ]
        values.forEach((val, i) => {
          const cell = row.getCell(i + 1)
          cell.value = val
          cell.font = { name: FONT, size: 10 }
          cell.alignment = {
            horizontal: columns[i].center ? 'center' : 'left',
            vertical: 'middle',
            wrapText: true,
          }
          cell.border = border
          if (idx % 2 === 1)
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFF2F6FC' },
            }
        })
        row.height = 22
      })

      ws.autoFilter = {
        from: { row: 4, column: 1 },
        to: { row: 4 + rows.length, column: last },
      }
      ws.pageSetup.printTitlesRow = '4:4'

      const buffer = await wb.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `vehicle-repairs-${today}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('ສົ່ງອອກ Excel ແລ້ວ', {
        description: `ດາວໂຫຼດ ${rows.length} ລາຍການແລ້ວ.`,
      })
    } catch (err) {
      console.error(err)
      toast.error('ສົ່ງອອກ Excel ບໍ່ສຳເລັດ', { description: 'ກະລຸນາລອງໃໝ່ອີກຄັ້ງ.' })
    } finally {
      setExporting(false)
    }
  }

  const show = (k: keyof NonNullable<typeof errors>) => touched && !!errors?.[k]

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2">
          <Wrench className="size-4 text-primary" aria-hidden="true" />
          ບັນທຶກການສ້ອມແປງລົດ
        </CardTitle>
        <CardDescription>
          {canEdit
            ? 'ບັນທຶກທຸກຄັ້ງທີ່ນຳລົດອອກໄປສ້ອມແປງ ແລະ ສົ່ງອອກເປັນລາຍງານ Excel.'
            : 'ສະເພາະພະແນກບໍລິຫານ ແລະ ຜູ້ດູແລລະບົບເທົ່ານັ້ນທີ່ບັນທຶກໄດ້.'}
        </CardDescription>
        <CardAction>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportExcel} disabled={rows.length === 0 || exporting}>
              <FileSpreadsheet data-icon="inline-start" />
              <span className="hidden sm:inline">{exporting ? 'ກຳລັງສົ່ງອອກ…' : 'ສົ່ງອອກລາຍງານ Excel'}</span>
              <span className="sm:hidden">Excel</span>
            </Button>
            {canEdit && (
              <Button onClick={() => openForm()} disabled={vehicles.length === 0}>
                <Plus data-icon="inline-start" />
                <span className="hidden sm:inline">ບັນທຶກການສ້ອມແປງ</span>
                <span className="sm:hidden">ບັນທຶກ</span>
              </Button>
            )}
          </div>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto] lg:items-end">
          <Field>
            <FieldLabel htmlFor="r-vehicle">ລົດ</FieldLabel>
            <Select
              items={filterItems}
              value={vehicleFilter}
              onValueChange={(v) => setVehicleFilter((v as string) ?? 'all')}
            >
              <SelectTrigger id="r-vehicle" className="w-full bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {filterItems.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="r-from">ຕັ້ງແຕ່ວັນທີ</FieldLabel>
            <DateInput
              id="r-from"
              type="date"
              className="bg-background"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field data-invalid={rangeInvalid || undefined}>
            <FieldLabel htmlFor="r-to">ເຖິງວັນທີ</FieldLabel>
            <DateInput
              id="r-to"
              type="date"
              className="bg-background"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
              aria-invalid={rangeInvalid || undefined}
            />
          </Field>
          <Button
            variant="ghost"
            disabled={!hasFilters}
            onClick={() => {
              setVehicleFilter('all')
              setFrom('')
              setTo('')
            }}
          >
            <FilterX data-icon="inline-start" />
            ລ້າງຕົວກັ່ນຕອງ
          </Button>
        </div>
        {rangeInvalid && <p className="text-xs text-destructive">ວັນທີສິ້ນສຸດຕ້ອງບໍ່ກ່ອນວັນທີເລີ່ມ. ລະບົບຈະບໍ່ກັ່ນຕອງຕາມວັນທີ.</p>}

        {repairs === null ? (
          <Skeleton className="h-24 w-full" />
        ) : rows.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Wrench />
              </EmptyMedia>
              <EmptyTitle>{repairs.length === 0 ? 'ຍັງບໍ່ມີການບັນທຶກການສ້ອມແປງ' : 'ບໍ່ພົບລາຍການທີ່ກົງກັນ'}</EmptyTitle>
              <EmptyDescription>
                {repairs.length === 0 ? 'ກົດ "ບັນທຶກການສ້ອມແປງ" ເມື່ອນຳລົດອອກໄປສ້ອມແປງ.' : 'ລອງປ່ຽນ ຫຼື ລ້າງຕົວກັ່ນຕອງ.'}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="w-12 text-center">#</TableHead>
                  <TableHead>ຊື່ລົດ</TableHead>
                  <TableHead>ລົດເປັນຫຍັງ</TableHead>
                  <TableHead>ສະຖານທີ່ສ້ອມແປງ</TableHead>
                  <TableHead>ວັນທີສ້ອມແປງ</TableHead>
                  <TableHead>ວັນທີສິ້ນສຸດ</TableHead>
                  <TableHead className="hidden lg:table-cell">ຜູ້ບັນທຶກ</TableHead>
                  {canEdit && (
                    <TableHead className="text-right">
                      <span className="sr-only">ຈັດການ</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r, i) => {
                  const days = repairDays(r)
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="text-center tabular-nums text-muted-foreground">{i + 1}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{r.model}</span>
                          <span className="text-xs text-muted-foreground">{r.plate}</span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-64 whitespace-normal">{r.issue}</TableCell>
                      <TableCell className="max-w-48 whitespace-normal">{r.location}</TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">{showDate(r.startDate)}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {r.endDate ? (
                          <div className="flex flex-col">
                            <span className="tabular-nums">{showDate(r.endDate)}</span>
                            {days && <span className="text-xs text-muted-foreground">{days} ວັນ</span>}
                          </div>
                        ) : (
                          <Badge variant="outline" className="border-warning bg-warning/15 text-warning-foreground">
                            ຍັງບໍ່ສິ້ນສຸດ
                          </Badge>
                        )}
                        {r.completed && (
                          <Badge variant="outline" className="mt-1 border-success bg-success/15 text-success">
                            <CheckCircle2 data-icon="inline-start" />
                            ສຳເລັດແລ້ວ
                          </Badge>
                        )}
                        {r.endDate && isOngoing(r, today) && (
                          <Badge
                            variant="outline"
                            className="mt-1 border-warning bg-warning/15 text-warning-foreground"
                          >
                            ກຳລັງສ້ອມແປງ
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{r.createdByName}</TableCell>
                      {canEdit && (
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            {!r.completed && r.startDate <= today && (!r.endDate || r.endDate >= today) && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="mr-1 border-success/30 bg-success/15 text-success hover:bg-success/25 hover:text-success"
                                onClick={() => askComplete(r)}
                              >
                                <CheckCircle2 data-icon="inline-start" />
                                ສຳເລັດແລ້ວ
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openForm(r)}
                              aria-label={`ແກ້ໄຂ ${r.plate}`}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setToDelete(r)}
                              aria-label={`ລຶບ ${r.plate}`}
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <Dialog open={!!draft} onOpenChange={(open) => !open && !saving && setDraft(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft?.id ? 'ແກ້ໄຂການສ້ອມແປງ' : 'ບັນທຶກການນຳລົດໄປສ້ອມແປງ'}</DialogTitle>
            <DialogDescription>ກອກລາຍລະອຽດການສ້ອມແປງລົດ. ວັນທີສິ້ນສຸດສາມາດກອກພາຍຫຼັງໄດ້.</DialogDescription>
          </DialogHeader>
          {draft && (
            <form
              id="repair-form"
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                save()
              }}
            >
              <FieldGroup>
                <Field data-invalid={show('vehicle') || undefined}>
                  <FieldLabel htmlFor="repair-vehicle">ຊື່ລົດ</FieldLabel>
                  <Select
                    items={vehicleItems}
                    value={draft.vehicleId || null}
                    onValueChange={(v) => v && setDraft({ ...draft, vehicleId: v as string })}
                  >
                    <SelectTrigger id="repair-vehicle" className="w-full" aria-invalid={show('vehicle') || undefined}>
                      <SelectValue placeholder="ເລືອກລົດ" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {vehicleItems.map((v) => (
                          <SelectItem key={v.value} value={v.value}>
                            {v.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {show('vehicle') && <FieldError>ກະລຸນາເລືອກລົດ.</FieldError>}
                </Field>
                <Field data-invalid={show('issue') || undefined}>
                  <FieldLabel htmlFor="repair-issue">ລົດເປັນຫຍັງ</FieldLabel>
                  <Textarea
                    id="repair-issue"
                    rows={3}
                    placeholder="ເຊັ່ນ: ເບຣກມີສຽງດັງ, ປ່ຽນນ້ຳມັນເຄື່ອງ"
                    value={draft.issue}
                    onChange={(e) => setDraft({ ...draft, issue: e.target.value })}
                    aria-invalid={show('issue') || undefined}
                  />
                  {show('issue') && <FieldError>ກະລຸນາລະບຸອາການ ຫຼື ສິ່ງທີ່ຕ້ອງສ້ອມແປງ.</FieldError>}
                </Field>
                <Field data-invalid={show('location') || undefined}>
                  <FieldLabel htmlFor="repair-location">ສະຖານທີ່ສ້ອມແປງ</FieldLabel>
                  <Input
                    id="repair-location"
                    placeholder="ຊື່ອູ່ ຫຼື ສູນບໍລິການ"
                    value={draft.location}
                    onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                    aria-invalid={show('location') || undefined}
                  />
                  {show('location') && <FieldError>ກະລຸນາໃສ່ສະຖານທີ່ສ້ອມແປງ.</FieldError>}
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field data-invalid={show('startDate') || undefined}>
                    <FieldLabel htmlFor="repair-start">ວັນທີສ້ອມແປງ</FieldLabel>
                    <DateInput
                      id="repair-start"
                      type="date"
                      value={draft.startDate}
                      max={draft.endDate || undefined}
                      onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                      aria-invalid={show('startDate') || undefined}
                    />
                    {show('startDate') && <FieldError>ກະລຸນາເລືອກວັນທີ.</FieldError>}
                  </Field>
                  <Field data-invalid={show('endDate') || undefined}>
                    <FieldLabel htmlFor="repair-end">ວັນທີສິ້ນສຸດການສ້ອມແປງ</FieldLabel>
                    <DateInput
                      id="repair-end"
                      type="date"
                      value={draft.endDate}
                      min={draft.startDate || undefined}
                      onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
                      aria-invalid={show('endDate') || undefined}
                    />
                    {show('endDate') ? (
                      <FieldError>ວັນທີສິ້ນສຸດຕ້ອງບໍ່ກ່ອນວັນທີສ້ອມແປງ.</FieldError>
                    ) : (
                      <FieldDescription>ປະໄວ້ຫວ່າງຖ້າຍັງບໍ່ຮູ້.</FieldDescription>
                    )}
                  </Field>
                </div>
                {!draft.id && (
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg border p-3">
                    <Switch
                      checked={draft.markMaintenance}
                      onCheckedChange={(c) => setDraft({ ...draft, markMaintenance: c })}
                    />
                    <span className="text-sm">ປ່ຽນສະຖານະລົດເປັນ "ງົດໃຊ້ງານ-ສ້ອມແປງ" ເພື່ອບໍ່ໃຫ້ຈອງໄດ້</span>
                  </label>
                )}
              </FieldGroup>
            </form>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={saving} />}>ຍົກເລີກ</DialogClose>
            <Button type="submit" form="repair-form" disabled={saving}>
              {saving ? 'ກຳລັງບັນທຶກ…' : draft?.id ? 'ບັນທຶກການປ່ຽນແປງ' : 'ບັນທຶກ'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toComplete} onOpenChange={(open) => !open && !completing && setToComplete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ສ້ອມແປງ {toComplete?.plate} ສຳເລັດແລ້ວບໍ?</AlertDialogTitle>
            <AlertDialogDescription>
              {toComplete &&
                `ວັນທີສິ້ນສຸດຈະຖືກບັນທຶກເປັນມື້ນີ້ (${showDate(today)})${
                  toComplete.endDate && toComplete.endDate > today ? ` ແທນ ${showDate(toComplete.endDate)} ທີ່ກຳນົດໄວ້` : ''
                }.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border p-3">
            <Switch checked={restoreAvailable} onCheckedChange={setRestoreAvailable} />
            <span className="text-sm">ປ່ຽນສະຖານະລົດເປັນ "ພ້ອມໃຊ້ງານ" ເພື່ອໃຫ້ຈອງໄດ້ອີກ</span>
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={completing}>ຍົກເລີກ</AlertDialogCancel>
            <AlertDialogAction disabled={completing} onClick={complete}>
              {completing ? 'ກຳລັງບັນທຶກ…' : 'ຢືນຢັນ ສຳເລັດແລ້ວ'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ລຶບລາຍການສ້ອມແປງນີ້ບໍ?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete &&
                `${toDelete.model} · ${toDelete.plate} (${showDate(toDelete.startDate)}) ຈະຖືກລຶບອອກຈາກລາຍງານ.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ຍົກເລີກ</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>
              ລຶບ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
