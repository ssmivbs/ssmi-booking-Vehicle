'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Bell, BellRing, CalendarClock, Inbox } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useBookingStore } from '@/components/booking-store'
import { StatusBadge } from '@/components/status-badge'
import { type Booking, type BookingStatus, formatDateTime, formatRange } from '@/lib/booking-data'
import { cn } from '@/lib/utils'

/**
 * Notifications for the requester: their request was approved by the department head,
 * fully approved, or rejected. Worked out on the client from the live bookings list,
 * so it needs no backend; it reaches the user while the app is open in a tab.
 */

/** Statuses the requester is told about. Cancelling is their own action. */
const NOTIFY_STATUSES: BookingStatus[] = ['head_approved', 'approved', 'rejected']

const DAY = 24 * 60 * 60 * 1000
/** Updates shown in the list. */
const LIST_DAYS = 30
/** An update older than this never counts as unread (e.g. on first use). */
const UNREAD_DAYS = 7
const LIST_LIMIT = 15

/** Event the user portal listens to, to switch to the "my bookings" tab. */
export const OPEN_MY_BOOKINGS_EVENT = 'open-my-bookings'

const seenKey = (uid: string) => `request-notif-seen:${uid}`

function readSeen(uid: string): Record<string, BookingStatus> {
  try {
    return JSON.parse(localStorage.getItem(seenKey(uid)) ?? '{}')
  } catch {
    return {}
  }
}

function writeSeen(uid: string, seen: Record<string, BookingStatus>) {
  try {
    localStorage.setItem(seenKey(uid), JSON.stringify(seen))
  } catch {
    // Unread marks are only a convenience.
  }
}

function updateTime(b: Booking) {
  return new Date(b.updatedAt ?? b.start).getTime()
}

/** Title and body of the message for a booking's current status. */
export function describeUpdate(b: Booking, vehicleLabel: string) {
  switch (b.status) {
    case 'head_approved':
      return {
        title: `ຫົວໜ້າພະແນກອະນຸມັດ ຄຳຂໍ ${b.id} ແລ້ວ`,
        body: `${b.headApprovedByName ? `ໂດຍ ${b.headApprovedByName}. ` : ''}ລໍຖ້າການຢືນຢັນຂັ້ນສຸດທ້າຍ.`,
      }
    case 'approved':
      return {
        title: `ຄຳຂໍ ${b.id} ອະນຸມັດແລ້ວ`,
        body: `${vehicleLabel} · ${formatRange(b.start, b.end)}. ຮັບກະແຈລົດໄດ້.`,
      }
    case 'rejected':
      return {
        title: `ຄຳຂໍ ${b.id} ຖືກປະຕິເສດ`,
        body: b.rejectionReason ? `ເຫດຜົນ: ${b.rejectionReason}` : 'ກະລຸນາກວດສອບລາຍລະອຽດ.',
      }
    default:
      return { title: b.id, body: '' }
  }
}

/** Goes to the user portal's "my bookings" tab, from any page. */
function useOpenMyBookings() {
  const router = useRouter()
  const pathname = usePathname()
  return useCallback(() => {
    if (pathname === '/') window.dispatchEvent(new Event(OPEN_MY_BOOKINGS_EVENT))
    else router.push('/?tab=mine')
  }, [pathname, router])
}

/** The signed-in user's request updates, newest first, with read state kept in localStorage. */
export function useMyRequestUpdates() {
  const { bookings, user } = useBookingStore()
  const [seen, setSeen] = useState<Record<string, BookingStatus>>({})

  useEffect(() => setSeen(readSeen(user.id)), [user.id])

  const now = Date.now()
  const updates = bookings
    .filter(
      (b) =>
        b.requesterId === user.id &&
        NOTIFY_STATUSES.includes(b.status) &&
        now - updateTime(b) < LIST_DAYS * DAY,
    )
    .sort((a, b) => updateTime(b) - updateTime(a))
    .slice(0, LIST_LIMIT)

  const isUnread = (b: Booking) => seen[b.id] !== b.status && now - updateTime(b) < UNREAD_DAYS * DAY
  const unread = updates.filter(isUnread)

  const markAllSeen = useCallback(() => {
    if (unread.length === 0) return
    const next = { ...readSeen(user.id) }
    for (const b of unread) next[b.id] = b.status
    writeSeen(user.id, next)
    setSeen(next)
  }, [unread, user.id])

  return { updates, unread, isUnread, markAllSeen }
}

/**
 * Mounted once per page: when one of the user's requests changes status while the app
 * is open, shows a toast, and a browser notification if the tab is in the background.
 */
export function RequestStatusWatcher() {
  const { bookings, vehicles, user } = useBookingStore()
  const openMyBookings = useOpenMyBookings()
  const last = useRef<Map<string, BookingStatus> | null>(null)

  useEffect(() => {
    const mine = bookings.filter((b) => b.requesterId === user.id)
    const prev = last.current
    last.current = new Map(mine.map((b) => [b.id, b.status]))
    // The first list is the starting point, not news.
    if (!prev) return

    for (const b of mine) {
      const before = prev.get(b.id)
      if (!before || before === b.status || !NOTIFY_STATUSES.includes(b.status)) continue
      const v = vehicles.find((x) => x.id === b.vehicleId)
      const { title, body } = describeUpdate(b, v ? `${v.model} ${v.plate}` : 'ລົດ')

      const show = b.status === 'rejected' ? toast.error : b.status === 'approved' ? toast.success : toast.info
      show(title, { description: body, duration: 10_000, action: { label: 'ເບິ່ງ', onClick: openMyBookings } })

      if (
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted' &&
        document.visibilityState === 'hidden'
      ) {
        const n = new Notification(title, { body, tag: `${b.id}:${b.status}`, icon: '/ssmi-icon.png' })
        n.onclick = () => {
          window.focus()
          openMyBookings()
          n.close()
        }
      }
    }
  }, [bookings, vehicles, user.id, openMyBookings])

  return null
}

/** Offers to turn on browser notifications while the browser has not been asked yet. */
function BrowserNotificationPrompt() {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('unsupported')

  useEffect(() => {
    setPermission(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)
  }, [])

  if (permission !== 'default') return null
  return (
    <div className="flex items-center gap-2 border-t bg-muted/50 px-4 py-2.5">
      <BellRing className="size-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="flex-1 text-xs text-muted-foreground">ຮັບການແຈ້ງເຕືອນ ເຖິງວ່າຈະເປີດແຖບອື່ນຢູ່</span>
      <Button
        size="xs"
        variant="outline"
        onClick={async () => setPermission(await Notification.requestPermission())}
      >
        ເປີດໃຊ້
      </Button>
    </div>
  )
}

/** List of the user's request updates; `fresh` marks the ones that were unread when opened. */
export function MyRequestUpdatesList({
  updates,
  fresh,
  onPick,
}: {
  updates: Booking[]
  fresh: Set<string>
  onPick: () => void
}) {
  const { vehicles } = useBookingStore()
  if (updates.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-muted-foreground">
        <Inbox className="size-8" aria-hidden="true" />
        <span>ຍັງບໍ່ມີການແຈ້ງເຕືອນ</span>
      </div>
    )
  }
  return (
    <ul className="py-1">
      {updates.map((b) => {
        const v = vehicles.find((x) => x.id === b.vehicleId)
        const { title, body } = describeUpdate(b, v ? `${v.model} ${v.plate}` : 'ລົດ')
        const isFresh = fresh.has(b.id)
        return (
          <li key={b.id}>
            <button
              type="button"
              onClick={onPick}
              className={cn(
                'flex w-full items-start gap-3 px-4 py-3 text-left outline-none hover:bg-muted focus-visible:bg-muted',
                isFresh && 'bg-primary/5',
              )}
            >
              <span
                className={cn('mt-2 size-2 shrink-0 rounded-full', isFresh ? 'bg-primary' : 'bg-transparent')}
                aria-hidden="true"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-sm leading-snug">
                  {isFresh && <span className="sr-only">ໃໝ່: </span>}
                  <span className="font-semibold">{title}</span>
                </p>
                <p className="text-xs text-muted-foreground">{body}</p>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
                  {formatDateTime(b.updatedAt ?? b.start)}
                </span>
                <StatusBadge status={b.status} branch={b} className="mt-0.5" />
              </div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Keeps the unread marks of the moment the popover opened, so the dots stay visible
 * while it is open, and marks everything read.
 */
export function useFreshOnOpen(unread: Booking[], markAllSeen: () => void) {
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const onOpenChange = (open: boolean) => {
    if (open) {
      setFresh(new Set(unread.map((b) => b.id)))
      markAllSeen()
    }
  }
  return { fresh, onOpenChange }
}

/** Bell for staff: updates on their own requests. */
export function UserNotificationBell() {
  const [open, setOpen] = useState(false)
  const { updates, unread, markAllSeen } = useMyRequestUpdates()
  const { fresh, onOpenChange } = useFreshOnOpen(unread, markAllSeen)
  const openMyBookings = useOpenMyBookings()

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        onOpenChange(o)
      }}
    >
      <PopoverTrigger
        render={<Button variant="ghost" size="icon" className="relative" />}
        aria-label={unread.length > 0 ? `ມີ ${unread.length} ການແຈ້ງເຕືອນໃໝ່` : 'ການແຈ້ງເຕືອນ'}
      >
        <Bell />
        {unread.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-white">
            {unread.length > 9 ? '9+' : unread.length}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1rem))] gap-0 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <span className="font-semibold">ການແຈ້ງເຕືອນ</span>
          <span className="text-xs text-muted-foreground">ສະຖານະຄຳຂໍຂອງທ່ານ</span>
        </div>
        <div className="max-h-[60svh] overflow-y-auto">
          <MyRequestUpdatesList
            updates={updates}
            fresh={fresh}
            onPick={() => {
              setOpen(false)
              openMyBookings()
            }}
          />
        </div>
        <BrowserNotificationPrompt />
      </PopoverContent>
    </Popover>
  )
}

export { BrowserNotificationPrompt, useOpenMyBookings }
