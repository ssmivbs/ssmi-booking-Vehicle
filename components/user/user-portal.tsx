'use client'

import { useEffect, useState } from 'react'
import { BarChart3, CalendarClock, CarFront, ClipboardList, FilePlus2, Plus } from 'lucide-react'
import { LiveClock } from '@/components/live-clock'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useBookingStore } from '@/components/booking-store'
import { cn } from '@/lib/utils'
import { AvailabilityView } from './availability-view'
import { BookingForm, type BookingPrefill } from './booking-form'
import { MyBookings } from './my-bookings'
import { UsageStats } from '@/components/usage-stats'
import { OPEN_MY_BOOKINGS_EVENT } from '@/components/request-notifications'
import { ACTIVE_STATUSES, type Booking } from '@/lib/booking-data'

export function UserPortal() {
  const { bookings, user, vehicles, now } = useBookingStore()
  const [tab, setTab] = useState('availability')

  // A notification opens "my bookings": by event on this page, or ?tab=mine from another page.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('tab') === 'mine') {
      setTab('mine')
      window.history.replaceState(null, '', window.location.pathname)
    }
    const open = () => {
      setEditing(null)
      setTab('mine')
    }
    window.addEventListener(OPEN_MY_BOOKINGS_EVENT, open)
    return () => window.removeEventListener(OPEN_MY_BOOKINGS_EVENT, open)
  }, [])
  const [prefill, setPrefill] = useState<BookingPrefill | null>(null)
  const [editing, setEditing] = useState<Booking | null>(null)

  /** Opens the request form blank (or prefilled from the timetable), leaving any edit. */
  const startNewRequest = (p: BookingPrefill | null = null) => {
    setEditing(null)
    setPrefill(p)
    setTab('request')
  }

  const myActive = bookings.filter(
    (b) => b.requesterId === user.id && ACTIVE_STATUSES.includes(b.status),
  ).length

  const busyNow = new Set(
    bookings
      .filter((b) => b.status === 'approved' && new Date(b.start) <= now && new Date(b.end) > now)
      .map((b) => b.vehicleId),
  )
  const availableNow = vehicles.filter((v) => v.status === 'available' && !busyNow.has(v.id)).length
  const maintenance = vehicles.filter((v) => v.status === 'maintenance').length

  const stats = [
    { label: 'ລົດວ່າງຕອນນີ້', value: availableNow, tone: 'text-success', icon: CarFront },
    { label: 'ກຳລັງໃຊ້ງານ', value: busyNow.size, tone: 'text-primary' },
    { label: 'ສ້ອມແປງ', value: maintenance, tone: 'text-orange-600 dark:text-orange-400' },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            ນຳໃຊ້ລົດຫ້ອງການດ້ວຍຄວາມສະດວກ ແລະ ປອດໄພ
          </h1>
          <p className="text-sm text-muted-foreground text-pretty">ກວດສອບລົດທີ່ວ່າງຂອງຫ້ອງການ</p>
        </div>

        <div className="flex flex-col gap-2 lg:items-end">
        <div className="flex flex-wrap items-center gap-3">
          {stats.map((s) => (
            <div
              key={s.label}
              className="flex min-w-32 items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-sm"
            >
              {s.icon && <s.icon className={cn('size-7 shrink-0', s.tone)} aria-hidden="true" />}
              <div className="flex flex-col leading-tight">
                <span className="text-sm text-foreground">{s.label}</span>
                <span className={cn('text-2xl font-bold tabular-nums', s.tone)}>{s.value}</span>
              </div>
            </div>
          ))}
          <Button
            size="lg"
            className="h-11 px-5 has-data-[icon=inline-start]:pl-4"
            onClick={() => startNewRequest()}
          >
            <Plus data-icon="inline-start" />
            ຂໍຈອງລົດໃໝ່
          </Button>
        </div>
        <LiveClock />
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(String(v))} className="gap-6">
        <TabsList variant="pill" className="w-full justify-start sm:w-fit">
          <TabsTrigger value="availability">
            <CalendarClock data-icon="inline-start" />
            <span>ຕາຕະລາງລົດວ່າງ</span>
          </TabsTrigger>
          <TabsTrigger value="request">
            <FilePlus2 data-icon="inline-start" />
            <span>{editing ? 'ແກ້ໄຂຄຳຮ້ອງ' : 'ຟອມຂໍຈອງລົດ'}</span>
          </TabsTrigger>
          <TabsTrigger value="mine">
            <ClipboardList data-icon="inline-start" />
            <span>ຕິດຕາມສະຖານະ</span>
            {myActive > 0 && (
              <span className="ml-1 rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                {myActive}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="stats">
            <BarChart3 data-icon="inline-start" />
            <span>ສະຖິຕິການນຳໃຊ້</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="availability">
          <AvailabilityView onBook={(p) => startNewRequest(p)} />
        </TabsContent>
        <TabsContent value="request">
          <BookingForm
            key={editing ? `edit-${editing.id}` : prefill ? `${prefill.vehicleId}-${prefill.start}` : 'blank'}
            prefill={prefill}
            editing={editing}
            onSubmitted={() => {
              setPrefill(null)
              setEditing(null)
              setTab('mine')
            }}
            onCancelEdit={() => {
              setEditing(null)
              setTab('mine')
            }}
          />
        </TabsContent>
        <TabsContent value="stats">
          <UsageStats />
        </TabsContent>
        <TabsContent value="mine">
          <MyBookings
            onNewRequest={() => startNewRequest()}
            onEdit={(b) => {
              setPrefill(null)
              setEditing(b)
              setTab('request')
            }}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
