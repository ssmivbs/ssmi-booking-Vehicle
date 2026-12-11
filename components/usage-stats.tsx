'use client'

import { useMemo, useState } from 'react'
import { BarChart3, CarFront, CheckCircle2, Clock, Route } from 'lucide-react'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useBookingStore } from '@/components/booking-store'
import { DeptStaffFilter, departmentItemsOf, staffItemsOf } from '@/components/dept-staff-filter'
import { cn } from '@/lib/utils'
import { type Booking, type BookingStatus, STATUS_LABELS } from '@/lib/booking-data'

const WORK_START = 7
const WORK_END = 19
const MONTHS_SHORT = ['ມ.ກ', 'ກ.ພ', 'ມ.ນ', 'ມ.ສ', 'ພ.ພ', 'ມິ.ຖ', 'ກ.ລ', 'ສ.ຫ', 'ກ.ຍ', 'ຕ.ລ', 'ພ.ຈ', 'ທ.ວ']

const PERIODS = [
  { value: '30', label: '30 ມື້', days: 30 },
  { value: '90', label: '3 ເດືອນ', days: 90 },
  { value: '180', label: '6 ເດືອນ', days: 180 },
  { value: '365', label: '1 ປີ', days: 365 },
] as const

const STATUS_ORDER: { status: BookingStatus; className: string }[] = [
  { status: 'approved', className: 'bg-success' },
  { status: 'head_approved', className: 'bg-primary' },
  { status: 'pending', className: 'bg-warning' },
  { status: 'rejected', className: 'bg-destructive' },
  { status: 'cancelled', className: 'bg-muted-foreground/50' },
]

const fmt = (n: number, digits = 0) =>
  n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 })

/** Hours of a booking that fall within working hours (07–19) inside [from, to). */
function workingHours(b: Booking, from: Date, to: Date) {
  const s = new Date(Math.max(new Date(b.start).getTime(), from.getTime()))
  const e = new Date(Math.min(new Date(b.end).getTime(), to.getTime()))
  if (e <= s) return 0
  let total = 0
  const day = new Date(s)
  day.setHours(0, 0, 0, 0)
  while (day < e) {
    const ws = new Date(day)
    ws.setHours(WORK_START, 0, 0, 0)
    const we = new Date(day)
    we.setHours(WORK_END, 0, 0, 0)
    const a = Math.max(ws.getTime(), s.getTime())
    const z = Math.min(we.getTime(), e.getTime())
    if (z > a) total += (z - a) / 3_600_000
    day.setDate(day.getDate() + 1)
  }
  return total
}

export function UsageStats() {
  const { vehicles, bookings: allBookings, now } = useBookingStore()
  const [period, setPeriod] = useState<string>('90')
  const [dept, setDept] = useState('all')
  const [person, setPerson] = useState('all')

  const deptItems = useMemo(() => departmentItemsOf(allBookings), [allBookings])
  const staffItems = useMemo(() => staffItemsOf(allBookings, dept), [allBookings, dept])
  const bookings = useMemo(
    () =>
      allBookings.filter(
        (b) => (dept === 'all' || b.department === dept) && (person === 'all' || b.requesterId === person),
      ),
    [allBookings, dept, person],
  )

  const data = useMemo(() => {
    const days = PERIODS.find((p) => p.value === period)?.days ?? 90
    const to = new Date(now)
    const from = new Date(now)
    from.setDate(from.getDate() - days)
    from.setHours(0, 0, 0, 0)

    const inPeriod = bookings.filter((b) => new Date(b.start) < to && new Date(b.end) > from)
    const approved = inPeriod.filter((b) => b.status === 'approved')

    const totalHours = approved.reduce((sum, b) => sum + workingHours(b, from, to), 0)
    const capacity = vehicles.filter((v) => v.status === 'available').length * days * (WORK_END - WORK_START)
    const utilization = capacity > 0 ? Math.min(100, (totalHours / capacity) * 100) : 0
    const decided = inPeriod.filter((b) => b.status === 'approved' || b.status === 'rejected').length
    const approvalRate = decided > 0 ? (approved.length / decided) * 100 : 0

    const byVehicle = vehicles
      .map((v) => {
        const vb = approved.filter((b) => b.vehicleId === v.id)
        return {
          id: v.id,
          label: v.model,
          sub: v.plate,
          trips: vb.length,
          hours: vb.reduce((sum, b) => sum + workingHours(b, from, to), 0),
        }
      })
      .sort((a, b) => b.hours - a.hours)

    // With a department chosen, rank its staff instead of the departments.
    const groupMap = new Map<string, number>()
    for (const b of approved) {
      const key = dept === 'all' ? b.department : b.requester
      groupMap.set(key, (groupMap.get(key) ?? 0) + 1)
    }
    const byDept = [...groupMap.entries()]
      .map(([label, trips]) => ({ label, trips }))
      .sort((a, b) => b.trips - a.trips)
      .slice(0, dept === 'all' ? 6 : 10)

    const byStatus = STATUS_ORDER.map((s) => ({
      ...s,
      label: STATUS_LABELS[s.status].lo,
      count: inPeriod.filter((b) => b.status === s.status).length,
    }))

    // Always the last 6 calendar months, independent of the period filter.
    const months = Array.from({ length: 6 }, (_, i) => {
      const m = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
      const next = new Date(m.getFullYear(), m.getMonth() + 1, 1)
      const mb = bookings.filter((b) => b.status === 'approved' && new Date(b.start) >= m && new Date(b.start) < next)
      return {
        key: `${m.getFullYear()}-${m.getMonth()}`,
        label: MONTHS_SHORT[m.getMonth()],
        full: `${m.getMonth() + 1}/${m.getFullYear()}`,
        trips: mb.length,
        hours: mb.reduce((sum, b) => sum + workingHours(b, m, next), 0),
        current: i === 5,
      }
    })

    return { inPeriod, approved, totalHours, utilization, approvalRate, byVehicle, byDept, byStatus, months }
  }, [bookings, vehicles, now, period, dept])

  const tiles = [
    { label: 'ການເດີນທາງ', value: fmt(data.approved.length), hint: 'ຄັ້ງ (ອະນຸມັດແລ້ວ)', icon: Route },
    { label: 'ຊົ່ວໂມງນຳໃຊ້', value: fmt(data.totalHours, 1), hint: 'ຊົ່ວໂມງ ໃນເວລາເຮັດວຽກ', icon: Clock },
    { label: 'ອັດຕາການນຳໃຊ້ລົດ', value: `${fmt(data.utilization, 1)}%`, hint: 'ທຽບກັບເວລາເຮັດວຽກ 07–19', icon: CarFront },
    { label: 'ອັດຕາອະນຸມັດ', value: `${fmt(data.approvalRate)}%`, hint: `ຈາກ ${data.inPeriod.length} ຄຳຮ້ອງ`, icon: CheckCircle2 },
  ]

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="size-5 text-primary" aria-hidden="true" />
            ສະຖິຕິການນຳໃຊ້ລົດ
          </CardTitle>
          <CardDescription>ສະຫຼຸບການຈອງ ແລະ ການນຳໃຊ້ລົດຕາມຊ່ວງເວລາທີ່ເລືອກ.</CardDescription>
          <CardAction>
            <div role="radiogroup" aria-label="ຊ່ວງເວລາ" className="flex rounded-lg border bg-muted/50 p-0.5">
              {PERIODS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  role="radio"
                  aria-checked={period === p.value}
                  onClick={() => setPeriod(p.value)}
                  className={cn(
                    'rounded-md px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    period === p.value && 'bg-background text-foreground shadow-sm',
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-2">
            <DeptStaffFilter
              idPrefix="s"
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
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.label} className="flex flex-col gap-1 rounded-xl border bg-muted/30 p-4">
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <t.icon className="size-4" aria-hidden="true" />
                  {t.label}
                </span>
                <span className="text-3xl font-semibold tabular-nums">{t.value}</span>
                <span className="text-xs text-muted-foreground">{t.hint}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="ການເດີນທາງລາຍເດືອນ" description="ຈຳນວນການຈອງທີ່ອະນຸມັດ, 6 ເດືອນຫຼ້າສຸດ">
          <MonthlyBars months={data.months} />
        </ChartCard>

        <ChartCard title="ສະຖານະຄຳຮ້ອງ" description={`ທັງໝົດ ${data.inPeriod.length} ຄຳຮ້ອງ ໃນຊ່ວງທີ່ເລືອກ`}>
          <StatusBreakdown items={data.byStatus} total={data.inPeriod.length} />
        </ChartCard>

        <ChartCard title="ຊົ່ວໂມງນຳໃຊ້ຕາມລົດ" description="ລຽງຈາກໃຊ້ຫຼາຍສຸດ">
          <HBars
            rows={data.byVehicle.map((v) => ({
              key: v.id,
              label: v.label,
              sub: v.sub,
              value: v.hours,
              display: `${fmt(v.hours, 1)} ຊມ`,
              tip: `${v.label} (${v.sub}) · ${fmt(v.hours, 1)} ຊົ່ວໂມງ · ${v.trips} ຄັ້ງ`,
            }))}
          />
        </ChartCard>

        <ChartCard
          title={dept === 'all' ? 'ພະແນກທີ່ໃຊ້ລົດຫຼາຍສຸດ' : `ພະນັກງານທີ່ໃຊ້ລົດຫຼາຍສຸດ · ${dept}`}
          description="ຈຳນວນການເດີນທາງທີ່ອະນຸມັດ"
        >
          <HBars
            rows={data.byDept.map((d) => ({
              key: d.label,
              label: d.label,
              value: d.trips,
              display: `${d.trips} ຄັ້ງ`,
              tip: `${d.label} · ${d.trips} ຄັ້ງ`,
            }))}
          />
        </ChartCard>
      </div>
    </div>
  )
}

function ChartCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function Empty() {
  return <p className="py-10 text-center text-sm text-muted-foreground">ຍັງບໍ່ມີຂໍ້ມູນໃນຊ່ວງນີ້</p>
}

function MonthlyBars({
  months,
}: {
  months: { key: string; label: string; full: string; trips: number; hours: number; current: boolean }[]
}) {
  const max = Math.max(1, ...months.map((m) => m.trips))
  const ticks = [max, Math.round(max / 2), 0].filter((v, i, a) => a.indexOf(v) === i)

  return (
    <div className="flex gap-2">
      <div className="flex h-48 flex-col justify-between pb-6 text-right text-[11px] tabular-nums text-muted-foreground">
        {ticks.map((t) => (
          <span key={t} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
            {t}
          </span>
        ))}
      </div>
      <div className="relative flex-1">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
          <span className="border-t border-dashed border-border" />
          <span className="border-t border-dashed border-border" />
          <span className="border-t border-border" />
        </div>
        <ul className="relative flex h-48 items-end gap-3">
          {months.map((m) => (
            <li key={m.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      className="group flex w-full flex-1 flex-col items-center justify-end outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label={`${m.full}: ${m.trips} ຄັ້ງ`}
                    />
                  }
                >
                  <span className="mb-1 text-xs font-medium tabular-nums text-foreground">{m.trips > 0 ? m.trips : ''}</span>
                  <span
                    className={cn(
                      'w-full max-w-10 rounded-t-[4px] transition-opacity group-hover:opacity-80',
                      m.current ? 'bg-primary' : 'bg-primary/55',
                    )}
                    style={{ height: `${(m.trips / max) * 100}%`, minHeight: m.trips > 0 ? 2 : 0 }}
                  />
                </TooltipTrigger>
                <TooltipContent>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-semibold">ເດືອນ {m.full}</span>
                    <span>{m.trips} ການເດີນທາງ</span>
                    <span className="opacity-80">{fmt(m.hours, 1)} ຊົ່ວໂມງ</span>
                  </div>
                </TooltipContent>
              </Tooltip>
              <span className={cn('h-5 text-xs text-muted-foreground', m.current && 'font-semibold text-foreground')}>
                {m.label}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function StatusBreakdown({
  items,
  total,
}: {
  items: { status: BookingStatus; className: string; label: string; count: number }[]
  total: number
}) {
  if (total === 0) return <Empty />
  const shown = items.filter((i) => i.count > 0)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex h-8 w-full gap-0.5 overflow-hidden rounded-md" role="img" aria-label="ສັດສ່ວນສະຖານະຄຳຮ້ອງ">
        {shown.map((i) => (
          <Tooltip key={i.status}>
            <TooltipTrigger
              render={<span className={cn('h-full transition-opacity hover:opacity-80', i.className)} />}
              style={{ width: `${(i.count / total) * 100}%` }}
            />
            <TooltipContent>
              {i.label}: {i.count} ({fmt((i.count / total) * 100)}%)
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-3">
        {items.map((i) => (
          <li key={i.status} className="flex items-center gap-3 rounded-lg border p-3">
            <span className={cn('size-3 shrink-0 rounded-sm', i.className)} aria-hidden="true" />
            <span className="flex-1 text-sm">{i.label}</span>
            <span className="flex flex-col items-end leading-tight">
              <span className="text-lg font-semibold tabular-nums">{i.count}</span>
              <span className="text-[11px] tabular-nums text-muted-foreground">{fmt((i.count / total) * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function HBars({
  rows,
}: {
  rows: { key: string; label: string; sub?: string; value: number; display: string; tip: string }[]
}) {
  if (rows.length === 0 || rows.every((r) => r.value === 0)) return <Empty />
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.key}>
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  className="group grid w-full grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              }
            >
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="truncate text-sm">{r.label}</span>
                {r.sub && <span className="truncate text-[11px] text-muted-foreground">{r.sub}</span>}
              </span>
              <span className="h-5 rounded-r-[4px] bg-muted/60">
                <span
                  className="block h-full rounded-r-[4px] bg-primary transition-opacity group-hover:opacity-80"
                  style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value > 0 ? 2 : 0 }}
                />
              </span>
              <span className="w-16 text-right text-xs font-medium tabular-nums">{r.display}</span>
            </TooltipTrigger>
            <TooltipContent>{r.tip}</TooltipContent>
          </Tooltip>
        </li>
      ))}
    </ul>
  )
}
