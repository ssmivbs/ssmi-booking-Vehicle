'use client'

import * as React from 'react'
import { Input } from '@/components/ui/input'
import { formatDate, formatDateTime } from '@/lib/booking-data'
import { cn } from '@/lib/utils'

type DateInputProps = Omit<React.ComponentProps<'input'>, 'type' | 'value'> & {
  /** 'date' → ວວ/ດດ/ປປປປ, 'datetime-local' → ວວ/ດດ/ປປປປ ຊຊ:ນນ */
  type?: 'date' | 'datetime-local'
  value: string
}

/**
 * Native date picker whose visible text is always ວັນທີ/ເດືອນ/ປີ (24h time),
 * regardless of the browser/OS locale. The native input keeps the picker,
 * min/max and keyboard support; only its own text is hidden under an overlay.
 */
export function DateInput({ type = 'date', value, className, onClick, ...props }: DateInputProps) {
  const display = value
    ? type === 'date'
      ? formatDate(`${value}T00:00`)
      : formatDateTime(value)
    : ''
  const placeholder = type === 'date' ? 'ວວ/ດດ/ປປປປ' : 'ວວ/ດດ/ປປປປ ຊຊ:ນນ'

  return (
    <div className="relative w-full">
      <Input
        {...props}
        type={type}
        value={value}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker?.()
          } catch {
            // showPicker can throw if not user-activated or unsupported; ignore.
          }
          onClick?.(e)
        }}
        className={cn(
          'cursor-pointer text-transparent [&::-webkit-datetime-edit]:opacity-0',
          className,
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-base md:text-sm',
          !display && 'text-muted-foreground',
        )}
      >
        {display || placeholder}
      </span>
    </div>
  )
}
