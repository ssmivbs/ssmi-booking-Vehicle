'use client'

import { useState } from 'react'
import { Car } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import type { Vehicle } from '@/lib/booking-data'

/** Longest side of a stored vehicle photo, in pixels. */
const PHOTO_MAX_SIZE = 800
/** Stored photos live inside the vehicle document (1 MiB cap), so keep them well under it. */
const PHOTO_MAX_CHARS = 300 * 1024

/**
 * Shrinks a picked image to a JPEG data URL small enough to keep in the vehicle document.
 * Lowers the quality step by step until it fits.
 */
export async function resizeVehiclePhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('ກະລຸນາເລືອກໄຟລ໌ຮູບພາບ')
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('ອ່ານຮູບພາບບໍ່ໄດ້'))
      el.src = url
    })
    const scale = Math.min(1, PHOTO_MAX_SIZE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('ບຣາວເຊີບໍ່ຮອງຮັບການປັບຂະໜາດຮູບ')
    // White behind transparent PNGs, since JPEG has no alpha.
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.82, 0.7, 0.55, 0.4]) {
      const data = canvas.toDataURL('image/jpeg', quality)
      if (data.length <= PHOTO_MAX_CHARS) return data
    }
    throw new Error('ຮູບໃຫຍ່ເກີນໄປ, ກະລຸນາເລືອກຮູບອື່ນ')
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * The vehicle's photo, or a car icon when it has none. Size it with className.
 * A photo opens full size on click, unless zoomable is false (e.g. inside a select item).
 */
export function VehiclePhoto({
  vehicle,
  className,
  zoomable = true,
}: {
  vehicle: Pick<Vehicle, 'photo' | 'model' | 'plate'> | undefined
  className?: string
  zoomable?: boolean
}) {
  const [open, setOpen] = useState(false)
  const frame = cn(
    'flex shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground',
    className,
  )
  if (!vehicle?.photo) {
    return (
      <span className={frame}>
        <Car className="size-1/2 max-h-10 max-w-10" aria-hidden="true" />
      </span>
    )
  }
  const label = `${vehicle.model} ${vehicle.plate}`
  // eslint-disable-next-line @next/next/no-img-element -- data URL, nothing for next/image to optimize
  const img = <img src={vehicle.photo} alt={label} className="size-full object-cover" />
  if (!zoomable) return <span className={frame}>{img}</span>
  return (
    <>
      <button
        type="button"
        className={cn(frame, 'cursor-zoom-in transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none')}
        onClick={(e) => {
          // Keep the click from reaching a row or card that has its own click action.
          e.stopPropagation()
          setOpen(true)
        }}
        aria-label={`ເບິ່ງຮູບ ${label}`}
        title="ກົດເພື່ອເບິ່ງຮູບໃຫຍ່"
      >
        {img}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{vehicle.model}</DialogTitle>
            <DialogDescription>{vehicle.plate}</DialogDescription>
          </DialogHeader>
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
          <img src={vehicle.photo} alt={label} className="max-h-[75svh] w-full rounded-md object-contain" />
        </DialogContent>
      </Dialog>
    </>
  )
}
