export type VehicleStatus = 'available' | 'maintenance'
export type VehicleType = 'SUV' | 'Pickup' | 'Van' | 'Sedan' | 'Motorcycle'

export const VEHICLE_TYPE_ITEMS: { value: VehicleType; label: string }[] = [
  { value: 'SUV', label: 'SUV' },
  { value: 'Pickup', label: 'ລົດກະບະ' },
  { value: 'Van', label: 'ລົດຕູ້' },
  { value: 'Sedan', label: 'ລົດເກງ' },
  { value: 'Motorcycle', label: 'ລົດຈັກ' },
]

export const vehicleTypeLabel = (t: string) => VEHICLE_TYPE_ITEMS.find((i) => i.value === t)?.label ?? t

export interface Vehicle {
  id: string
  plate: string
  model: string
  type: VehicleType
  seats: number
  status: VehicleStatus
}

export const DEPARTMENTS = [
  'ພະແນກບໍລິຫານ',
  'ພະແນກບຸກຄະລາກອນ',
  'ຄະນະກວດກາ',
  'ພະແນກບໍລິການ',
  'ພະແນກສິນເຊື່ອລັດ',
  'ພະແນກສິນເຊື່ອຫຼັກຊັບ',
  'ພະແນກບັນຊີ',
  'ກອງເລຂາ',
] as const

/** Firestore documents are capped at 1 MiB; base64 adds ~33%, so keep the raw PDF under this. */
export const MAX_ATTACHMENT_BYTES = 700 * 1024

export type BookingStatus ='pending' | 'approved' | 'rejected' | 'cancelled'

export interface Booking {
  id: string
  vehicleId: string
  requesterId: string
  requester: string
  department: string
  start: string
  end: string
  destination: string
  purpose: string
  driver: string
  /** Staff travelling along (free text). */
  companions?: string
  /** File name of the PDF evidence; its data lives in bookingFiles/{id}. */
  attachmentName?: string
  status: BookingStatus
  rejectionReason?: string
}

export type Role = 'user' | 'admin'

/**
 * Account approval. New sign-ups start as "pending" and cannot use the system
 * until an admin approves them. A missing value (accounts made before this
 * field existed) counts as "active".
 */
export type AccountStatus = 'pending' | 'active' | 'rejected'

/** Firestore: users/{uid} — uid is the Firebase Auth uid. */
export interface UserProfile {
  id: string
  name: string
  email: string
  department: string
  role: Role
  status?: AccountStatus
  position?: string
  phone?: string
  /** Small JPEG data URL (≈256px), stored inline in the user doc. */
  photoURL?: string
}

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase()
}

export const ACTIVE_STATUSES: BookingStatus[] = ['pending', 'approved']

export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && bStart < aEnd
}

export function findConflicts(
  bookings: Booking[],
  vehicleId: string,
  start: Date,
  end: Date,
  ignoreId?: string,
) {
  return bookings.filter(
    (b) =>
      b.vehicleId === vehicleId &&
      b.id !== ignoreId &&
      ACTIVE_STATUSES.includes(b.status) &&
      overlaps(start, end, new Date(b.start), new Date(b.end)),
  )
}

const DAYS = ['ວັນອາທິດ', 'ວັນຈັນ', 'ວັນອັງຄານ', 'ວັນພຸດ', 'ວັນພະຫັດ', 'ວັນສຸກ', 'ວັນເສົາ']

const pad = (n: number) => String(n).padStart(2, '0')

export function formatTime(value: string | Date) {
  const d = new Date(value)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** ວັນທີ/ເດືອນ/ປີ, e.g. 27/11/2026 */
export function formatDate(value: string | Date) {
  const d = new Date(value)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** ວັນທີ/ເດືອນ/ປີ ຊົ່ວໂມງ:ນາທີ, e.g. 27/11/2026 14:30 */
export function formatDateTime(value: string | Date) {
  return `${formatDate(value)} ${formatTime(value)}`
}

export function formatDayLabel(value: Date) {
  return `${DAYS[value.getDay()]}, ${formatDate(value)}`
}

export function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function formatRange(start: string, end: string) {
  const s = new Date(start)
  const e = new Date(end)
  if (isSameDay(s, e)) {
    return `${formatDate(s)}, ${formatTime(s)} – ${formatTime(e)}`
  }
  return `${formatDateTime(s)} → ${formatDateTime(e)}`
}

export function toInputValue(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function toDateInputValue(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const STATUS_LABELS: Record<BookingStatus, { en: string; lo: string }> = {
  pending: { en: 'Pending', lo: 'ລໍຖ້າອະນຸມັດ' },
  approved: { en: 'Approved', lo: 'ອະນຸມັດແລ້ວ' },
  rejected: { en: 'Rejected', lo: 'ຖືກປະຕິເສດ' },
  cancelled: { en: 'Cancelled', lo: 'ຍົກເລີກ' },
}
