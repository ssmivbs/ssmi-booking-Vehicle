'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import {
  type DocumentData,
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { toast } from 'sonner'
import { db } from '@/lib/firebase'
import { useAuth } from '@/components/auth-provider'
import {
  ALL_BRANCHES,
  BRANCHES,
  branchOf,
  isAdminRole,
  isSingleStepBranch,
  isSuperAdmin,
  type Booking,
  type Role,
  type UserProfile,
  type Vehicle,
} from '@/lib/booking-data'

export type { Role }

export type NewBooking = Pick<
  Booking,
  'vehicleId' | 'start' | 'end' | 'destination' | 'purpose' | 'driver' | 'department' | 'companions'
> & {
  /** Optional PDF evidence for the trip; stored in Firestore at bookingFiles/{bookingId}. */
  attachment: File | null
}

/** Same fields as a new booking; `attachment` null keeps the saved PDF (if any). */
export type BookingEdit = NewBooking

interface BookingStore {
  now: Date
  user: UserProfile
  /**
   * Province being viewed. Staff and province admins are locked to their own;
   * a superadmin can pick any province or ALL_BRANCHES.
   */
  branch: string
  setBranch: (branch: string) => void
  /** Vehicles and bookings of the viewed province only. */
  vehicles: Vehicle[]
  bookings: Booking[]
  /** Saves the PDF (when given), then the booking. Rejects if either write fails. */
  addBooking: (input: NewBooking) => Promise<Booking>
  /**
   * Saves changes to a request. Users may edit their own pending requests; admins
   * may edit any pending or approved one. The PDF is replaced only when a new file
   * is given. Rejects if the request is no longer editable.
   */
  updateBooking: (id: string, input: BookingEdit) => Promise<void>
  /** Opens the booking's PDF evidence in a new tab. */
  openAttachment: (id: string) => Promise<void>
  cancelBooking: (id: string) => void
  /** Step 1 (pending → head_approved) or step 2 (head_approved → approved), by the booking's current status. */
  approveBooking: (booking: Booking) => void
  /** Hands the vehicle back now, before the booked end; the rest of the slot becomes free. */
  returnEarly: (id: string) => Promise<void>
  rejectBooking: (id: string, reason: string) => void
  /** `branch` defaults to the viewed province. */
  addVehicle: (vehicle: Omit<Vehicle, 'id'>) => void
  updateVehicle: (vehicle: Vehicle) => void
  deleteVehicle: (id: string) => void
  /** Moves a vehicle to another province, recording where it came from and who moved it. */
  transferVehicle: (vehicle: Vehicle, toBranch: string) => Promise<void>
}

const BookingContext = createContext<BookingStore | null>(null)

/** Readable booking code, e.g. BK-M3X9K2QF. Used as the Firestore document id. */
function newBookingId() {
  const time = Date.now().toString(36).toUpperCase().slice(-6)
  const rand = Math.random().toString(36).slice(2, 4).toUpperCase()
  return `BK-${time}${rand}`
}

const toIso = (v: unknown) => (v instanceof Timestamp ? v.toDate().toISOString() : String(v ?? ''))

function toBooking(id: string, d: DocumentData): Booking {
  return {
    id,
    vehicleId: d.vehicleId,
    requesterId: d.requesterId,
    requester: d.requester,
    department: d.department ?? '',
    ...(d.branch !== undefined ? { branch: d.branch } : {}),
    start: toIso(d.start),
    end: toIso(d.end),
    destination: d.destination,
    purpose: d.purpose,
    driver: d.driver,
    ...(d.companions ? { companions: d.companions } : {}),
    ...(d.attachmentName ? { attachmentName: d.attachmentName } : {}),
    status: d.status,
    ...(d.rejectionReason ? { rejectionReason: d.rejectionReason } : {}),
    ...(d.headApprovedByName ? { headApprovedByName: d.headApprovedByName } : {}),
    ...(d.returnedAt ? { returnedAt: toIso(d.returnedAt) } : {}),
    ...(d.updatedAt ? { updatedAt: toIso(d.updatedAt) } : {}),
  }
}

function toVehicle(id: string, d: DocumentData): Vehicle {
  return {
    id,
    plate: d.plate,
    model: d.model,
    type: d.type,
    seats: d.seats,
    status: d.status,
    ...(d.branch !== undefined ? { branch: d.branch } : {}),
    ...(d.photo ? { photo: d.photo } : {}),
    ...(d.transferredFrom ? { transferredFrom: d.transferredFrom } : {}),
    ...(d.transferredAt ? { transferredAt: toIso(d.transferredAt) } : {}),
    ...(d.transferredByName ? { transferredByName: d.transferredByName } : {}),
  }
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/** Firestore writes show up locally right away; this only reports a failure (e.g. permission denied). */
function report(promise: Promise<unknown>) {
  promise.catch((err) => {
    console.error(err)
    toast.error('Could not save to the server', { description: err?.message ?? String(err) })
  })
}

export function BookingProvider({
  children,
  fallback,
}: {
  children: React.ReactNode
  fallback: React.ReactNode
}) {
  const { profile } = useAuth()
  const [now] = useState(() => new Date())
  const [vehicles, setVehicles] = useState<Vehicle[] | null>(null)
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [pickedBranch, setPickedBranch] = useState<string>(() => {
    try {
      return localStorage.getItem('branch-view') ?? ALL_BRANCHES
    } catch {
      return ALL_BRANCHES
    }
  })

  useEffect(() => {
    const onError = (what: string, clear: () => void) => (err: Error) => {
      console.error(err)
      toast.error(`Could not load ${what}`, { description: err.message })
      clear()
    }
    const unsubVehicles = onSnapshot(
      query(collection(db, 'vehicles'), orderBy('model')),
      (snap) => setVehicles(snap.docs.map((d) => toVehicle(d.id, d.data({ serverTimestamps: 'estimate' })))),
      onError('vehicles', () => setVehicles([])),
    )
    const unsubBookings = onSnapshot(
      query(collection(db, 'bookings'), orderBy('start', 'desc')),
      // 'estimate' so a just-written serverTimestamp (early return) is a date, not null.
      (snap) => setBookings(snap.docs.map((d) => toBooking(d.id, d.data({ serverTimestamps: 'estimate' })))),
      onError('bookings', () => setBookings([])),
    )
    return () => {
      unsubVehicles()
      unsubBookings()
    }
  }, [])

  const value = useMemo<BookingStore | null>(() => {
    if (!profile || !vehicles || !bookings) return null

    const superadmin = isSuperAdmin(profile.role)
    const validPick = pickedBranch === ALL_BRANCHES || (BRANCHES as readonly string[]).includes(pickedBranch)
    const branch = superadmin ? (validPick ? pickedBranch : ALL_BRANCHES) : branchOf(profile)
    const inView = (x: { branch?: string }) => branch === ALL_BRANCHES || branchOf(x) === branch

    const setStatus = (id: string, patch: Record<string, unknown>) =>
      report(updateDoc(doc(db, 'bookings', id), { ...patch, updatedAt: serverTimestamp() }))

    return {
      now,
      user: profile,
      branch,
      setBranch: (b) => {
        if (!superadmin) return
        setPickedBranch(b)
        try {
          localStorage.setItem('branch-view', b)
        } catch {
          // Remembering the choice is only a convenience.
        }
      },
      vehicles: vehicles.filter(inView),
      bookings: bookings.filter(inView),
      addBooking: async ({ attachment, companions, ...input }) => {
        const id = newBookingId()
        // Kept out of the booking doc so the live bookings list stays small.
        // Saved first so a booking never points at a missing file.
        if (attachment) {
          await setDoc(doc(db, 'bookingFiles', id), {
            name: attachment.name,
            dataUrl: await readAsDataUrl(attachment),
            uploadedBy: profile.id,
            createdAt: serverTimestamp(),
          })
        }

        const booking: Booking = {
          ...input,
          ...(companions ? { companions } : {}),
          ...(attachment ? { attachmentName: attachment.name } : {}),
          id,
          requesterId: profile.id,
          requester: profile.name,
          department: input.department || profile.department,
          // A booking belongs to the province of the vehicle it books.
          branch: branchOf(vehicles.find((v) => v.id === input.vehicleId) ?? profile),
          status: 'pending',
        }
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id: _docId, start, end, ...data } = booking
        await setDoc(doc(db, 'bookings', id), {
          ...data,
          start: Timestamp.fromDate(new Date(start)),
          end: Timestamp.fromDate(new Date(end)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
        return booking
      },
      updateBooking: async (id, { attachment, companions, start, end, ...input }) => {
        // The admin may have acted on it while the user was editing.
        const status = (await getDoc(doc(db, 'bookings', id))).data()?.status
        const editable = isAdminRole(profile.role)
          ? status === 'pending' || status === 'head_approved' || status === 'approved'
          : status === 'pending'
        if (!editable) {
          throw new Error(
            isAdminRole(profile.role)
              ? 'ຄຳຮ້ອງນີ້ຖືກປະຕິເສດ ຫຼື ຍົກເລີກແລ້ວ, ແກ້ໄຂບໍ່ໄດ້.'
              : 'ຄຳຮ້ອງນີ້ຖືກພິຈາລະນາແລ້ວ, ແກ້ໄຂບໍ່ໄດ້.',
          )
        }
        if (attachment) {
          await setDoc(doc(db, 'bookingFiles', id), {
            name: attachment.name,
            dataUrl: await readAsDataUrl(attachment),
            uploadedBy: profile.id,
            createdAt: serverTimestamp(),
          })
        }
        const vehicle = vehicles.find((v) => v.id === input.vehicleId)
        await updateDoc(doc(db, 'bookings', id), {
          ...input,
          ...(vehicle ? { branch: branchOf(vehicle) } : {}),
          companions: companions ? companions : deleteField(),
          ...(attachment ? { attachmentName: attachment.name } : {}),
          start: Timestamp.fromDate(new Date(start)),
          end: Timestamp.fromDate(new Date(end)),
          updatedAt: serverTimestamp(),
          ...(isAdminRole(profile.role) ? { editedBy: profile.id } : {}),
        })
      },
      openAttachment: async (id) => {
        // Open the tab synchronously so the popup blocker allows it.
        const tab = window.open('', '_blank')
        try {
          const snap = await getDoc(doc(db, 'bookingFiles', id))
          const dataUrl = snap.data()?.dataUrl as string | undefined
          if (!dataUrl) throw new Error('ບໍ່ພົບເອກະສານ')
          const blob = await (await fetch(dataUrl)).blob()
          const url = URL.createObjectURL(blob)
          if (tab) tab.location.href = url
          else window.open(url, '_blank')
          setTimeout(() => URL.revokeObjectURL(url), 60_000)
        } catch (err) {
          tab?.close()
          console.error(err)
          toast.error('ບໍ່ສາມາດເປີດເອກະສານໄດ້', { description: (err as Error)?.message ?? String(err) })
        }
      },
      cancelBooking: (id) => setStatus(id, { status: 'cancelled' }),
      approveBooking: (b) =>
        setStatus(
          b.id,
          b.status === 'pending' && !isSingleStepBranch(b)
            ? { status: 'head_approved', headApprovedBy: profile.id, headApprovedByName: profile.name }
            : { status: 'approved', reviewedBy: profile.id },
        ),
      returnEarly: async (id) => {
        // Both resolve to the server's clock, which firestore.rules checks against.
        await updateDoc(doc(db, 'bookings', id), {
          end: serverTimestamp(),
          returnedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      },
      rejectBooking: (id, reason) =>
        setStatus(id, { status: 'rejected', rejectionReason: reason, reviewedBy: profile.id }),
      addVehicle: (vehicle) =>
        report(
          addDoc(collection(db, 'vehicles'), {
            ...vehicle,
            branch: vehicle.branch || (branch === ALL_BRANCHES ? branchOf(profile) : branch),
            createdAt: serverTimestamp(),
          }),
        ),
      updateVehicle: ({ id, ...vehicle }) =>
        report(
          updateDoc(doc(db, 'vehicles', id), {
            ...vehicle,
            // A removed photo is deleted from the document, not saved as undefined.
            photo: vehicle.photo || deleteField(),
            updatedAt: serverTimestamp(),
          }),
        ),
      deleteVehicle: (id) => report(deleteDoc(doc(db, 'vehicles', id))),
      transferVehicle: async (vehicle, toBranch) => {
        await updateDoc(doc(db, 'vehicles', vehicle.id), {
          branch: toBranch,
          transferredFrom: branchOf(vehicle),
          transferredAt: serverTimestamp(),
          transferredByName: profile.name,
          updatedAt: serverTimestamp(),
        })
      },
    }
  }, [now, profile, vehicles, bookings, pickedBranch])

  return (
    <BookingContext.Provider value={value}>{value ? children : fallback}</BookingContext.Provider>
  )
}

export function useBookingStore() {
  const ctx = useContext(BookingContext)
  if (!ctx) throw new Error('useBookingStore must be used within BookingProvider')
  return ctx
}
