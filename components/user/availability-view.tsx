'use client'

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Users, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useBookingStore } from '@/components/booking-store'
import { cn } from '@/lib/utils'
import {
  type Booking,
  type Vehicle,
  ACTIVE_STATUSES,
  formatDayLabel,
  formatRange,
  formatTime,
  isSameDay,
} from '@/lib/booking-data'
import type { BookingPrefill } from './booking-form'

const DAY_START_HOUR = 7
const DAY_END_HOUR = 19
const HOURS = Array.from({ length: DAY_END_HOUR - DAY_START_HOUR + 1 }, (_, i) => DAY_START_HOUR + i)
const MIN_GAP_MS = 60 * 60 * 1000

interface Segment {
  start: Date
  end: Date
}

function dayWindow(day: Date) {
  const start = new Date(day)
  start.setHours(DAY_START_HOUR, 0, 0, 0)
  const end = new Date(day)
  end.setHours(DAY_END_HOUR, 0, 0, 0)
  return { start, end }
}

function toPercent(date: Date, win: { start: Date; end: Date }) {
  const total = win.end.getTime() - win.start.getTime()
  return ((date.getTime() - win.start.getTime()) / total) * 100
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
  const [day, setDay] = useState(() => {
    const d = new Date(now)
    d.setHours(0, 0, 0, 0)
    return d
  })

  const win = useMemo(() => dayWindow(day), [day])
  const isToday = isSameDay(day, now)
  const isPast = win.end <= now
  const notBefore = isToday ? roundUpToHalfHour(now) : isPast ? win.end : win.start

  const shiftDay = (delta: number) =>
    setDay((d) => {
      const next = new Date(d)
      next.setDate(next.getDate() + delta)
      return next
    })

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
        <CardTitle className="flex flex-wrap items-center gap-2">
          ຕາຕະລາງກວດສອບລົດວ່າງ
        </CardTitle>
        <CardDescription>
          ຕອນນີ້ມີລົດວ່າງ {availableNow} ຈາກທັງໝົດ {vehicles.length} ຄັນ. ເລືອກຊ່ວງເວລາທີ່ວ່າງເພື່ອເລີ່ມຂໍຈອງ.
        </CardDescription>
        <CardAction className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={() => shiftDay(-1)} aria-label="ມື້ກ່ອນ">
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const d = new Date(now)
              d.setHours(0, 0, 0, 0)
              setDay(d)
            }}
            disabled={isToday}
          >
            ມື້ນີ້
          </Button>
          <Button variant="outline" size="icon" onClick={() => shiftDay(1)} aria-label="ມື້ຖັດໄປ">
            <ChevronRight />
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium" aria-live="polite">
            {formatDayLabel(day)}
            {isToday && <Badge variant="secondary" className="ml-2">ມື້ນີ້</Badge>}
          </p>
          <Legend />
        </div>

        <div className="overflow-x-auto rounded-lg border">
          <div className="min-w-[860px]">
            <div className="flex border-b bg-muted/50">
              <div className="w-56 shrink-0 border-r px-3 py-2 text-xs font-medium text-muted-foreground">
                ລົດ
              </div>
              <div className="relative h-8 flex-1">
                {HOURS.map((h) => (
                  <span
                    key={h}
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-[11px] tabular-nums text-muted-foreground first:translate-x-0 last:-translate-x-full"
                    style={{ left: `${((h - DAY_START_HOUR) / (DAY_END_HOUR - DAY_START_HOUR)) * 100}%` }}
                  >
                    {String(h).padStart(2, '0')}:00
                  </span>
                ))}
              </div>
            </div>

            <ul>
              {vehicles.map((vehicle) => (
                <VehicleRow
                  key={vehicle.id}
                  vehicle={vehicle}
                  bookings={bookings.filter(
                    (b) => b.vehicleId === vehicle.id && ACTIVE_STATUSES.includes(b.status),
                  )}
                  win={win}
                  notBefore={notBefore}
                  now={now}
                  showNow={isToday}
                  onBook={onBook}
                />
              ))}
            </ul>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          ຕາຕະລາງສະແດງເວລາເຮັດວຽກ 07:00 – 19:00. ລະບົບຈະແຈ້ງເຕືອນອັດຕະໂນມັດ ຖ້າມີການຈອງລົດຄັນດຽວກັນຊ້ອນເວລາກັນ.
        </p>
      </CardContent>
    </Card>
  )
}

function Legend() {
  const items = [
    { label: 'ວ່າງ', className: 'border border-dashed border-success bg-success/10' },
    { label: 'ຈອງແລ້ວ', className: 'bg-primary' },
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
  win,
  notBefore,
  now,
  showNow,
  onBook,
}: {
  vehicle: Vehicle
  bookings: Booking[]
  win: Segment
  notBefore: Date
  now: Date
  showNow: boolean
  onBook: (prefill: BookingPrefill) => void
}) {
  const inMaintenance = vehicle.status === 'maintenance'
  const visible = bookings.filter((b) => new Date(b.end) > win.start && new Date(b.start) < win.end)
  const gaps = inMaintenance ? [] : computeFreeGaps(bookings, win, notBefore)

  return (
    <li className="flex border-b last:border-b-0">
      <div className="flex w-56 shrink-0 flex-col justify-center gap-1 border-r px-3 py-3">
        <span className="truncate text-sm font-medium">{vehicle.model}</span>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded border bg-background px-1.5 py-px font-medium text-foreground">
            {vehicle.plate}
          </span>
          <span className="flex items-center gap-1">
            <Users className="size-3" aria-hidden="true" />
            {vehicle.seats} ບ່ອນນັ່ງ
          </span>
        </span>
      </div>

      <div className="relative h-[72px] flex-1">
        {HOURS.slice(1, -1).map((h) => (
          <span
            key={h}
            aria-hidden="true"
            className="absolute inset-y-0 w-px bg-border"
            style={{ left: `${((h - DAY_START_HOUR) / (DAY_END_HOUR - DAY_START_HOUR)) * 100}%` }}
          />
        ))}

        {inMaintenance ? (
          <div className="hatched absolute inset-x-1 inset-y-2 flex items-center justify-center gap-2 rounded-md border border-muted-foreground/20 bg-muted text-xs font-medium text-muted-foreground">
            <Wrench className="size-3.5" aria-hidden="true" />
            ງົດໃຊ້ງານ-ສ້ອມແປງ
          </div>
        ) : (
          <>
            {visible.map((b) => {
              const s = new Date(Math.max(new Date(b.start).getTime(), win.start.getTime()))
              const e = new Date(Math.min(new Date(b.end).getTime(), win.end.getTime()))
              const left = toPercent(s, win)
              const width = toPercent(e, win) - left
              const approved = b.status === 'approved'
              return (
                <Tooltip key={b.id}>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        className={cn(
                          'absolute inset-y-2 flex flex-col items-start justify-center overflow-hidden rounded-md px-2 text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          approved
                            ? 'bg-primary text-primary-foreground'
                            : 'border border-warning bg-warning/25 text-warning-foreground',
                        )}
                        style={{ left: `calc(${left}% + 2px)`, width: `calc(${width}% - 4px)` }}
                      />
                    }
                  >
                    <span className="w-full truncate font-semibold">{approved ? 'ຈອງແລ້ວ' : 'ລໍຖ້າອະນຸມັດ'}</span>
                    <span className="w-full truncate opacity-80">
                      {formatTime(b.start)}–{formatTime(b.end)}
                    </span>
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
            })}

            {gaps.map((g) => {
              const left = toPercent(g.start, win)
              const width = toPercent(g.end, win) - left
              const hours = (g.end.getTime() - g.start.getTime()) / 3_600_000
              return (
                <div
                  key={g.start.toISOString()}
                  className="group absolute inset-y-2 flex items-center justify-center rounded-md border border-dashed border-success/60 bg-success/5 px-1 transition-colors hover:bg-success/10"
                  style={{ left: `calc(${left}% + 2px)`, width: `calc(${width}% - 4px)` }}
                >
                  <Button
                    size="xs"
                    variant="outline"
                    className="border-success/40 text-success hover:bg-success hover:text-success-foreground"
                    onClick={() => onBook({ vehicleId: vehicle.id, start: g.start, end: g.end })}
                    aria-label={`ຈອງ ${vehicle.model} ${vehicle.plate} ແຕ່ ${formatTime(g.start)} ຫາ ${formatTime(g.end)}`}
                  >
                    <Plus data-icon="inline-start" />
                    {hours >= 3 ? 'ຈອງລົດຄັນນີ້' : 'ຈອງ'}
                  </Button>
                </div>
              )
            })}
          </>
        )}

        {showNow && now > win.start && now < win.end && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-destructive"
            style={{ left: `${toPercent(now, win)}%` }}
          />
        )}
      </div>
    </li>
  )
}
