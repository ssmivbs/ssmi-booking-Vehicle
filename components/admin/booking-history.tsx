'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Download, FileSpreadsheet, FilterX, Pencil, SearchX } from 'lucide-react'
import { EditBookingDialog, adminCanEdit } from './edit-booking-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useBookingStore } from '@/components/booking-store'
import { StatusBadge } from '@/components/status-badge'
import { DateInput } from '@/components/date-input'
import { DeptStaffFilter, departmentItemsOf, staffItemsOf } from '@/components/dept-staff-filter'
import { type Booking, type BookingStatus, ALL_BRANCHES, STATUS_LABELS, statusLabel, branchOf, formatDate, formatDateTime, formatRange } from '@/lib/booking-data'

const STATUS_ITEMS = [
  { value: 'all', label: 'ທຸກສະຖານະ' },
  ...(Object.keys(STATUS_LABELS) as BookingStatus[]).map((s) => ({ value: s, label: STATUS_LABELS[s].lo })),
]

function csvCell(value: string) {
  return `"${value.replace(/"/g, '""')}"`
}

export function BookingHistory() {
  const { bookings, vehicles, branch, now } = useBookingStore()
  const [editing, setEditing] = useState<Booking | null>(null)
  const [plate, setPlate] = useState('all')
  const [status, setStatus] = useState('all')
  const [dept, setDept] = useState('all')
  const [person, setPerson] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [exporting, setExporting] = useState(false)

  const vehicleOf = (id: string) => vehicles.find((v) => v.id === id)
  const plateItems = [
    { value: 'all', label: 'ລົດທຸກຄັນ' },
    ...vehicles.map((v) => ({ value: v.id, label: `${v.plate} · ${v.model}` })),
  ]

  const deptItems = departmentItemsOf(bookings)
  const staffItems = staffItemsOf(bookings, dept)

  const fromDate = from ? new Date(`${from}T00:00:00`) : null
  const toDate = to ? new Date(`${to}T23:59:59`) : null
  const rangeInvalid = !!fromDate && !!toDate && toDate < fromDate

  const rows = bookings
    .filter((b) => plate === 'all' || b.vehicleId === plate)
    .filter((b) => status === 'all' || b.status === status)
    .filter((b) => dept === 'all' || b.department === dept)
    .filter((b) => person === 'all' || b.requesterId === person)
    .filter((b) => (rangeInvalid ? true : !fromDate || new Date(b.end) >= fromDate))
    .filter((b) => (rangeInvalid ? true : !toDate || new Date(b.start) <= toDate))
    .sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime())

  const hasFilters = plate !== 'all' || status !== 'all' || dept !== 'all' || person !== 'all' || from || to

  function exportCsv() {
    const header = ['ລະຫັດການຈອງ', 'ທະບຽນລົດ', 'ລົດ', 'ຜູ້ຂໍຈອງ', 'ພະແນກ', 'ແຂວງ', 'ເລີ່ມ', 'ສິ້ນສຸດ', 'ຈຸດໝາຍປາຍທາງ', 'ຈຸດປະສົງ', 'ຜູ້ຂັບ', 'ສະຖານະ', 'ເຫດຜົນການປະຕິເສດ']
    const lines = rows.map((b) => {
      const v = vehicleOf(b.vehicleId)
      return [
        b.id,
        v?.plate ?? '',
        v?.model ?? '',
        b.requester,
        b.department,
        branchOf(b),
        formatDateTime(b.start),
        formatDateTime(b.end),
        b.destination,
        b.purpose,
        b.driver,
        statusLabel(b.status, b),
        b.rejectionReason ?? '',
      ]
        .map(csvCell)
        .join(',')
    })
    const blob = new Blob(['\uFEFF' + [header.map(csvCell).join(','), ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `booking-history-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('ສົ່ງອອກ CSV ແລ້ວ', { description: `ດາວໂຫຼດ ${rows.length} ລາຍການແລ້ວ.` })
  }

  async function exportExcel() {
    setExporting(true)
    try {
      const ExcelJS = (await import('exceljs')).default
      const wb = new ExcelJS.Workbook()
      wb.created = new Date()
      const ws = wb.addWorksheet('ປະຫວັດການຈອງ', {
        views: [{ state: 'frozen', ySplit: 4 }],
        pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
      })

      const FONT = 'Phetsarath OT'
      const columns: { header: string; width: number; center?: boolean }[] = [
        { header: 'ລຳດັບ', width: 7, center: true },
        { header: 'ລະຫັດການຈອງ', width: 16 },
        { header: 'ທະບຽນລົດ', width: 13, center: true },
        { header: 'ລົດ', width: 20 },
        { header: 'ຜູ້ຂໍຈອງ', width: 22 },
        { header: 'ພະແນກ', width: 20 },
        { header: 'ແຂວງ', width: 18, center: true },
        { header: 'ເລີ່ມ', width: 18, center: true },
        { header: 'ສິ້ນສຸດ', width: 18, center: true },
        { header: 'ຈຸດໝາຍປາຍທາງ', width: 28 },
        { header: 'ຈຸດປະສົງ', width: 32 },
        { header: 'ຜູ້ຂັບ', width: 18 },
        { header: 'ສະຖານະ', width: 16, center: true },
        { header: 'ເຫດຜົນການປະຕິເສດ', width: 30 },
      ]
      ws.columns = columns.map((c) => ({ width: c.width }))
      const lastCol = columns.length

      // Title
      ws.mergeCells(1, 1, 1, lastCol)
      const title = ws.getCell(1, 1)
      title.value = 'ລາຍງານປະຫວັດການນຳໃຊ້ລົດ'
      title.font = { name: FONT, size: 16, bold: true, color: { argb: 'FF1F3864' } }
      title.alignment = { horizontal: 'center', vertical: 'middle' }
      ws.getRow(1).height = 30

      // Filter summary
      const plateLabel = plateItems.find((p) => p.value === plate)?.label ?? ''
      const statusText = STATUS_ITEMS.find((s) => s.value === status)?.label ?? ''
      const dateLabel = from || to ? `${from ? formatDate(`${from}T00:00:00`) : '…'} – ${to ? formatDate(`${to}T00:00:00`) : '…'}` : 'ທຸກວັນທີ'
      ws.mergeCells(2, 1, 2, lastCol)
      const sub = ws.getCell(2, 1)
      const deptText = dept === 'all' ? 'ທຸກພະແນກ' : dept
      const personText = person === 'all' ? 'ທຸກຄົນ' : (staffItems.find((s) => s.value === person)?.label ?? '')
      sub.value = `ແຂວງ: ${branch === ALL_BRANCHES ? 'ທຸກແຂວງ' : branch}   |   ພະແນກ: ${deptText}   |   ຜູ້ຂໍຈອງ: ${personText}   |   ລົດ: ${plateLabel}   |   ສະຖານະ: ${statusText}   |   ວັນທີ: ${dateLabel}   |   ຈຳນວນ: ${rows.length} ລາຍການ   |   ສົ່ງອອກເມື່ອ: ${formatDateTime(new Date())}`
      sub.font = { name: FONT, size: 10, italic: true, color: { argb: 'FF595959' } }
      sub.alignment = { horizontal: 'center', vertical: 'middle' }
      ws.getRow(2).height = 20

      const border = {
        top: { style: 'thin' as const, color: { argb: 'FFBFBFBF' } },
        left: { style: 'thin' as const, color: { argb: 'FFBFBFBF' } },
        bottom: { style: 'thin' as const, color: { argb: 'FFBFBFBF' } },
        right: { style: 'thin' as const, color: { argb: 'FFBFBFBF' } },
      }

      // Header (row 4, leaves row 3 as spacer)
      const headerRow = ws.getRow(4)
      columns.forEach((c, i) => {
        const cell = headerRow.getCell(i + 1)
        cell.value = c.header
        cell.font = { name: FONT, size: 11, bold: true, color: { argb: 'FFFFFFFF' } }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } }
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
        cell.border = border
      })
      headerRow.height = 28

      const STATUS_COLORS: Record<BookingStatus, { fill: string; font: string }> = {
        pending: { fill: 'FFFFF2CC', font: 'FF7F6000' },
        head_approved: { fill: 'FFDDEBF7', font: 'FF1F4E78' },
        approved: { fill: 'FFE2EFDA', font: 'FF375623' },
        rejected: { fill: 'FFFCE4D6', font: 'FFC00000' },
        cancelled: { fill: 'FFEDEDED', font: 'FF595959' },
      }

      rows.forEach((b, idx) => {
        const v = vehicleOf(b.vehicleId)
        const row = ws.getRow(5 + idx)
        const values = [
          idx + 1,
          b.id,
          v?.plate ?? '—',
          v?.model ?? 'ລົດຖືກລຶບແລ້ວ',
          b.requester,
          b.department,
          branchOf(b),
          formatDateTime(b.start),
          formatDateTime(b.end),
          b.destination,
          b.purpose,
          b.driver,
          statusLabel(b.status, b),
          b.rejectionReason ?? '',
        ]
        const zebra = idx % 2 === 1
        values.forEach((val, i) => {
          const cell = row.getCell(i + 1)
          cell.value = val
          cell.font = { name: FONT, size: 10 }
          cell.alignment = { horizontal: columns[i].center ? 'center' : 'left', vertical: 'middle', wrapText: true }
          cell.border = border
          if (zebra) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F6FC' } }
        })
        const statusCell = row.getCell(13)
        const sc = STATUS_COLORS[b.status]
        statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: sc.fill } }
        statusCell.font = { name: FONT, size: 10, bold: true, color: { argb: sc.font } }
        row.height = 22
      })

      ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + rows.length, column: lastCol } }
      ws.pageSetup.printTitlesRow = '4:4'

      const buffer = await wb.xlsx.writeBuffer()
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `booking-history-${new Date().toISOString().slice(0, 10)}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('ສົ່ງອອກ Excel ແລ້ວ', { description: `ດາວໂຫຼດ ${rows.length} ລາຍການແລ້ວ.` })
    } catch (err) {
      console.error(err)
      toast.error('ສົ່ງອອກ Excel ບໍ່ສຳເລັດ', { description: 'ກະລຸນາລອງໃໝ່ອີກຄັ້ງ.' })
    } finally {
      setExporting(false)
    }
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex flex-wrap items-center gap-2">
          ປະຫວັດການນຳໃຊ້ ແລະ ລາຍງານ
        </CardTitle>
        <CardDescription>
          ສະແດງ {rows.length} ຈາກທັງໝົດ {bookings.length} ລາຍການ.
        </CardDescription>
        <CardAction>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportExcel} disabled={rows.length === 0 || exporting}>
              <FileSpreadsheet data-icon="inline-start" />
              {exporting ? 'ກຳລັງສົ່ງອອກ…' : 'ສົ່ງອອກ Excel'}
            </Button>
            <Button variant="outline" onClick={exportCsv} disabled={rows.length === 0}>
              <Download data-icon="inline-start" />
              ສົ່ງອອກ CSV
            </Button>
          </div>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <DeptStaffFilter
            idPrefix="h"
            deptItems={deptItems}
            staffItems={staffItems}
            dept={dept}
            person={person}
            onDeptChange={(d) => {
              setDept(d)
              setPerson('all')
            }}
            onPersonChange={setPerson}
          />
          <Field>
            <FieldLabel htmlFor="f-plate">ທະບຽນລົດ</FieldLabel>
            <Select items={plateItems} value={plate} onValueChange={(v) => setPlate((v as string) ?? 'all')}>
              <SelectTrigger id="f-plate" className="w-full bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {plateItems.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="f-status">ສະຖານະ</FieldLabel>
            <Select items={STATUS_ITEMS} value={status} onValueChange={(v) => setStatus((v as string) ?? 'all')}>
              <SelectTrigger id="f-status" className="w-full bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {STATUS_ITEMS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="f-from">ວັນທີເລີ່ມ</FieldLabel>
            <DateInput id="f-from" type="date" className="bg-background" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field data-invalid={rangeInvalid || undefined}>
            <FieldLabel htmlFor="f-to">ວັນທີສິ້ນສຸດ</FieldLabel>
            <DateInput
              id="f-to"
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
              setPlate('all')
              setStatus('all')
              setDept('all')
              setPerson('all')
              setFrom('')
              setTo('')
            }}
          >
            <FilterX data-icon="inline-start" />
            ລ້າງຕົວກັ່ນຕອງ
          </Button>
        </div>
        {rangeInvalid && <p className="text-xs text-destructive">ວັນທີສິ້ນສຸດຕ້ອງບໍ່ກ່ອນວັນທີເລີ່ມ. ລະບົບຈະບໍ່ກັ່ນຕອງຕາມວັນທີ.</p>}

        {rows.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchX />
              </EmptyMedia>
              <EmptyTitle>ບໍ່ພົບການຈອງທີ່ກົງກັນ</EmptyTitle>
              <EmptyDescription>ລອງປ່ຽນ ຫຼື ລ້າງຕົວກັ່ນຕອງ.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>ລະຫັດ</TableHead>
                  <TableHead>ລົດ</TableHead>
                  <TableHead>ຜູ້ຂໍຈອງ</TableHead>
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
                {rows.map((b) => {
                  const v = vehicleOf(b.vehicleId)
                  return (
                    <TableRow key={b.id}>
                      <TableCell className="text-xs text-muted-foreground">{b.id}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{v?.plate ?? '—'}</span>
                          <span className="text-xs text-muted-foreground">{v?.model ?? 'ລົດຖືກລຶບແລ້ວ'}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span>{b.requester}</span>
                          <span className="text-xs text-muted-foreground">{b.department}</span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatRange(b.start, b.end)}</TableCell>
                      <TableCell className="max-w-44 truncate">{b.destination}</TableCell>
                      <TableCell className="whitespace-nowrap">{b.driver}</TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={b.status} branch={b} />
                          {b.rejectionReason && (
                            <span className="max-w-48 truncate text-xs text-muted-foreground" title={b.rejectionReason}>
                              {b.rejectionReason}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {adminCanEdit(b, now) && (
                          <Button size="sm" variant="outline" onClick={() => setEditing(b)}>
                            <Pencil data-icon="inline-start" />
                            ແກ້ໄຂ
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <EditBookingDialog booking={editing} onClose={() => setEditing(null)} />
    </Card>
  )
}
