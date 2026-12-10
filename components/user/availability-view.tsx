'use client'

import { Fragment, useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Users, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useBookingStore } from '@/components/booking-store'
import { VehiclePhoto } from '@/components/vehicle-photo'
import { cn } from '@/lib/utils'
import {
  type Booking,
  type Vehicle,
  ACTIVE_STATUSES,
  statusLabel,
  formatDate,
  formatDayLabel,
  formatRange,
  formatTime,
  isSameDay,
} from '@/lib/booking-data'
import type { BookingPrefill } from './booking-form'

const DAY_START_HOUR = 7
const DAY_END_HOUR = 19
const MIN_GAP_MS = 60 * 60 * 1000
/** Monday-first short Lao weekday names. */
const WEEKDAYS = ['ຈັນ', 'ອັງຄານ', 'ພຸດ', 'ພະຫັດ', 'ສຸກ', 'ເສົາ', 'ອາທິດ']
const MONTHS = [
  'ມັງກອນ', 'ກຸມພາ', 'ມີນາ', 'ເມສາ', 'ພຶດສະພາ', 'ມິຖຸນາ',
  'ກໍລະກົດ', 'ສິງຫາ', 'ກັນຍາ', 'ຕຸລາ', 'ພະຈິກ', 'ທັນວາ',
]

const HOURS = Array.from({ length: DAY_END_HOUR - DAY_START_HOUR + 1 }, (_, i) => DAY_START_HOUR + i)

type ViewMode = 'week' | 'day'

interface Segment {
  start: Date
  end: Date
}

function startOfDay(d: Date) {
  const r = new Date(d)
  r.setHours(0, 0, 0, 0)
  return r
}

function addDays(d: Date, n: number) {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

function startOfWeek(d: Date) {
  const r = startOfDay(d)
  return addDays(r, -((r.getDay() + 6) % 7))
}

function dayWindow(day: Date): Segment {
  const start = new Date(day)
  start.setHours(DAY_START_HOUR, 0, 0, 0)
  const end = new Date(day)
  end.setHours(DAY_END_HOUR, 0, 0, 0)
  return { start, end }
}

function computeFreeGaps(bookings: Booking[], win: Segment, notBefore: Date): Segment[] {
  const start = new Date(Math.max(win.start.getTime(), notBefore.getTime()))
  if (start >= win.end) return []
  const busy = bookings
    .map((b) => ({ start: new Date(b.start), end: new Date(b.end) }))
    .filter((s) => s.end > start && s.start < win.end)
    .sort((a, b) => a.start.getTime() - b.start.getTime())

  const gaps: Segment[] = []
  let cursor = start
  for (const s of busy) {
    if (s.start > cursor) gaps.push({ start: cursor, end: s.start })
    if (s.end > cursor) cursor = s.end
  }
  if (cursor < win.end) gaps.push({ start: cursor, end: win.end })
  return gaps.filter((g) => g.end.getTime() - g.start.getTime() >= MIN_GAP_MS)
}

function roundUpToHalfHour(d: Date) {
  const r = new Date(d)
  r.setSeconds(0, 0)
  const m = r.getMinutes()
  if (m === 0 || m === 30) return r
  r.setMinutes(m < 30 ? 30 : 60)
  return r
}

export function AvailabilityView({ onBook }: { onBook: (prefill: BookingPrefill) => void }) {
  const { vehicles, bookings, now } = useBookingStore()
  const [selected, setSelected] = useState(() => startOfDay(now))
  const [pickerOpen, setPickerOpen] = useState(false)
  const [mode, setMode] = useState<ViewMode>('week')
  const step = mode === 'week' ? 7 : 1

  const weekStart = useMemo(() => startOfWeek(selected), [selected])
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  const isThisWeek = isSameDay(weekStart, startOfWeek(now))
  const isToday = isSameDay(selected, now)
  const weekEnd = days[6]
  const pickerLabel =
    mode === 'week' ? (isThisWeek ? 'ອາທິດນີ້' : formatDate(selected)) : isToday ? 'ມື້ນີ້' : formatDate(selected)
  const showDay = (d: Date) => {
    setSelected(startOfDay(d))
    setMode('day')
  }

  const availableNow = vehicles.filter(
    (v) =>
      v.status === 'available' &&
      !bookings.some(
        (b) =>
          b.vehicleId === v.id &&
          b.status === 'approved' &&
          new Date(b.start) <= now &&
          new Date(b.end) > now,
      ),
  ).length

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>ຕາຕະລາງກວດສອບລົດວ່າງ</CardTitle>
        <CardDescription>
          ຕອນນີ້ມີລົດວ່າງ {availableNow} ຈາກທັງໝົດ {vehicles.length} ຄັນ. ກົດ “ວ່າງ / ຈອງ” ໃນມື້ທີ່ຕ້ອງການເພື່ອເລີ່ມຂໍຈອງ.
        </CardDescription>
        <CardAction className="flex flex-wrap items-center justify-end gap-2">
          <ToggleGroup
            aria-label="ຮູບແບບການສະແດງ"
            variant="outline"
            value={[mode]}
            onValueChange={(v) => v[0] && setMode(v[0] as ViewMode)}
          >
            <ToggleGroupItem value="week">ລາຍອາທິດ</ToggleGroupItem>
            <ToggleGroupItem value="day">ລາຍວັນ</ToggleGroupItem>
          </ToggleGroup>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setSelected((d) => addDays(d, -step))}
              aria-label={mode === 'week' ? 'ອາທິດກ່ອນ' : 'ມື້ກ່ອນ'}
            >
              <ChevronLeft />
            </Button>
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger render={<Button variant="outline" aria-label="ເລືອກວັນທີ" />}>
                <CalendarDays data-icon="inline-start" />
                {pickerLabel}
              </PopoverTrigger>
              <PopoverContent align="end" className="w-auto">
                <MonthPicker
                  selected={selected}
                  now={now}
                  onSelect={(d) => {
                    setSelected(d)
                    setPickerOpen(false)
                  }}
                />
              </PopoverContent>
            </Popover>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setSelected((d) => addDays(d, step))}
              aria-label={mode === 'week' ? 'ອາທິດຖັດໄປ' : 'ມື້ຖັດໄປ'}
            >
              <ChevronRight />
            </Button>
          </div>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium" aria-live="polite">
            {mode === 'week' ? `${formatDate(weekStart)} – ${formatDate(weekEnd)}` : formatDayLabel(selected)}
          </p>
          <Legend />
        </div>

        {mode === 'day' ? (
          <DayTimeline day={selected} vehicles={vehicles} bookings={bookings} now={now} onBook={onBook} />
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[1100px] table-fixed border-collapse text-sm">
              <colgroup>
                <col className="w-52" />
                {days.map((d) => (
                  <col key={d.toISOString()} />
                ))}
              </colgroup>
              <thead>
                <tr className="bg-muted/50">
                  <th className="sticky left-0 z-10 border-r border-b bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground">
                    ລົດ
                  </th>
                  {days.map((d, i) => {
                    const today = isSameDay(d, now)
                    const picked = !today && isSameDay(d, selected)
                    return (
                      <th
                        key={d.toISOString()}
                        scope="col"
                        className={cn(
                          'border-r border-b px-3 py-2 text-left font-normal last:border-r-0',
                          today && 'bg-primary/10',
                          picked && 'bg-accent shadow-[inset_0_-2px_0_var(--color-primary)]',
                        )}
                      >
                        <span className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => showDay(d)}
                            title="ເບິ່ງລາຍວັນ"
                            aria-label={`ເບິ່ງລາຍວັນ ${formatDayLabel(d)}`}
                            className={cn(
                              'rounded text-sm font-semibold underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                              today && 'text-primary',
                            )}
                          >
                            {WEEKDAYS[i]}
                          </button>
                          {today && (
                            <span className="rounded-full bg-destructive px-1.5 py-px text-[10px] font-semibold tabular-nums text-white">
                              {formatTime(now)}
                            </span>
                          )}
                        </span>
                        <span className={cn('block text-xs tabular-nums text-muted-foreground', today && 'text-primary')}>
                          {d.getDate()}/{d.getMonth() + 1}
                        </span>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {vehicles.map((vehicle) => (
                  <VehicleRow
                    key={vehicle.id}
                    vehicle={vehicle}
                    bookings={bookings.filter(
                      (b) => b.vehicleId === vehicle.id && ACTIVE_STATUSES.includes(b.status),
                    )}
                    days={days}
                    selected={selected}
                    now={now}
                    onBook={onBook}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          ຊ່ວງເວລາຈອງ 07:00 – 19:00. ລະບົບຈະແຈ້ງເຕືອນອັດຕະໂນມັດ ຖ້າມີການຈອງລົດຄັນດຽວກັນຊ້ອນເວລາກັນ.
        </p>
      </CardContent>
    </Card>
  )
}

function Legend() {
  const items = [
    { label: 'ວ່າງ', className: 'border border-dashed border-success bg-success/10' },
    { label: 'ອະນຸມັດແລ້ວ', className: 'border border-primary/40 bg-primary/15' },
    { label: 'ລໍຖ້າອະນຸມັດ', className: 'border border-warning bg-warning/30' },
    { label: 'ສ້ອມແປງ', className: 'bg-muted-foreground/30 hatched' },
  ]
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5" aria-label="ຄຳອະທິບາຍສີ">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className={cn('size-3 rounded-sm', i.className)} aria-hidden="true" />
          {i.label}
        </li>
      ))}
    </ul>
  )
}

function VehicleRow({
  vehicle,
  bookings,
  days,
  selected,
  now,
  onBook,
}: {
  vehicle: Vehicle
  bookings: Booking[]
  days: Date[]
  selected: Date
  now: Date
  onBook: (prefill: BookingPrefill) => void
}) {
  const inMaintenance = vehicle.status === 'maintenance'
  const today0 = startOfDay(now)

  return (
    <tr className="border-b last:border-b-0">
      <th
        scope="row"
        className="sticky left-0 z-10 border-r bg-card px-3 py-3 text-left align-top font-normal"
      >
        <div className="flex items-center gap-2.5">
          <VehiclePhoto vehicle={vehicle} className="h-10 w-14" />
          <div className="min-w-0">
            <span className="block truncate text-sm font-medium">{vehicle.model}</span>
            <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded border bg-background px-1.5 py-px font-medium text-foreground">
                {vehicle.plate}
              </span>
              <span className="flex items-center gap-1">
                <Users className="size-3" aria-hidden="true" />
                {vehicle.seats}
              </span>
            </span>
          </div>
        </div>
      </th>

      {days.map((day) => {
        const today = isSameDay(day, now)
        const dayEnd = addDays(day, 1)
        const dayBookings = bookings
          .filter((b) => new Date(b.end) > day && new Date(b.start) < dayEnd)
          .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
        const notBefore = today ? roundUpToHalfHour(now) : day < today0 ? dayEnd : day
        const gaps = inMaintenance ? [] : computeFreeGaps(bookings, dayWindow(day), notBefore)
        const firstGap = gaps[0]
        // Today's red "now" line sits after bookings already started, before later ones.
        const nowIndex = today ? dayBookings.filter((b) => new Date(b.start) <= now).length : -1
        const picked = !today && isSameDay(day, selected)

        return (
          <td
            key={day.toISOString()}
            className={cn('h-24 border-r p-2 align-top last:border-r-0', today && 'bg-primary/5', picked && 'bg-accent/50')}
          >
            {inMaintenance ? (
              <div className="hatched flex h-full min-h-16 items-center justify-center gap-1.5 rounded-md border border-muted-foreground/20 bg-muted text-xs text-muted-foreground">
                <Wrench className="size-3.5" aria-hidden="true" />
                ສ້ອມແປງ
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {dayBookings.map((b, i) => (
                  <Fragment key={b.id}>
                    {i === nowIndex && <NowLine />}
                    <BookingCard booking={b} />
                  </Fragment>
                ))}
                {today && nowIndex === dayBookings.length && <NowLine />}
                {firstGap && (
                  <button
                    type="button"
                    onClick={() => onBook({ vehicleId: vehicle.id, start: firstGap.start, end: firstGap.end })}
                    aria-label={`ຈອງ ${vehicle.model} ${vehicle.plate} ວັນທີ ${formatDate(day)} ແຕ່ ${formatTime(firstGap.start)}`}
                    className="flex h-9 w-full items-center justify-center gap-1 rounded-md border border-dashed border-success/50 text-xs font-medium text-success transition-colors hover:border-success hover:bg-success/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    ວ່າງ / ຈອງ
                  </button>
                )}
              </div>
            )}
          </td>
        )
      })}
    </tr>
  )
}

function BookingCard({ booking: b, fill }: { booking: Booking; fill?: boolean }) {
  const approved = b.status === 'approved'
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            className={cn(
              'flex w-full flex-col items-start overflow-hidden rounded-md border px-2.5 py-1.5 text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring',
              fill && 'h-full justify-center',
              approved
                ? 'border-primary/30 bg-primary/10 text-primary'
                : 'border-warning bg-warning/20 text-warning-foreground',
            )}
          />
        }
      >
        <span className="w-full truncate font-semibold tabular-nums">
          {formatTime(b.start)}–{formatTime(b.end)}
        </span>
        <span className="w-full truncate text-foreground">{b.destination}</span>
        <span className="w-full truncate opacity-75">{statusLabel(b.status, b)}</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold">{b.destination}</span>
          <span>{formatRange(b.start, b.end)}</span>
          <span className="opacity-80">
            {b.requester} · {b.department}
          </span>
        </div>
      </TooltipContent>
    </Tooltip>
  )
}

/** One day on an hourly axis (07:00–19:00): one row per vehicle, bookings and free slots placed by time. */
function DayTimeline({
  day,
  vehicles,
  bookings,
  now,
  onBook,
}: {
  day: Date
  vehicles: Vehicle[]
  bookings: Booking[]
  now: Date
  onBook: (prefill: BookingPrefill) => void
}) {
  const win = dayWindow(day)
  const span = win.end.getTime() - win.start.getTime()
  const pct = (t: Date) => Math.min(100, Math.max(0, ((t.getTime() - win.start.getTime()) / span) * 100))
  const today = isSameDay(day, now)
  const dayEnd = addDays(day, 1)
  const notBefore = today ? roundUpToHalfHour(now) : day < startOfDay(now) ? dayEnd : day
  const nowPct = today && now > win.start && now < win.end ? pct(now) : null

  return (
    <div className="overflow-x-auto rounded-lg border">
      <div className="min-w-[900px] text-sm">
        <div className="grid grid-cols-[13rem_1fr] border-b bg-muted/50">
          <div className="sticky left-0 z-20 border-r bg-muted px-3 py-2 text-xs font-medium text-muted-foreground">
            ລົດ
          </div>
          <div className="relative h-9">
            {HOURS.map((h, i) => (
              <span
                key={h}
                className={cn(
                  'absolute top-1/2 -translate-y-1/2 text-xs tabular-nums text-muted-foreground',
                  i === 0 ? 'translate-x-1' : i === HOURS.length - 1 ? '-translate-x-full pr-1' : '-translate-x-1/2',
                )}
                style={{ left: `${(i / (HOURS.length - 1)) * 100}%` }}
              >
                {String(h).padStart(2, '0')}:00
              </span>
            ))}
            {nowPct !== null && (
              <span
                className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-destructive px-1.5 py-px text-[10px] font-semibold tabular-nums text-white"
                style={{ left: `${nowPct}%` }}
              >
                {formatTime(now)}
              </span>
            )}
          </div>
        </div>

        {vehicles.map((vehicle) => {
          const inMaintenance = vehicle.status === 'maintenance'
          const vBookings = bookings.filter(
            (b) => b.vehicleId === vehicle.id && ACTIVE_STATUSES.includes(b.status),
          )
          const dayBookings = vBookings.filter((b) => new Date(b.end) > win.start && new Date(b.start) < win.end)
          const gaps = inMaintenance ? [] : computeFreeGaps(vBookings, win, notBefore)
          return (
            <div key={vehicle.id} className="grid grid-cols-[13rem_1fr] border-b last:border-b-0">
              <div className="sticky left-0 z-20 flex items-center gap-2.5 border-r bg-card px-3 py-3">
                <VehiclePhoto vehicle={vehicle} className="h-10 w-14" />
                <div className="min-w-0">
                  <span className="block truncate text-sm font-medium">{vehicle.model}</span>
                  <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="rounded border bg-background px-1.5 py-px font-medium text-foreground">
                      {vehicle.plate}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="size-3" aria-hidden="true" />
                      {vehicle.seats}
                    </span>
                  </span>
                </div>
              </div>
              <div className={cn('relative h-20', today && 'bg-primary/5')}>
                {HOURS.slice(1, -1).map((h, i) => (
                  <span
                    key={h}
                    className="absolute inset-y-0 border-l border-dashed border-border"
                    style={{ left: `${((i + 1) / (HOURS.length - 1)) * 100}%` }}
                    aria-hidden="true"
                  />
                ))}
                {inMaintenance ? (
                  <div className="hatched absolute inset-2 flex items-center justify-center gap-1.5 rounded-md border border-muted-foreground/20 bg-muted text-xs text-muted-foreground">
                    <Wrench className="size-3.5" aria-hidden="true" />
                    ສ້ອມແປງ
                  </div>
                ) : (
                  <>
                    {gaps.map((g) => (
                      <button
                        key={g.start.toISOString()}
                        type="button"
                        onClick={() => onBook({ vehicleId: vehicle.id, start: g.start, end: g.end })}
                        aria-label={`ຈອງ ${vehicle.model} ${vehicle.plate} ວັນທີ ${formatDate(day)} ${formatTime(g.start)}–${formatTime(g.end)}`}
                        title={`ວ່າງ ${formatTime(g.start)}–${formatTime(g.end)}`}
                        className="absolute inset-y-2 flex items-center justify-center gap-1 overflow-hidden rounded-md border border-dashed border-success/50 px-1 text-xs font-medium whitespace-nowrap text-success transition-colors hover:border-success hover:bg-success/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        style={{ left: `calc(${pct(g.start)}% + 2px)`, width: `calc(${pct(g.end) - pct(g.start)}% - 4px)` }}
                      >
                        <Plus className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">ວ່າງ / ຈອງ</span>
                      </button>
                    ))}
                    {dayBookings.map((b) => (
                      <div
                        key={b.id}
                        className="absolute inset-y-2"
                        style={{
                          left: `calc(${pct(new Date(b.start))}% + 2px)`,
                          width: `calc(${pct(new Date(b.end)) - pct(new Date(b.start))}% - 4px)`,
                        }}
                      >
                        <BookingCard booking={b} fill />
                      </div>
                    ))}
                  </>
                )}
                {nowPct !== null && (
                  <span
                    className="pointer-events-none absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-destructive"
                    style={{ left: `${nowPct}%` }}
                    title="ເວລາປັດຈຸບັນ"
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function NowLine() {
  return (
    <div className="relative my-0.5 flex items-center" role="presentation" title="ເວລາປັດຈຸບັນ">
      <span className="-ml-1 size-2 shrink-0 rounded-full bg-destructive" />
      <span className="h-0.5 flex-1 bg-destructive" />
    </div>
  )
}

function MonthPicker({
  selected,
  now,
  onSelect,
}: {
  selected: Date
  now: Date
  onSelect: (d: Date) => void
}) {
  const [month, setMonth] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1))
  const gridStart = startOfWeek(month)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const shiftMonth = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))

  return (
    <div className="flex w-64 flex-col gap-2">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon-sm" onClick={() => shiftMonth(-1)} aria-label="ເດືອນກ່ອນ">
          <ChevronLeft />
        </Button>
        <span className="text-sm font-semibold" aria-live="polite">
          {MONTHS[month.getMonth()]} {month.getFullYear()}
        </span>
        <Button variant="ghost" size="icon-sm" onClick={() => shiftMonth(1)} aria-label="ເດືອນຖັດໄປ">
          <ChevronRight />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="truncate py-1 text-[10px] font-medium text-muted-foreground">
            {w}
          </span>
        ))}
        {cells.map((d) => {
          const inMonth = d.getMonth() === month.getMonth()
          const isSel = isSameDay(d, selected)
          const isToday = isSameDay(d, now)
          return (
            <button
              key={d.toISOString()}
              type="button"
              onClick={() => onSelect(d)}
              aria-label={formatDate(d)}
              aria-pressed={isSel}
              className={cn(
                'flex h-8 items-center justify-center rounded-md text-xs tabular-nums transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                !inMonth && 'text-muted-foreground/50',
                isToday && !isSel && 'font-semibold text-destructive ring-1 ring-destructive/40',
                isSel && 'bg-primary font-semibold text-primary-foreground hover:bg-primary/90',
              )}
            >
              {d.getDate()}
            </button>
          )
        })}
      </div>
      <Button variant="outline" size="sm" onClick={() => onSelect(startOfDay(now))}>
        ກັບໄປມື້ນີ້
      </Button>
    </div>
  )
}
