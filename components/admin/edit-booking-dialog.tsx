'use client'

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { BookingForm } from '@/components/user/booking-form'
import type { Booking } from '@/lib/booking-data'

/** Admin: edits any pending or approved request in a dialog, using the same form users fill in. */
export function EditBookingDialog({
  booking,
  onClose,
}: {
  booking: Booking | null
  onClose: () => void
}) {
  return (
    <Dialog open={!!booking} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto p-0 sm:max-w-2xl">
        <DialogTitle className="sr-only">ແກ້ໄຂຄຳຮ້ອງ {booking?.id}</DialogTitle>
        {booking && (
          <BookingForm
            key={booking.id}
            compact
            prefill={null}
            editing={booking}
            onSubmitted={onClose}
            onCancelEdit={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Admins may edit requests that are still waiting or approved, as long as the trip has not started. */
export const adminCanEdit = (b: Booking, now: Date) =>
  (b.status === 'pending' || b.status === 'head_approved' || b.status === 'approved') && new Date(b.start) > now
