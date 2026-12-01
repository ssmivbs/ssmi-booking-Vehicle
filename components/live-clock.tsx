'use client'

import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { cn } from '@/lib/utils'

const LAO_MONTHS = [
  'ມັງກອນ', 'ກຸມພາ', 'ມີນາ', 'ເມສາ', 'ພຶດສະພາ', 'ມິຖຸນາ',
  'ກໍລະກົດ', 'ສິງຫາ', 'ກັນຍາ', 'ຕຸລາ', 'ພະຈິກ', 'ທັນວາ',
]
const LAO_WEEKDAYS = ['ວັນອາທິດ', 'ວັນຈັນ', 'ວັນອັງຄານ', 'ວັນພຸດ', 'ວັນພະຫັດ', 'ວັນສຸກ', 'ວັນເສົາ']

export function LiveClock({ className }: { className?: string }) {
  // Start as null so the server render and first client render match (no hydration mismatch).
  const [time, setTime] = useState<Date | null>(null)

  useEffect(() => {
    setTime(new Date())
    const id = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  if (!time) return <div className={cn('h-5', className)} aria-hidden="true" />

  const pad = (n: number) => String(n).padStart(2, '0')
  const clock = `${pad(time.getHours())}:${pad(time.getMinutes())}:${pad(time.getSeconds())}`
  const date = `${LAO_WEEKDAYS[time.getDay()]} ທີ ${time.getDate()} ${LAO_MONTHS[time.getMonth()]} ${time.getFullYear()}`

  return (
    <div className={cn('flex items-center gap-2 text-sm text-muted-foreground', className)}>
      <Clock className="size-4" aria-hidden="true" />
      <span className="font-semibold tabular-nums text-foreground">{clock}</span>
      <span aria-hidden="true">·</span>
      <span>{date}</span>
    </div>
  )
}
